"""The arms of the comparison that run on this Mac. Run from this folder:

uv run python arms.py          BM25 and BGE-M3 order names.json for every query in base-queries.json and its query
                               variants in query-variants.json, into scores.json
uv run python arms.py bge-m3   checks that BGE-M3 runs here, into bge-m3-check.json
uv run python arms.py tags     BGE-M3 scores every tag in tags.json for every name, into tag-scores.json
uv run python arms.py growth   times BM25 and BGE-M3 searches on larger menus (generated-names.json), into growth-local.json
uv run python arms.py serve N  for jev-growth.js: BGE-M3's top 20 of a menu of N names, for each query line on stdin
"""
import json
import math
import resource
import statistics
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
BGE_M3 = "BAAI/bge-m3"
K1, B = 1.2, 0.75
SIZES = (85, 1000, 10_000)
SEARCHES = 20
COMBINED_TOP = 20


def read(file):
    return json.loads((HERE / file).read_text(encoding="utf-8"))


def write(file, data):
    (HERE / file).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def words(text):
    from pythainlp.tokenize import word_tokenize

    # Spaces and punctuation are not words: "(" and "," would otherwise match every name with tags.
    return [w.lower() for w in word_tokenize(text, engine="attacut") if any(c.isalnum() for c in w)]


def bm25_index(documents):
    """From documents (lists of words), a search: query words -> one score per document, in the documents' order."""
    mean_length = sum(map(len, documents)) / len(documents)
    in_documents = Counter(w for d in documents for w in set(d))
    counts = [Counter(d) for d in documents]
    scales = [K1 * (1 - B + B * len(d) / mean_length) for d in documents]

    def search(query_words):
        weights = [(w, math.log(1 + (len(documents) - in_documents[w] + 0.5) / (in_documents[w] + 0.5))) for w in query_words]
        return [
            sum(weight * count[w] * (K1 + 1) / (count[w] + scale) for w, weight in weights)
            for count, scale in zip(counts, scales)
        ]

    return search


def self_check():
    documents = [["a", "rare"], ["a", "x"], ["a", "x", "y", "z"], ["q"]]
    search = bm25_index(documents)
    common, rare, none = (search([w]) for w in ("a", "rare", "missing"))
    assert common[0] == common[1] > common[2] > common[3] == 0, "shorter ranks higher; no match scores 0"
    assert rare[0] > common[0], "a rarer word weighs more"
    assert none == [0, 0, 0, 0]
    split = words("ข้าวผัดกุ้ง (กุ้ง, ผัด)")
    assert "กุ้ง" in split and all(any(c.isalnum() for c in w) for w in split), split


def timed(work):
    start = time.perf_counter()
    result = work()
    return result, time.perf_counter() - start


def load_bge_m3():
    from huggingface_hub import snapshot_download
    from sentence_transformers import SentenceTransformer

    # Only the files the dense vectors need: the repository also holds an ONNX copy of the weights.
    folder, download_seconds = timed(
        lambda: Path(snapshot_download(BGE_M3, ignore_patterns=["onnx/*", "imgs/*", "*.jpg"]))
    )
    model, load_seconds = timed(lambda: SentenceTransformer(str(folder)))
    embed = lambda texts: model.encode(texts, normalize_embeddings=True)
    return folder, model, embed, {"downloadOrCacheCheck": download_seconds, "load": load_seconds}


def memory_and_disk(model, folder):
    import torch

    # ru_maxrss is bytes on macOS (KiB on Linux). The GPU's share of unified memory is not in it.
    return {
        "peakResidentMemory": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        "gpuMemory": torch.mps.driver_allocated_memory() if str(model.device).startswith("mps") else 0,
        "disk": sum(f.stat().st_size for f in folder.rglob("*") if f.is_file()),
    }


def run_queries():
    """Both arms get the whole query as typed and the same name-with-tags text. Only the scores are saved."""
    self_check()
    names = read("names.json")
    # Base queries, then the query variants of each: every row of query-variants.json holds its base query and 4 variants.
    queries = [q["query"] for q in read("base-queries.json")]
    queries += [text for row in read("query-variants.json") for kind, text in row.items() if kind != "query"]
    search = bm25_index([words(n) for n in names])
    folder, _, embed, _ = load_bge_m3()
    # The vectors are normalized, so their dot product is the cosine similarity.
    similarity = embed(queries) @ embed(names).T
    write(
        "scores.json",
        {
            "runDate": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "bgeM3": {"model": BGE_M3, "revision": folder.name},
            "scores": {
                "bm25": {q: dict(zip(names, search(words(q)))) for q in queries},
                "bge-m3": {q: {n: float(s) for n, s in zip(names, row)} for q, row in zip(queries, similarity)},
            },
        },
    )


