# 02: Wanted food types: one noul per food type

Status: resolved

**What to build:** "ข้าวไก่ทอด", with the Jev parser, shows both the ข้าวมันไก่ and the ไก่ทอด menu items, ordered by relatedness, and the ประเภท card lists both. To make that work, the Jev parser asks the wanted food types question as one noul per food type (15 nouls) instead of one `choice`, so its single request holds 30 nouls and no `choice`. A food type with a noul probability over A13 is chosen as wanted. ไม่ระบุ is chosen when none is, and then every food type is wanted. The type factor becomes 0 or 1, read from the chosen wanted food types for both parsers. Match confidence is therefore 0 or 1 for both parsers. The gate (A11) stays unchanged and now hides nothing beyond A6. The `confidence` field leaves both parsers' answers and the page. The wanted wording is tuned until every live planted case passes 5 of 5 runs.

Spec: `docs/issues/noul-per-food-type/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01 (Unwanted food types: one noul per food type). It reuses A13, the answer mapping and the canned Jev response tests, and it edits the same request.

- [x] The Jev parser's one request holds 30 nouls, `type_<food type key>` and `unwanted_<food type key>`, generated from the food type list, and no `choice`.
- [x] A wanted food type is chosen when its noul probability is strictly greater than A13, the same A13 as ticket 01.
- [x] The type answer is `{ chosen, probabilities }` for both parsers: P for each food type (the noul probability for the Jev parser), plus ไม่ระบุ with P 1 when no food type is chosen and 0 otherwise.
- [x] Neither parser's answers have `confidence`, and the search result's contract comment says so.
- [x] A missing or non-numeric wanted noul makes the search throw an error that names the question.
- [x] The type factor is 1 when the menu item has a chosen wanted food type, or ไม่ระบุ is chosen, and 0 otherwise, for both parsers. The search no longer reads `probabilities`. The Regex parser's results and their order do not change.
- [x] The gate (A11) code is unchanged. Every menu item shown after the Jev parser has match confidence 1.
- [x] The ประเภท card has a fixed Thai card text, lists every chosen wanted food type, and shows no question confidence. No part of the page reads a Jev question's instructions.
- [x] Canned Jev response tests (from ticket 01) also check:
  - a wanted P of exactly 0.5 is not chosen and 0.51 is;
  - several wanted food types over 0.5 are all chosen and their menu items shown;
  - with none over 0.5, ไม่ระบุ is chosen and every menu item without an unwanted food type is shown;
  - a food type both wanted and unwanted is hidden;
  - a missing wanted noul throws an error naming it;
  - the request holds all 30 noul keys.
- [x] A new live planted case: "ข้าวไก่ทอด" shows both ข้าวมันไก่ and ไก่ทอด menu items. The comment on the "ไก่ทอด" live case that avoids "ข้าวไก่ทอด" because of the split is gone.
- [x] The live question-key check expects the 30 noul keys. The comments that justify the A2 wording by the gate are updated.
- [x] The wanted wording (A2) says a food named after a negation word is not wanted. "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" must still show ข้าวมันไก่ต้ม: if wanted ไก่ทอด went over 0.5 there, nothing would be shown.
- [x] With the key exported, the whole live suite passes 5 runs out of 5. The cases are ไก่ทอด, ไก่ทอดไม่รีบ, ไก่ทอดราคาไม่แพง, เครื่องดื่มซ่าๆ, เครื่องดื่มที่ไม่ซ่า, ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า, อะไรก็ได้ที่ไม่ใช่ไก่ทอด, ไม่เอาไก่ทอด เอาข้าวผัด, อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่ and ข้าวไก่ทอด.
- [x] `intent-search/PIPELINE.md` matches the code. Chart 2 shows 30 nouls. Chart 4 shows the 0-or-1 type factor for both parsers. The A11 row says the gate hides nothing beyond A6 while match confidence is 0 or 1. The Known issues bullets give the wanted noul probability ranges from the 5 runs, and the bullet on food type being the finest thing the search understands is still true.
- [x] `intent-search/GLOSSARY.md`: match confidence and factor are 0 or 1. The gate entry is unchanged.

## Answer

Built in 2973136 and 5d92a7f; review fixes in 41b8b4c. The orchestrator ran the live suite 5 times, 50/50 tests passing in each run.
