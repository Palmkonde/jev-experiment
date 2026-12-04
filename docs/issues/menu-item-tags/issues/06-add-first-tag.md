# 06: Add ทะเล as the first new tag

Type: task
Status: resolved
Blocked by: 02

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What happens when ทะเล, held back from the starter tags, is added to the tag list? Standing in for the owner:

- Decide whether ทะเล needs a tag meaning, as เนื้อ and ดิบ did (for example ทะเล (อาหารทะเลรวม กุ้ง ปลา ปู หอย หมึก)), and try it with and without one.
- Ask Jev only the ทะเล noul, for every seed menu item name, with the request from [What does Jev ask to give a tag probability?](01-tag-noul.md). Check that every answer already kept in [Keep or drop the suggested tags for every seed menu item](02-keep-seed-tags.md) stays untouched.
- Keep or drop ทะเล per name by hand. Expected to get it: กะเพราทะเล, สุกี้น้ำทะเล, ชาบูหม้อเดี่ยวทะเล; maybe ข้าวผัดกุ้ง, ข้าวผัดปู, ต้มยำกุ้งน้ำข้น.
- Record the input tokens and time of the call, where ทะเล ranked for each name that kept it, and anything this shows about near-duplicate tags (ทะเล beside กุ้ง, ปู, ปลา).

## Answer

**ทะเล needs a tag meaning: mixed seafood.** Sent as ทะเล (อาหารทะเลรวมหลายอย่างในจานเดียว เช่น กุ้ง ปลา ปู หอย หมึก). With no meaning, Jev reads ทะเล as "any seafood". The owner means the menu sense, as in กะเพราทะเล.

**Kept by hand, blind to Jev** (`assets/review-thale.md`): 3 of 85 names, สุกี้น้ำทะเล, กะเพราทะเล and ชาบูหม้อเดี่ยวทะเล. ข้าวผัดกุ้ง, ข้าวผัดปู and ต้มยำกุ้งน้ำข้น were dropped: they have one seafood, already kept as กุ้ง or ปู.

**Three tag meanings, one request each** (85 nouls, wording D from [What does Jev ask to give a tag probability?](01-tag-noul.md), `jev-1.14.0`, run 2026-12-04, the 3 requests in parallel):

| Tag meaning | Input tokens | Time | Kept names in Jev's top 3 | Kept names: tag probability, rank of 16 | Highest dropped |
|---|---|---|---|---|---|
| none | 22,467 | 781 ms | 1 of 3 | .93 / .92 / .90, rank 1 | ซูชิแซลมอน .94, ซาชิมิแซลมอน .93, ข้าวผัดกุ้ง .89, ข้าวผัดปู .83 |
| any seafood (อาหารทะเล เช่น กุ้ง ปลา ปู หอย หมึก) | 25,017 | 725 ms | 0 of 3 | .94 / .89 / .88, rank 1 to 2 | ซูชิแซลมอน .98, ข้าวผัดกุ้ง .97, ซาชิมิแซลมอน .97 |
| **mixed seafood** | 26,887 | 786 ms | **3 of 3** | .84 / .78 / .79, rank 1 to 3 | ก๋วยเตี๋ยวต้มยำ .43, สุกี้ชุดเล็ก .34, ซาชิมิแซลมอน .27 |

- With the mixed meaning, ทะเล ranks inside each kept name's top N (N = the name's kept tags, now 4 or 5): 2nd for สุกี้น้ำทะเล, 3rd for กะเพราทะเล, 1st for ชาบูหม้อเดี่ยวทะเล. The gap between the lowest kept (.78) and the highest dropped (.43) is wide. Only 3 kept names, so this is a check, not a score.
- The meaning costs about 4,400 input tokens more per 85 names (about 52 per noul). Asking one new tag about every name stays one request under a second, as ticket 01 found.
- The meanings were fixed before the review. The reviewer's ticks chose between them.

**Answers already kept stay untouched.** The ask only reads `kept-tags.json` and `suggested-tags.json`. Their sha256 was the same before the ask, after it, and after the join. ทะเล is stored on its own in `assets/added-tag.json`.

**Near-duplicate tags.** Every name that kept ทะเล also keeps กุ้ง, ปลา and ปู. So ทะเล adds "several seafoods in one dish". It does not cover กุ้ง, ปู or ปลา. A search for ทะเล will not find ข้าวผัดกุ้ง, and a search for กุ้ง still finds กะเพราทะเล. Whether a person typing อาหารทะเล wants ข้าวผัดกุ้ง is a search question, not a tag question.

**What this shows.** A tag an owner adds can mean something narrower than its word. Without its tag meaning, Jev's suggestions follow the word and put the wrong names on top. Here 5 dropped names came above or among the kept ones. So the tag meaning of an added tag decides whether its suggested tags are any good.

**Files** (all in `assets/`):

- `keep-tags.js`: modes `thale-ask`, `thale-sheet` and `thale-join`.
- `review-thale.md`: the ticked blind sheet.
- `added-tag.json`: every variant's tag probabilities, usage, the kept names, and their ranks.
