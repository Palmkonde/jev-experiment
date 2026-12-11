# Map: Menu item tags

Label: wayfinder:map

## Destination

A decision, backed by measured results, on two questions: do tags make the search better, and are suggested tags good enough to show an owner? If both answers are yes, the tag design that worked: the tag list, how Jev makes tag probabilities, and how each parser uses tags. The decision is written down in this map, ready for a later onboarding map to build on.

## Notes

**Domain.** The intent search proof of concept. Terms follow `intent-search/GLOSSARY.md`. Tag, Tag list, Starter tag, Owner, Tag probability and Suggested tag were added while charting. "Tag" belongs to menu items only: restaurants have categories.

**Read before any ticket.** `intent-search/GLOSSARY.md`; `intent-search/PIPELINE.md`, especially chart 5 (the unwanted question, the closest Jev call to a tag noul) and Known issues (the หมูกรอบ / ของทอด miss and the per-question token cost); `intent-search/docs/adr/`; `research/jev/jev-multi-answer.md` (one noul per thing).

**Skills.** Grilling tickets: call the Skill tool for `grilling` and `domain-modeling`. Prototype tickets: `prototype`. Research tickets: `research`, with findings saved under `research/`.

**Execution is in scope.** The destination is a measured decision, so this map runs the experiment: tagging the seed, a search that uses tags, and the measurements. Production-grade code is not the goal. Code that stays after a "yes" gets its own spec.

**Settled while charting.**

- The trigger was the onboarding charts (`intent-search/docs/charts/src/restaurant-onboarding.mmd`, `restaurant-edits.mmd`). Search comes first: tags are tested on the search before any onboarding.
- The tag list grows. It starts as 15 starter tags, and a tag an owner adds for the first time stays in it.
- Starter tags. Cooking: ทอด, ผัด, ต้ม, ดิบ. Main ingredient: หมู, ไก่, เนื้อ, เป็ด, กุ้ง, ปลา, ปู, ไข่. Taste: เผ็ด, หวาน. Temperature: เย็น. ทะเล is held back on purpose, to be the first tag added later.
- Jev never decides tags. It gives a tag probability per menu item name and tag, and lists suggested tags highest first, with no cut. An owner keeps or drops each one. A new tag is asked about on its own; answers already given stay.
- Owners add new tags, through onboarding, a later map. In this map a person stands in for the owner and keeps or drops suggested tags by hand. The kept tags are the menu items' tags.
- Tags are made once, ahead of time, and stored in `seed/restaurants.jsonl`; the search reads them from `intent.db`. A search makes no extra Jev call for tags.
- Two results come out of the same work: whether tags make the search better (kept tags and planted queries), and whether suggested tags are good enough to show an owner (kept tags compared with Jev's order).

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [What does Jev ask to give a tag probability?](issues/01-tag-noul.md): one wording for every kind of tag, with a short meaning beside ambiguous tags (เนื้อ, ไข่, ดิบ, ปลา); one request per tag, about 344k input tokens for all 85 names × 15 tags, 22k for one new tag.
- [How does the search use tags?](issues/03-search-uses-tags.md): Regex parser reads wanted and unwanted tags after food type keywords and hides by them (tag factor 1 / 0.5 / 0, unwanted tag in the exclusion factor); Jev parser only sends kept tags beside the name in its relatedness and unwanted questions; ไม่ before a tag word negates it (ADR 0004); no tags-off switch.
- [How do we score and chart the planted cases?](issues/08-scoring-research.md): error count on the answer key with either items dropped (TREC set utility, condensed list), R-precision for rank-only cases; per case improved/same/worse, no p-values or cross-case mean; paired dot chart and delta bars from one long table.
- [Which planted queries decide whether tags make the search better?](issues/04-better-search-criteria.md): 8 new planted cases with hand-written answer keys (must show / must hide / either) plus the existing suite as no-break; baseline measured; "yes" on a parser when ¾ of the cases with baseline errors improve, none gets worse and nothing breaks (Regex: 5 of 6, Jev: all of cases 3, 7, 8).
- [How good must suggested tags be to show an owner?](issues/05-suggestion-criteria.md): blind keep-or-drop review; pooled R-precision (a kept tag is a hit inside Jev's top N, N = kept tags for the name) on the one saved run; "yes" at 0.85 over the starter tags, per kind reported and a kind of 10+ kept tags under 0.85 gets no suggestions; a "no" removes suggestions, not tags.
- [Keep or drop the suggested tags for every seed menu item](issues/02-keep-seed-tags.md): done blind; 156 of 1,275 kept (cooking 44, ingredient 64, taste 30, temperature 18), 3 pizza names keep none; files in `assets/` (`kept-tags.json` joins kept tags with Jev's order).
- [Add ทะเล as the first new tag](issues/06-add-first-tag.md): ทะเล needs the tag meaning "mixed seafood" (อาหารทะเลรวมหลายอย่างในจานเดียว); with it, the 3 names kept by hand are Jev's top 3, and without it salmon and ข้าวผัดกุ้ง outrank them. One request, about 27k input tokens, under 1 s. Kept answers untouched. ทะเล sits beside กุ้ง/ปลา/ปู and does not cover them.
- [Make the search use tags](issues/07-search-uses-tags-build.md): built. The tag list is `TAGS` (15 starter tags and ทะเล). Kept tags are in the seed and in `intent.db` (`tag`, `menu_item_tag`), with no tag probabilities or tag meanings. The existing tests pass, with 11 changed for the new tag shapes. Tags beside names cost about 9 input tokens per Jev question (+5.9%).
- [Run the planted cases with tags and write the decision](issues/09-run-and-decide.md): **both yes.** Tags make the search better on the Regex parser (6 of 6 cases with baseline errors improve, none worse, no test breaks); on the Jev parser they do not (1 of 3, only ไม่เผ็ด, via the ADR 0004 split). Suggested tags score 0.929 pooled R-precision, every kind ≥ 0.90, so every kind gets suggestions. Same `jev-1.14.0`; +17% input tokens on the 8 cases. Most remaining Regex errors are tags the blind review missed and Jev ranked high.

## Not yet specified

- **A growing tag list over time.** Near-duplicate tags (กุ้ง and กุ้งสด), cost growing with the list, and whether an owner sees the whole list. Who writes the tag meaning for a tag an owner adds, and what happens when it is missing. [Add ทะเล as the first new tag](issues/06-add-first-tag.md) showed it matters: without its meaning, ทะเล's suggested tags followed the word, not the owner. Tags that would stretch the line between tags and categories: cuisine (อาหารเกาหลี, อาหารญี่ปุ่น) is a restaurant category today, and a single dish from another cuisine is the edge case. Diet tags (มังสวิรัติ, เจ, วีแกน) claim that something is missing, which a name rarely shows, and a wrong one hurts the person who trusts it. They may need to be owner-only, with no suggested tag.

## Out of scope

- The onboarding flow and real owners: the owner pages, drafts, preview, go live, later edits and the over-tagging check. A later map, following the onboarding charts, after a "yes" here.
- New tags made from query words on their own. Ruled out while charting: it would fill the tag list with typos and stray words.
- Tags on restaurants. Restaurants keep categories.
