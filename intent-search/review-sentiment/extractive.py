"""The extractive floor (spec #3, section 8.1): PyThaiNLP picks 3 sentences per restaurant by word frequency. No model.

Run from intent-search, after a review's text changes:
  uv run --project review-sentiment review-sentiment/extractive.py
"""
import hashlib
import json
from importlib.metadata import version
from pathlib import Path

from pythainlp.summarize import summarize

SENTENCES = 3
here = Path(__file__).parent


def main():
    lines = (here / "../seed/reviews.jsonl").read_text("utf-8").strip().split("\n")
    reviews = [json.loads(line) for line in lines]
    # The same bytes as textsHash in src/review-report/labeller.ts.
    texts = json.dumps([[r["id"], r["text"]] for r in reviews], ensure_ascii=False, separators=(",", ":"))

    # Newest first, ties by id, as the models read them.
    by_restaurant = {}
    for r in sorted(sorted(reviews, key=lambda r: r["id"]), key=lambda r: r["posted_on"], reverse=True):
        by_restaurant.setdefault(r["restaurant_id"], []).append(r["text"])

    out = {
        "textsHash": hashlib.sha256(texts.encode()).hexdigest(),
        "pythainlp": version("pythainlp"),
        "restaurants": {
            # A "sentence" here is what PyThaiNLP splits at spaces and line breaks, often one Thai phrase.
            rid: summarize("\n".join(own), n=SENTENCES, engine="frequency")
            for rid, own in by_restaurant.items()
        },
    }
    tmp = here / "extractive.json.tmp"
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", "utf-8")
    tmp.replace(here / "extractive.json")
    print(f"extractive.json: {len(by_restaurant)} restaurants")


main()
