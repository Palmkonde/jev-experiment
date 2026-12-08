"""The arms of the comparison that run on this Mac. Run from this folder:

uv run python arms.py          BM25 orders names.json for every query in queries.json, into scores.json
uv run python arms.py bge-m3   checks that BGE-M3 runs here, into bge-m3-check.json
"""
import json
import math
import resource
import statistics
import sys
import time
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
BGE_M3 = "BAAI/bge-m3"
K1, B = 1.2, 0.75


def read(file):
    return json.loads((HERE / file).read_text(encoding="utf-8"))


def write(file, data):
    (HERE / file).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def words(text):
    from pythainlp.tokenize import word_tokenize

    # Spaces and punctuation are not words: "(" and "," would otherwise match every name with tags.
    return [w.lower() for w in word_tokenize(text, engine="attacut") if any(c.isalnum() for c in w)]


def bm25(query_words, documents):
    """One score per document (a list of words), in the documents' order."""
    mean_length = sum(map(len, documents)) / len(documents)
    in_documents = Counter(w for d in documents for w in set(d))
    scores = []
    for document in documents:
        count = Counter(document)
        scale = K1 * (1 - B + B * len(document) / mean_length)
        scores.append(
            sum(
                math.log(1 + (len(documents) - in_documents[w] + 0.5) / (in_documents[w] + 0.5))
                * count[w] * (K1 + 1) / (count[w] + scale)
                for w in query_words
            )
        )
    return scores


def self_check():
    documents = [["a", "rare"], ["a", "x"], ["a", "x", "y", "z"], ["q"]]
    common, rare, none = (bm25([w], documents) for w in ("a", "rare", "missing"))
    assert common[0] == common[1] > common[2] > common[3] == 0, "shorter ranks higher; no match scores 0"
    assert rare[0] > common[0], "a rarer word weighs more"
    assert none == [0, 0, 0, 0]
    split = words("ข้าวผัดกุ้ง (กุ้ง, ผัด)")
    assert "กุ้ง" in split and all(any(c.isalnum() for c in w) for w in split), split


def run_bm25():
    self_check()
    names = read("names.json")
    documents = [words(n) for n in names]
    scores = {q["query"]: dict(zip(names, bm25(words(q["query"]), documents))) for q in read("queries.json")}
    write("scores.json", {"bm25": scores})


def check_bge_m3():
    import torch
    from huggingface_hub import snapshot_download
    from sentence_transformers import SentenceTransformer

    names = read("names.json")
    queries = [q["query"] for q in read("queries.json")]
    # Only the files the dense vectors need: the repository also holds an ONNX copy of the weights.
    start = time.perf_counter()
    folder = Path(snapshot_download(BGE_M3, ignore_patterns=["onnx/*", "imgs/*", "*.jpg"]))
    download_seconds = time.perf_counter() - start

    def timed(work):
        start = time.perf_counter()
        result = work()
        return result, time.perf_counter() - start

    model, load_seconds = timed(lambda: SentenceTransformer(str(folder)))
    embed = lambda texts: model.encode(texts, normalize_embeddings=True)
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
                "downloadOrCacheCheck": download_seconds,
                "load": load_seconds,
                "embedNames": names_seconds,
                "embedQueryMedianOf20": statistics.median(query_seconds),
            },
            # ru_maxrss is bytes on macOS (KiB on Linux). The GPU's share of unified memory is not in it.
            "bytes": {
                "peakResidentMemory": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                "gpuMemory": torch.mps.driver_allocated_memory() if device.startswith("mps") else 0,
                "disk": sum(f.stat().st_size for f in folder.rglob("*") if f.is_file()),
            },
            "top20": top,
        },
    )


if __name__ == "__main__":
    {"": run_bm25, "bge-m3": check_bge_m3}["".join(sys.argv[1:])]()
