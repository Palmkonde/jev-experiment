# 09: What does "really small model" mean, and which candidates are tried?

Type: grilling
Status: open
Blocked by: 06

Map: [Reviews, sentiment analysis and a review summary](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Fix what "really small" means and shortlist what is tried for the **Review summary**, once [What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md) is decided.

- The limit: parameters (total or effective), memory, cost, or "runs on our own machine"; a model that only labels, such as OpenThai-SystemOne, does not write text.
- The shortlist from `research/small-model-review-summary.md` section 3 (OpenThai 2.1 Bolt E4B, SEA-LION v5 E4B and E2B, Typhoon 2.5 4B, Qwen3.5-4B) and any change since 2026-12-08.
- The no-model options kept as the floor: a template built from the aspect counts, and extractive sentences.
- How a summary is judged: a person checks that every claim is in the reviews and that no main complaint is missing.
