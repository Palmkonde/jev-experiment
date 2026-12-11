# 08: How do we score and chart the planted cases?

Type: research
Status: resolved
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

How should the planted cases with an answer key, from [Which planted queries decide whether tags make the search better?](04-better-search-criteria.md), be turned into numbers and charts that compare search variants: with and without tags, on the Regex parser and the Jev parser? Find, from primary sources (IR evaluation literature, TREC practice):

- Which metrics fit an answer key of must show, must hide and either: a shown/hidden set after the Regex parser (precision, recall, F1, error count) and a ranked list after the Jev parser (precision at k, recall at k, average precision, nDCG). How "either" is handled (unjudged menu items: condensed lists, bpref).
- How to compare two variants over only 8 queries, with Jev's answers varying between 5 runs: per-query deltas, mean and spread, and whether any significance test means anything at this size.
- Which charts show "this variant is better than that one" per query and overall: paired dot or slope charts, per-query delta bars, precision–recall points.
- A recommendation: the metric per parser, how to read improve or worse per query, and whether the draft bar (5 of 8 improve, none worse by more than 1 error) should be restated in that metric.

Save findings under `research/`.

## Answer

Researched on 2026-12-04; findings in [`research/search/search-evaluation-metrics.md`](../../../../research/search/search-evaluation-metrics.md). Paper claims rest on abstracts and `trec_eval`'s source: ACM and the Stanford IR book host refused the fetch.

- **Score per case, both parsers:** the error count (must-show hidden plus must-hide shown) is TREC's set utility measure with weights (0, -1, -1, 0). Log misses and false shows apart.
- **Either:** dropped before scoring, Sakai's condensed list (`trec_eval -J`); better than bpref. nDCG adds nothing: the answer key is yes/no, not graded.
- **Rank-only cases:** "must show outside the top N" is R-precision on the condensed list; errors = R × (1 − R-precision). After the Jev parser it fits every case where a wanted tag can only rank: 1, 5 and likely 4.
- **Improve or worse per case:** Regex parser, any change in the integer count. Jev parser, compare the means of 5 baseline and 5 tags runs on the same recorded Jev version: a drop of 1 or more is improve, a rise of 1 or more is worse, else same; "clear" when the two sets of runs don't overlap (chance 1/252). Report mean with min–max, not a standard deviation.
- **No p-values and no mean across cases:** 8 hand-picked cases of very different size. The headline is improved / same / worse per parser. A sign test can't tell 5 improved and 3 worse from chance (p = 0.36); 5 improved and none worse gives p = 0.03.
- **Charts:** a paired dot chart of errors per case, baseline beside tags, one panel per parser, the 5 Jev runs as faint dots; and bars of tags minus baseline per case, coloured improve/same/worse, with a min–max whisker for Jev. Both from one long table: `parser, case, variant, run, misses, false_shows, errors, judged, jev_version`.
