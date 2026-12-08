# 02: Menu growth and tag suggestion on the results page

**What to build:** The two comparisons that need no answer keys. The page shows latency and cost for BM25, BGE-M3 and Jev as the menu grows from 85 to 1,000 and 10,000 names, using generated names. It also shows which of BGE-M3 and Jev suggests tags better, against the kept tags that already exist.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01.

**Status:** resolved

- [x] p50 and p95 per arm at each size, from 20 searches measured on this Mac, with a reference line at 1 second and a note that this p95 is rough
- [x] Cost per 1,000 searches per arm at each size, from real token use
- [x] BGE-M3's one-off embedding time per size, memory and disk size are shown
- [x] A Jev search over the request limit is split into parallel requests, timed until the last answers
- [x] Rate-limit errors are shown as results
- [x] The page says quality at 1,000 and 10,000 names was not measured
- [x] Tag suggestion covers 85 names by the starter tags, with pooled R-precision computed as in the earlier tag suggestion result
- [x] Jev's stored tag probabilities are reused; BGE-M3 gets each tag with its tag meaning, and the name only
- [x] "The name contains the tag word" is shown as the floor
- [x] Pooled R-precision is tested in the report builder

## Comments

Run on 2026-12-08, on an Apple M2 with 16 GB. Code and saved results are in `intent-search/bge-m3-vs-jev/`. To measure again: `node bge-m3-vs-jev/names.js`, then `uv run python arms.py growth` and `uv run python arms.py tags` in that folder, then delete `growth-jev.json` and run `node bge-m3-vs-jev/jev-growth.js` (about $1.20).

**Growth** (`growth-local.json`, `growth-jev.json`; `jev-1.14.0`):

| Names | BM25 p50 / p95 | BGE-M3 p50 / p95 | Jev p50 / p95 | Jev per 1,000 searches |
|---|---|---|---|---|
| 85 | 0.5 / 0.6 ms | 45 / 58 ms | 677 ms / 1.3 s | $0.44 |
| 1,000 | 1.2 / 1.9 ms | 40 / 47 ms | 1.0 / 1.8 s | $5.42 |
| 10,000 | 8.4 / 15 ms | 42 / 47 ms | 1.2 / 1.7 s | $54.79 |

- BGE-M3 embeds the menu once in 0.6 s, 5.1 s and 51 s. The model is 2.30 GB on disk; the 10,000 vectors are 41 MB. Its own process peaks at 0.94 to 1.00 GB resident, with 3.20 GB allocated by the GPU driver.
- Jev splits into 1, 3 and 23 requests (450 names each, at most 59,192 input tokens). No request got a rate-limit error. 2 of the 460 requests at 10,000 names failed with `ENOTFOUND` (this Mac's name lookup), so that row has 18 complete searches.
- Searches were 10 s apart, so this says nothing about rate limits under a steady stream of searches.
- Larger menus are the 85 names copied and numbered. The number costs a few tokens (about 130 a question against 122), so cost at the larger sizes is likely about 6% high.
- Spend: 28.8M input tokens, $1.21.

**Tag suggestion** (156 kept tags; 3 names keep none): Jev 145 hits, 0.929, the same as the earlier result. BGE-M3 87, 0.558. The name contains the tag word: 70, 0.449.

- The floor counts a hit only when the tag word is in the name. The earlier rule, ties with the N-th tag count, would otherwise give every tag a hit on a name that matches fewer than N.
- Jev's question wording and the tag meanings were tried on Jev with some of these names. Nothing was tuned for BGE-M3. The page says so.
- `tags.json` is a copy of the menu item tags results, so it outlives `docs/issues/`.

