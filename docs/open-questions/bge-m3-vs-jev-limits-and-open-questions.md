# BGE-M3 vs Jev: limits and open questions

Written 2026-12-09, after the results were first read together. Kept outside `docs/issues/` because that directory is deleted when a feature is finished.

Terms follow `intent-search/GLOSSARY.md`. Saved scores, answer keys and measurements are in `intent-search/bge-m3-vs-jev/`. The results page is `/bge-m3-vs-jev` in the intent search app. The design is in `docs/issues/bge-m3-vs-jev/spec.md` while that folder exists.

## Results this note refers to

Overall R-precision on the 25 base queries outside negation: BM25 0.56, BGE-M3 0.63, Jev 0.84, BGE-M3 + Jev (BGE-M3 picks a shortlist of 20, then Jev orders it) 0.76. Jev minus BGE-M3 is +0.21 (95% interval +0.10 to +0.32). Tag suggestion, pooled R-precision: Jev 0.929, BGE-M3 0.558, name contains the tag word 0.449. At 10,000 names Jev costs $54.79 per 1,000 searches against $0 for BGE-M3, and its p50 latency is 1.2 s against 42 ms.

## Limits

### Sample and keys

- 25 base queries outside negation give wide intervals. A small gap between two arms is not settled by this test.
- One person wrote every answer key. There is no second labeller, so nothing shows how much the keys disagree between people.
- Two keys changed after the arms had run, on 2026-12-08: `เผ็ด` (4 more must show) and `เพิ่งออกกำลังกายเสร็จ` (5 more must show and 22 either, from marks Claude suggested). Claude had seen that all arms scored about zero on the second one before widening it.
- Claude suggested 10 of the 30 base queries: `ซีฟู้ด`, four situation queries and all 5 negation queries. The person picked them.
- Negation has 5 queries and is left out of the overall numbers. `ช่วงนี้งดน้ำตาล` has one must-show name and every arm scored 0 on it.

### What the arms were and were not given

- Jev reads the query and the name together. BGE-M3 embeds them separately. The test cannot say how much of the gap is the model and how much is this difference in what each sees.
- Nothing was tuned for BGE-M3: no query prefix or instruction, no wording of the name-with-tags text, no reranker, no sparse or multi-vector output. The tag meaning for BGE-M3 was not tried in other wordings. Jev's question wording and the tag meanings were tried on Jev with some of these names, so the tag suggestion comparison favours Jev.
- Hiding menu items, wanted food type, the Jev parser's unwanted question and the goes-with question were not tested.
- BM25 is a low floor on Thai. AttaCut keeps compound words whole, so a query like `เมนูแซลมอน` matches no name and BM25 is at chance there.

### Growth

- Quality at 1,000 and 10,000 names was not measured. Larger menus are the 85 names copied and numbered, so they only test latency and cost.
- Latency is from one Mac, 20 searches per arm and size, 10 seconds apart. A p95 from 20 samples is rough. It says nothing about rate limits under a steady stream of searches.
- 2 of 460 Jev requests at 10,000 names failed with `ENOTFOUND` (this Mac's name lookup), so that row has 18 complete searches.
- Cost at the larger sizes is likely about 6% high, because the copied names carry a number that costs a few tokens.
- Searches per second and the price of hosting BGE-M3 were out of scope. BGE-M3 costing $0 per search does not include running it.

### BGE-M3 + Jev

- Quality for BGE-M3 + Jev comes from saved Jev scores, not from its own Jev calls. That is valid only if a name's relatedness does not depend on the other names in its request. The check in ticket 01 found no effect it could detect with 3 queries and 5 runs. That is not proof there is none.
- The check was run with 10 all-name requests against 5 requests of 20 names. The quality runs used one all-name request set per run, so the saved scores behind BGE-M3 + Jev come from requests that held all 85 names, not only the top 20.

### Jev version

- All Jev runs were on `jev-1.14.0`. A different version may give different numbers, and the product uses `jev-latest`.

## Open questions

1. **Volume.** At what monthly search volume does $5.42 (1,000 names) or $54.79 (10,000 names) per 1,000 Jev searches stop being acceptable? Without this, the quality gap has no price to be weighed against.
2. **BGE-M3 + Jev.** It scored 0.76 against Jev's 0.84, with the largest losses on category queries (0.75 against 0.94; `ฟาสฟูด` 0.33 against 0.79) and on typo, English and romanized variants. The cause is probably that BGE-M3's top 20 misses wanted names. That has not been checked. Does a larger top-N (for example 50) recover the quality while keeping most of the saving? Is the answer the same at 1,000 names, where the top 20 is a smaller share of the menu?
3. **`เพิ่งออกกำลังกายเสร็จ`.** It is the only query where BGE-M3 beats Jev by a lot (0.50 against 0.17), and its key was widened after the arms ran. Is this a real Jev weakness for situation queries, or an artifact of the key?
4. **Romanized Thai.** Every arm drops, and Jev falls from 0.84 to 0.54. Does real traffic include romanized Thai? If it does, no arm tested here solves it.
5. **Tag suggestion fairness.** Jev's tag question was tuned on these names and BGE-M3's was not. Is the 0.929 against 0.558 gap fair enough to rely on, or should BGE-M3's tag text be tuned first?
6. **Negation.** Jev scores 0.60 on negation, BGE-M3 0.44. This test only orders names. It does not test hiding. Is ordering the right thing to measure for negation, or should it be tested as hiding?
7. **Quality at scale.** Do the gaps hold at 1,000 or 10,000 names? Larger menus have more near-misses, which could widen or narrow the gap. This needs real or realistic names, not copies of the 85.
8. **Keys.** Would a second person's marks on a sample of the 30 queries change the ranking of the arms? The gap is large against BGE-M3 and BM25, but small differences between Jev and BGE-M3 + Jev may depend on the keys.
