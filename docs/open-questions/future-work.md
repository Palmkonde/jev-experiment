# Future work: search methods and test data

Written 2026-12-22. Only the longer shortlist for BGE-M3 + Jev (#48), and d1-2B and OpenThai-SystemOne (#49), are done (2026-12-24): the BGE-M3 vs Jev results page shows them. The tickets are the sub-issues of #42, plus #34 and #36 for real reviews. It builds on [BGE-M3 vs Jev: limits and open questions](bge-m3-vs-jev-limits-and-open-questions.md), and terms follow `intent-search/GLOSSARY.md`.

Data comes first: both headline results rest on small test data written or checked by one person, so better data can change the conclusions more than another method can.

## Data

| Question | Why it matters | What it needs |
|---|---|---|
| Does Jev still lead on real food reviews? | All 155 scored food reviews are invented by Claude | The 150 Wongnai reviews labelled by hand (#34), then the comparison (#36). `w_review_train.csv` was not on the author's Mac on 2026-12-22, so get it again first |
| Does search quality hold on about 1,000 real menu item names? | Quality was measured on 85 names only; the larger menus are copies | A menu we may use, tags for it, and an answer key |
| Would a second person mark the same answers? | One person wrote or checked every answer key | A second person marks a sample of the search keys, and the 40-review check that was planned but never done |
| Does the app hide the right food for ไม่เอา...? | Only ordering was tested. A wrong hide removes a food completely | Queries with negation and a key of what must be hidden, with foods the unwanted question is known to miss |
| Why are situation queries hard? | The best score is 0.54, and one key was widened after the arms ran | The second person's marks on these queries first, before blaming the models |
| Is sarcasm a real weakness? | Jev gets 3 of 6, too few to tell | More sarcastic reviews, real ones if possible |

## Search methods

| Method | Question it answers | Needs |
|---|---|---|
| BGE-M3 + Jev with a longer shortlist | How many names must BGE-M3 pass to Jev? | Done (#48): on the results page |
| `LiquidAI/d1-2B`, alone and after BGE-M3's top 20 | Can another typed-decision model replace Jev? | Done (#49): both are clearly worse than the Jev arm they would replace. On the results page |
| OpenThai-SystemOne on every name | Can a free decision model replace Jev? | Done (#49): no, it is clearly worse than Jev. On the results page. The query variants were not run |
| BGE-M3 + OpenThai-SystemOne | Can retrieve and rerank run with no API cost? | Done (#49): not with this model, which is clearly worse than BGE-M3 + Jev. On the results page |
| BGE-M3 + `bge-reranker-v2-m3` | Does Jev beat a model made for reranking? | A download of about 2.3 GB |
| Correcting typos and romanized Thai before the search | Jev falls to 0.54 on romanized Thai | A way to convert the text; first check that real users type this way |

Same rules for each new method: the same 85 names, base queries and answer keys, no tuning, and a note that it was added after the first results were seen.

Left out: Typhoon 2.5 4B, at an estimated 100 seconds per search on 85 names, is too slow to use whatever it scores.

## First looks, 2026-12-22

Both reuse the saved scores, with no new model calls, on the 25 base queries outside negation.

**A longer shortlist helps BGE-M3 + Jev.** Values are R-precision. The costs are estimates: the 20-name and 85-name searches were measured, and the rows between are read off a straight line.

| Names sent to Jev | Normal | Typo | English | Romanized | Must-show names in the shortlist | Cost per 1,000 searches |
|---|---|---|---|---|---|---|
| 20 (now) | 0.76 | 0.45 | 0.54 | 0.29 | 78% | $0.11 |
| 30 | 0.77 | 0.51 | 0.65 | 0.34 | 86% | about $0.16 |
| 50 | 0.83 | 0.59 | 0.77 | 0.39 | 92% | about $0.26 |
| 85 (Jev alone) | 0.84 | 0.76 | 0.84 | 0.54 | 100% | $0.44 |

50 names is 59% of this menu, so this does not show that 50 is enough for a large one.

**Merging BM25 with BGE-M3 does not help.** Reciprocal rank fusion (k = 60, not tuned) scores 0.63, the same as BGE-M3 alone. No query's R-precision changed.

## Decisions for a person

- What score, cost and speed would be good enough for real customers? No target exists.
- Should the app stay on `jev-latest`, or be pinned to the tested `jev-1.14.0`?
- Goes-with suggestions are untested. Is an answer key enough, or do we wait for real orders?
