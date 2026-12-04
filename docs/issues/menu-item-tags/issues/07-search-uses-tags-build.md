# 07: Make the search use tags

Type: task
Status: resolved
Blocked by: 02

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Build what [How does the search use tags?](03-search-uses-tags.md) settled, on the kept tags from [Keep or drop the suggested tags for every seed menu item](02-keep-seed-tags.md), so the planted queries can be run with tags. Done when:

- The kept tags are in the seed and in `intent.db`, and the search reads them.
- The split makes ไม่ before a tag word a one-word negation scope ([ADR 0004](../../../../intent-search/docs/adr/0004-mai-before-a-tag.md)).
- The Regex parser reads wanted and unwanted tags after taking out food type keywords, with the tag factor and the exclusion factor as settled; ไข่มุก is a เครื่องดื่ม keyword.
- The Jev parser's relatedness and unwanted questions, and the unwanted question in the goes-with call, carry the kept tags beside the name.
- The card lists tags, the answers panel shows wanted and unwanted tags, and the restaurant page rejects menu items with an unwanted tag.
- The existing tests pass, or each failure is recorded as a change tags made.

Record the extra input tokens per relatedness and unwanted question, and anything the build showed that the decision missed.

## Answer

Built on 2026-12-04. The full suite gives 145 passed, 1 expected fail (`it.fails` on purpose) and 0 failed, with the live tests run. The baseline gave 126 passed: 19 tests were added, and 11 existing tests were changed for the reasons listed below.

**Storage.** This settles the map's "How tags are stored" fog.

- The tag list is `TAGS` in `src/constants.js`: the 15 starter tags, then ทะเล. A tag is its own word.
- The seed gives each menu item `tags`. `seed/generate.js` writes them from `TAGS_BY_NAME`, one entry per name, built from `kept-tags.json` and `added-tag.json`. A name missing from that map stops the generator.
- `intent.db` gains `tag (name)` and `menu_item_tag (menu_item_id, tag)`, with foreign keys, the same shape as food types.
- The seed and the database hold no tag probabilities and no tag meanings. The search needs neither. Tag meanings stay in `assets/keep-tags.js`.
- 178 tag rows over 95 menu items: 156 from ticket 02, plus 3 ทะเล from ticket 06, counted once per menu item. ทะเล is on the list because the tag list grows. It is "either" in planted case 1, so it changes no score.

**What was built**, as [How does the search use tags?](03-search-uses-tags.md) settled:

- **Split** (`src/split.js`). ไม่ followed by a tag word is a one-word negation scope, and the side the text was on carries on after that word. The tokenizer always cuts ไม่ off as its own word ("ไก่ทอดไม่เผ็ด" gives ไก่ · ทอด · ไม่ · เผ็ด), so the rule matches the next word exactly. ADR 0004 is now accepted.
- **Regex parser** (`src/search.js`).
  - `answers` gains `wantedTags` and `unwantedTags`. Each has the same `{ chosen, probabilities }` shape as the food type answers, over `TAG_OPTIONS`, and `none` is chosen when no tag is found.
  - Tags are found by substring once every food type keyword is cut out. The cut works by character cover, not by removing keywords one at a time: removing ข้าวมันไก่ first from "ข้าวมันไก่ทอด" would leave a false ทอด.
  - Factors are `{ type, tag, exclusion }`, and the exclusion factor also covers unwanted tags.
  - ไข่มุก is a เครื่องดื่ม keyword.
- **Jev parser.** `nameWithTags` gives the name as "ข้าวหมูกรอบ (หมู, ทอด)", or the bare name when it has no tag. That form goes to:
  - the relatedness question;
  - the unwanted question in the relatedness call;
  - the unwanted question in the goes-with call.

  The goes-with question still gets the bare name. The relatedness call asks once per unique name with tags. Names and tags match one to one, since size variants share their tags.
- **Restaurant page.** `topUps` takes `unwantedTags`, and the API passes it as `&unwantedTags=`. A menu item with an unwanted tag is hidden and is in no top-up. An unknown tag is rejected.
- **Page.**
  - A search card lists its tags (แท็ก: …).
  - The Regex factor line reads ประเภท × แท็ก × ไม่เอา.
  - After the Regex parser, the answers panel shows two more question cards: แท็ก and ไม่เอาแท็ก.
  - Restaurant page cards do not list tags.

**Changed tests (11), each a change tags made:**

- 3 Regex tests expected factors `{ type, exclusion }`. They now expect `tag: 1` as well.
- 1 test expected `answers` keys `['type', 'unwanted']`. It now also expects `wantedTags` and `unwantedTags`.
- 6 canned Jev search tests, whose stub read the asked name back from the question. The stub now strips the tags. The test of the unwanted question now also checks that บิงซูมะม่วง is asked as "บิงซูมะม่วง (หวาน, เย็น)", and the throw test now names "โมจิ (หวาน, เย็น)".
- 1 canned top-up test now expects the unwanted nouls to name "ไก่ทอดหาดใหญ่ (เล็ก) (ทอด, ไก่)" and the like.

**Added tests (19):**

- the split and the tag answers for 9 queries, including ไม่เผ็ดไม่หวาน, ไก่ทอดไม่รีบ, ชานมไข่มุก and ข้าวมันไก่ทอด;
- ไข่มุก as a drink;
- อยากกินกุ้ง, อยากกินกุ้งทอด (0.5), ข้าวผัดกุ้ง, ไก่ทอดไม่เผ็ด and ไม่ใช่ของทอด;
- tag order;
- 2 top-up tests;
- 1 seed test: 178 rows, only tags from the tag list, and the same tags for the same name.

**Extra input tokens** (`assets/tag-token-cost.js`, `jev-1.14.0`, one run each, 2026-12-04). Both questions were asked about all 85 names in one request of 170 nouls:

| Names | Input tokens | Time |
|---|---|---|
| bare | 26,179 | 749 ms |
| with tags (159 kept tags over 85 names) | 27,727 | 471 ms |

That is about 1,548 more input tokens, +5.9%. It comes to about 9 tokens per question, or about 5 per tag in each question. Output tokens are the same. The time difference is noise: one run each.

**What the build showed that the decision missed:**

- **Brackets in names.** Some seed names already end in brackets for a size, so Jev gets "ไก่ทอดหาดใหญ่ (เล็ก) (ทอด, ไก่)". The decision's "(หมู, ทอด)" form was kept as written. If ticket 09 finds Jev misreading sizes as tags, this is the first thing to change.
- **Two kept tags clash with the answer keys.** Neither is a build question. Ticket 09 measures both.
  - The reviewer kept กุ้ง for ก๋วยเตี๋ยวต้มยำ. So the Regex parser's "อยากกินกุ้ง" shows it, but case 1's answer key says to hide it.
  - ข้าวผัดหมู and ข้าวผัดกุ้ง keep no ผัด tag, and ข้าวผัดปู keeps one.
- **Overlapping food type keywords.** These needed a cut by character cover. The decision only covered one keyword at a time.
- **The page was not opened in a browser.** It compiles (`vite build`), and the API it calls is covered by the tests.
