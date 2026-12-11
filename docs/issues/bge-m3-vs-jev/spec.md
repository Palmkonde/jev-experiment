# BGE-M3 vs Jev: which should order menu items as intent search grows

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`, including base query, query variant, query type, run-to-run variation and answer key.

## Problem Statement

Intent search orders menu items with Jev's relatedness question and suggests tags with Jev's tag probability. The person building it does not know whether Jev stays suitable as the product grows, or whether another model is better. Two things worry them: the menu getting much larger than today's 85 names, and people typing the same want in many ways, including ways nobody planned for. Today there is no measurement of either, and BGE-M3 has never been run on this data.

## Solution

A one-off comparison on today's seed data, with a results page in the intent search app at `/bge-m3-vs-jev`.

Four arms order the same names for the same queries: BM25 (the floor), BGE-M3, Jev, and a combined arm where BGE-M3 picks the top 20 and Jev orders them. The person writes 30 base queries with answer keys before seeing any arm's output. Each base query gets 4 query variants. Latency and cost are measured as the menu grows to 1,000 and 10,000 names. BGE-M3 is also compared with Jev on tag suggestion, using the kept tags that already exist.

The page shows the numbers and gives no pass or fail. The person reads them and decides.

## User Stories

### Writing the queries

1. As the person comparing, I want to write 30 new base queries, 5 of each query type, so that the test covers the kinds of want people type.
2. As the person comparing, I want the query types to be: a food by name, an ingredient, a taste or temperature or cooking method, a category (such as อาหารอีสาน), a situation, and negation.
3. As the person comparing, I want no base query to repeat an earlier planted case, so that queries which shaped today's tags do not decide this test.
4. As the person comparing, I want to mark only the must-show and either names, with every other name taken as must hide, so that labelling 85 names per query stays bearable.
5. As the person comparing, I want to write every answer key before seeing any arm's output for that query, so that no model shapes the key.
6. As the person comparing, I want a key with no must-show name to be refused, so that no query is silently unscorable.
7. As the person comparing, I want 4 query variants drafted for each base query (typo, English, romanized Thai, long chatty sentence), so that I only have to check them.
8. As the person comparing, I want to confirm or fix each query variant before it runs, so that every variant keeps its base query's want.
9. As the person comparing, I want a variant of a negation query to keep the negation, so that it still shares the answer key.

### Running the arms

10. As the person comparing, I want to know that BGE-M3 runs on my Mac before I label anything, so that I do not waste the labelling.
11. As the person comparing, I want to know before labelling what Jev does with a request near its token limit.
12. As the person comparing, I want to know before labelling whether a name's relatedness changes with the other names in its request, so that I know whether the combined arm can be computed from saved scores.
13. As the person comparing, I want every arm to order all 85 names with their tags beside them, with no food type or filter applied first, so that the parser's mistakes do not enter the comparison.
14. As the person comparing, I want every arm to get the whole query as typed.
15. As the person comparing, I want Jev asked with the product's own relatedness question, so that the test measures what the product does.
16. As the person comparing, I want Jev run 5 times per query and the version it answered as recorded, so that run-to-run variation is visible.
17. As the person comparing, I want a change of Jev version during the runs to be flagged, so that two models are never mixed unnoticed.
18. As the person comparing, I want a failed or incomplete answer to stop the run or be recorded as failed, never scored as zero.
19. As the person comparing, I want raw scores saved, so that the report can be rebuilt without calling any model again.
20. As the person comparing, I want an interrupted run to resume without repeating finished calls, so that I do not pay twice.

### Reading quality

21. As the person comparing, I want R-precision per arm, with average precision beside it, so that I see both the top of the list and how far the misses fell.
22. As the person comparing, I want either names removed before scoring.
23. As the person comparing, I want tied scores averaged over their possible orders, so that BM25's many zeros do not depend on list order.
24. As the person comparing, I want the difference between Jev and BGE-M3 with a 95% interval, with a reference line at −0.05, so that I can judge whether a gap is real.
25. As the person comparing, I want each arm's difference from BM25, so that I see whether a model adds anything.
26. As the person comparing, I want quality per query type.
27. As the person comparing, I want negation reported on its own and left out of the overall numbers.
28. As the person comparing, I want quality on base queries and on each kind of query variant, and the drop between them, so that I see how each arm handles unplanned typing.
29. As the person comparing, I want Jev's mean and min–max across runs.
30. As the person comparing, I want one view per query showing each arm's top names marked against the answer key, so that I can see why a number is what it is.

### Reading growth

31. As the person comparing, I want latency (p50 and p95) per arm at 85, 1,000 and 10,000 names, with a reference line at 1 second, so that I see which arm survives a larger menu.
32. As the person comparing, I want cost per 1,000 searches per arm at each size.
33. As the person comparing, I want BGE-M3's one-off time to embed a menu, its memory and its disk size, so that its cost is not shown as zero.
34. As the person comparing, I want rate-limit errors at large sizes shown as results, not hidden by retries alone.
35. As the person comparing, I want the page to say that quality at 1,000 and 10,000 names was not measured.

### Tag suggestion

36. As the person comparing, I want BGE-M3 and Jev compared on tag suggestion by pooled R-precision against my kept tags, so that I know which should tag new menu items.
37. As the person comparing, I want "the name contains the tag word" as the floor.

### The page

38. As the person comparing, I want to open the results at their own address, so that they are separate from the search.
39. As the person comparing, I want the page to work with no API key and no model loaded, so that anyone can read it.
40. As the person comparing, I want no pass or fail label, so that I make the decision.
41. As a reader of the page, I want its limits stated: Jev reads query and name together while BGE-M3 does not; hiding was not tested; wanted food type, unwanted question and goes-with were not tested.
42. As a person searching, I want the search and restaurant page to behave exactly as before.

## Implementation Decisions

### Arms

- **BM25:** over the same name-with-tags text, words split by AttaCut, the app's tokenizer.
- **BGE-M3:** dense vectors only, cosine similarity, between the query and the name-with-tags text. No reranker.
- **Jev:** the product's relatedness question, one noul per name. Model `jev-latest`.
- **Combined:** BGE-M3's top 20 ordered by Jev's relatedness, the rest after them in BGE-M3's order. Computed from saved scores if the feasibility check shows a name's relatedness does not depend on its neighbours beyond run-to-run variation. Otherwise it makes its own Jev calls.
- BM25 and BGE-M3 run in a standalone Python script with its own dependencies. The tokenizer server and search code are not changed for this.

### Scoring

- Answer keys list names as the arms see them, since identical names share one score.
- R is the number of must-show names. Must show means "should be in the top R"; either names are removed first.
- Average the 5 Jev runs per query before comparing arms.
- Intervals are bootstrap intervals that resample base queries, not variants or runs. The overall numbers use the 25 base queries outside negation.
- Tag suggestion covers 85 names by the starter tags. Pooled R-precision is computed the same way as the earlier tag suggestion result. Jev's stored tag probabilities are reused. BGE-M3 gets the tag with its tag meaning, and the name only.

### Growth

- Larger menus use generated names. Only latency and cost are measured on them.
- Latency is measured from the developer's Mac, 20 searches per arm and size. A p95 from 20 samples is rough, and the page says so.
- A Jev search over the 64k-token request limit is split into requests sent in parallel. Its latency is the time until the last one answers.
- Estimates, not measurements: about 130 input tokens per relatedness question, $0.042 per million input tokens, about $0.35 for the quality runs and about $1.50 in total. The run reports real token use.

### Report and page

- One report builder takes saved raw scores, answer keys and measurements, and returns all the data the page shows. It calls no model and no network.
- The page reads that data only. It is a view in the existing app chosen by the address `/bge-m3-vs-jev`; no router library is added.
- The saved scores, answer keys and report data live with the app, not under `docs/issues/`, because that directory is deleted when the feature finishes.

## Testing Decisions

- A good test gives the report builder a few hand-made scores and keys and checks the numbers it returns. It does not check how they are computed inside.
- **The one test seam is the report builder.** Cover: R-precision and average precision with either names removed; tied scores; the bootstrap with a fixed seed; the drop from base query to query variant; the combined arm; pooled R-precision for tags; negation left out of the overall numbers; a missing score throwing.
- Prior art: the Vitest tests of the search with canned Jev responses, and the assert self-checks in the menu item tags scorer.
- Not covered by automated tests: the BGE-M3 and BM25 script (a small self-check of its own), live Jev calls (the feasibility check), and the page's look (opened in a browser).
- Existing tests must still pass.

## Out of Scope

- Changing which model the product uses.
- Hiding menu items, the Jev parser's unwanted question, wanted food type and the goes-with question.
- `bge-reranker-v2-m3` or any other model.
- BGE-M3's sparse and multi-vector outputs, fine-tuning, and any vector index.
- Quality at menu sizes above today's.
- Searches per second, and the price of hosting BGE-M3.
- A pass or fail verdict.

## Further Notes

- Showing numbers with no fixed bar means the bar is chosen after seeing results. The −0.05 and 1 second lines are references written down beforehand.
- 25 base queries give wide intervals. A small gap will not be settled by this test.
- Adding base queries after seeing results must be stated on the page.
- Claude suggested 10 base queries, which the person picked: ซีฟู้ด (category); อ่านหนังสือสอบอยู่ดึกๆ, เพื่อนมาบ้านหลายคน, เพิ่งออกกำลังกายเสร็จ and ดูบอลกับเพื่อน (situation); and all 5 negation queries: ไม่กินเนื้อ, แพ้อาหารทะเล, เบื่อข้าวแล้ว ขออย่างอื่น, อยากดื่มอะไรเย็นๆ แต่ไม่เอากาแฟ and ช่วงนี้งดน้ำตาล. The person wrote every answer key. The page must state this.
- The query type "category" replaced "vague want" before any arm ran on a base query.
- The key of เผ็ด changed after the arms had run: ลาบหมู, ลาบเป็ด, น้ำตกเนื้อ and ส้มตำลาว became must show, on 2026-12-08. The page states this.
- The key of เพิ่งออกกำลังกายเสร็จ was widened after the arms had run, on 2026-12-08, from marks Claude suggested and the person accepted: 5 more must show and 22 either. Claude had seen that all arms scored about zero on it. The page states this.
- The feasibility check must use queries that are not among the base queries.
- `research/search/charts` holds an earlier flow chart of this test. It shows 95 menu items, three arms and a verdict step, all now outdated. Update or delete it.
- Background: `research/search/search-evaluation-metrics.md`, `research/search/open-ended-food-query-understanding.md`.
