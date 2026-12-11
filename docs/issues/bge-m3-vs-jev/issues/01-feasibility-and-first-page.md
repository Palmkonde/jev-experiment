# 01: Feasibility check and a first results page with BM25

**What to build:** Two things that must be known to work before anyone labels. First, a check that answers three questions: does BGE-M3 run on the developer's Mac; what does Jev do with a relatedness request near its 64k-token limit; does a name's relatedness change with the other names in its request, beyond run-to-run variation. Second, the thinnest complete path through the comparison: BM25 orders all 85 names with their tags for a few throwaway queries, the report builder scores them against throwaway answer keys, and the results show at `/bge-m3-vs-jev`.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] BGE-M3 embeds the 85 names and a query on this Mac; time, memory and disk size are recorded
- [x] The near-limit Jev request's outcome is recorded, with real input tokens per relatedness question
- [x] The neighbour check is recorded and says whether the combined arm can use saved scores
- [x] The check uses queries that will not be base queries
- [x] BM25 splits words with AttaCut and has a small self-check; the tokenizer server and search code are unchanged
- [x] The report builder is tested through its inputs and outputs: R-precision and average precision with either names removed, tied scores averaged, a missing score throwing, a key with no must-show name refused
- [x] `/bge-m3-vs-jev` shows both measures from saved data with no API key and no model loaded, and states the limits of the test
- [x] The page gives no pass or fail
- [x] The outdated BGE-M3 vs Jev flow chart in the research charts is deleted
- [x] Search and restaurant page behave as before; existing tests pass

## Comments

Run on 2026-12-08, on an Apple M2 with 16 GB. Code and saved results are in `intent-search/bge-m3-vs-jev/`.

**Queries used here, so ticket 03 must not reuse them:** อยากซดน้ำซุปร้อนๆ, เมนูแซลมอน, อยากกินเส้น. Their answer keys are throwaway.

**BGE-M3 runs on this Mac** (`bge-m3-check.json`; revision `5617a9f6`, GPU through MPS, 1024 dimensions):

- Disk: 2.30 GB, without the repository's ONNX copy.
- Memory: peak resident 2.14 GB, and 3.20 GB allocated by the GPU driver. Memory is shared on this chip and the two may overlap, so do not add them.
- Time: 4.5 s to load from disk, 2.0 s to embed the 85 names (first call), 31 ms to embed a query (median of 20).

**Near the limit, Jev answers in full or refuses the whole request** (`jev-check.json`, `jev-1.14.0`):

| Relatedness questions | Input tokens | Outcome |
|---|---|---|
| 85 | 10,381 | all answered |
| 472 | 60,216 | all answered |
| 514 | 65,623 | all answered |
| 550 | not reported | HTTP 400 `max_tokens_exceeded`, no answers |
| 655 | not reported | HTTP 400 `max_tokens_exceeded`, no answers |

The 85 real names cost 122 input tokens per question. Every question after those 85 used a longer generated name, so the requests of 472 and 514 average about 128. The refusal starts somewhere above 65,623 tokens, past the documented 64k, so ticket 02 should split at 64k.

**The combined arm can use saved scores.** Rule, written into `jev-check.js` before the run: an exact permutation test on the mean shift of 20 names' relatedness, 10 all-name requests against 5 requests holding only those 20, and no query or subset may give p < 0.05. For BGE-M3's top 20 and for 20 names spread over the list (6 to 8 of them also in that top 20), on all three queries, p was 0.24 to 0.69. The mean shift was 0.002 to 0.005, against 0.002 to 0.005 between two halves of the all-name runs (5 against 5, so a little noisier than the 10 against 5 tested). The largest shift for one name was 0.024. This shows no effect that 3 queries and 5 runs could detect, not that there is none.

**BM25 is a low floor on Thai.** AttaCut keeps ซูชิแซลมอน and เมนูแซลมอน as one word each, so เมนูแซลมอน matches no name, and neither does อยากกินเส้น: on 2 of the 3 queries every name scores 0 and BM25 is at chance. BM25 follows the spec as written.

The outdated flow chart was deleted from `research/search/charts/`. Jev spend for the check was about $0.02.