def check_bge_m3():
    names = read("names.json")
    queries = [q["query"] for q in read("queries.json")]
    folder, model, embed, seconds = load_bge_m3()
    name_vectors, names_seconds = timed(lambda: embed(names))
    embed([queries[0]])  # the first call on a device is slower than the rest
    query_seconds = [timed(lambda: embed([queries[0]]))[1] for _ in range(20)]
    top = {}
    for query in queries:
        similarity = name_vectors @ embed([query])[0]
        top[query] = [names[i] for i in similarity.argsort()[::-1][:20]]
    device = str(model.device)
    write(
        "bge-m3-check.json",
        {
            "runDate": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "model": BGE_M3,
            "revision": folder.name,
            "device": device,
            "dimensions": int(name_vectors.shape[1]),
            "names": len(names),
            "seconds": {
                **seconds,
                "embedNames": names_seconds,
                "embedQueryMedianOf20": statistics.median(query_seconds),
            },
            "bytes": memory_and_disk(model, folder),
            "top20": top,
        },
    )


def run_tags():
    data = read("tags.json")
    names, tags = list(data["kept"]), data["tags"]
    folder, _, embed, _ = load_bge_m3()
    # BGE-M3 reads the name only, and each tag with its tag meaning, as Jev's tag question was given them.
    texts = [f"{t} ({data['meanings'][t]})" if t in data["meanings"] else t for t in tags]
    similarity = embed(names) @ embed(texts).T
    write(
        "tag-scores.json",
        {
            "runDate": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "model": BGE_M3,
            "revision": folder.name,
            "tagTexts": texts,
            "scores": {n: {t: float(s) for t, s in zip(tags, row)} for n, row in zip(names, similarity)},
        },
    )


def search_times(search):
    """The milliseconds of SEARCHES searches, cycling the throwaway queries, after one untimed search."""
    queries = [q["query"] for q in read("queries.json")]
    search(queries[0])
    return [{"ms": timed(lambda: search(queries[i % len(queries)]))[1] * 1000} for i in range(SEARCHES)]


def order(names, scores):
    return sorted(range(len(names)), key=scores.__getitem__, reverse=True)


def menu_of(size):
    names = read("generated-names.json")[:size]
    assert len(names) == size, "run names.js first"
    return names


def measure_bge_m3(size):
    """BGE-M3 on one menu size, in a process of its own: its peak memory holds neither BM25 nor another size. Prints JSON."""
    names = menu_of(size)
    folder, model, embed, seconds = load_bge_m3()
    embed([names[0]])  # the first call on a device is slower than the rest
    vectors, embed_seconds = timed(lambda: embed(names))
    bge_ms = search_times(lambda q: (vectors @ embed([q])[0]).argsort()[::-1])
    print(
        json.dumps(
            {
                "searches": bge_ms,
                "bgeM3": {
                    "device": str(model.device),
                    "revision": folder.name,
                    "loadSeconds": seconds["load"],
                    "embedSeconds": embed_seconds,
                    "vectorBytes": int(vectors.nbytes),
                    **memory_and_disk(model, folder),
                },
            }
        )
    )


def serve(size):
    """The first half of the combined arm's search. The menu is embedded once, before the first query."""
    names = menu_of(size)
    folder, model, embed, _ = load_bge_m3()
    vectors = embed(names)
    # Replies start with "TOP ": libraries may print lines of their own.
    print("TOP " + json.dumps({"device": str(model.device), "revision": folder.name}), flush=True)
    for line in sys.stdin:
        similarity = vectors @ embed([json.loads(line)])[0]
        top = [names[i] for i in similarity.argsort()[::-1][:COMBINED_TOP]]
        print("TOP " + json.dumps(top, ensure_ascii=False), flush=True)


def run_growth():
    self_check()
    sizes = []
    for size in SIZES:
        names = menu_of(size)
        index, index_seconds = timed(lambda: bm25_index([words(n) for n in names]))
        bm25_ms = search_times(lambda q: order(names, index(words(q))))
        # The last line of its output is the JSON; libraries may print above it. Its errors are not captured, so they show.
        out = subprocess.run([sys.executable, __file__, "bge-m3-size", str(size)], check=True, stdout=subprocess.PIPE, text=True).stdout
        bge = json.loads(out.strip().splitlines()[-1])
        sizes.append(
            {
                "names": size,
                "searches": {"bm25": bm25_ms, "bge-m3": bge["searches"]},
                "bm25IndexSeconds": index_seconds,
                "bgeM3": bge["bgeM3"],
            }
        )
        print(size, bge["bgeM3"]["embedSeconds"])
    write("growth-local.json", {"runDate": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "sizes": sizes})


if __name__ == "__main__":
    mode, *rest = sys.argv[1:] or [""]
    modes = {"": run_queries, "bge-m3": check_bge_m3, "tags": run_tags, "growth": run_growth, "bge-m3-size": measure_bge_m3, "serve": serve}
    modes[mode](*map(int, rest))
