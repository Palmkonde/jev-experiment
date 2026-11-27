# 02: Jev parser asks the unwanted question and hides unwanted food types

Status: ready-for-agent

**What to build:** The Jev parser asks Jev the unwanted food type question in the same single request as the other three questions. The exclusion factor reads Jev's answer, so a menu item with an unwanted food type falls below the 0.5 cut and is hidden. When the query names several unwanted food types, all of them are hidden. On the page, the ไม่เอา card shows Jev's probability for every option and Jev's question confidence. `PIPELINE.md` matches the new behavior.

Spec: `docs/issues/unwanted-food-types/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01 (Regex parser answers the unwanted question; the page shows the fourth card and the exclusion factor).

This wording came from the prototype and is the wording that was measured. Only the food type question's ไม่ระบุ criterion changes. Budget and urgency do not change.

```jsonc
"type": {
  "type": "choice",
  "instructions": "ผู้ค้นหาอยากกินอาหารประเภทใด?",
  "criteria": { /* the 15 food type labels */,
    "unspecified": "ไม่ระบุ: ไม่ได้บอกว่าอยากกินประเภทใด กินอะไรก็ได้ หรือบอกแค่สิ่งที่ไม่ต้องการ" }
},
"unwanted": {
  "type": "choice",
  "instructions": "ผู้ค้นหาบอกว่าไม่ต้องการอาหารประเภทใด?",
  "criteria": { /* the 15 food type labels */,
    "none": "ไม่มี: ไม่ได้บอกว่าไม่ต้องการอาหารประเภทใด" }
}
```

The exclusion factor works like this. Let U be the unwanted answer's probabilities, and let top be the highest U over the 15 food types, leaving out `none`. A food type's unwanted share is (1 − U(none)) × U(t) / top, or 0 when top is 0. A menu item's exclusion factor is 1 minus the largest unwanted share among its food types.

- [ ] The Jev request carries four questions in one call: the food type question with the new ไม่ระบุ wording, `unwanted`, budget and urgency. The Thai wording of all four lives where the A2 adjust point lives.
- [ ] Jev's unwanted answer maps into `answers.unwanted`: P for the 15 food types plus `none`, chosen as Jev's pick, and Jev's question confidence.
- [ ] A Jev response with no `unwanted` answer throws the same "no answer for" error as the other questions.
- [ ] The exclusion factor follows the rule above, and match confidence uses it.
- [ ] Live test (skipped without `TYPESAFE_API_KEY`): "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" hides every menu item with the food type ไก่ทอด, เบอร์เกอร์/พิซซ่า or เครื่องดื่ม. It shows at least one ก๋วยเตี๋ยว menu item and one ส้มตำ menu item.
- [ ] Live test: "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" hides every ไก่ทอด menu item, including `khao-man-kai-tod-55`, and shows `near-chicken-rice-2` (ข้าวมันไก่ต้ม).
- [ ] Live test: "ไม่เอาไก่ทอด เอาข้าวผัด" shows only menu items with the food type ข้าวผัด, and none with ไก่ทอด.
- [ ] Live test: "ไก่ทอด" still shows all 14 ไก่ทอด menu items.
- [ ] Live test: the request carries four questions, and `answers.unwanted.probabilities` has a key for every food type plus `none`.
- [ ] If the case 1 live test fails on the thin margin (pizza was 0.48 in the prototype), tune the A2 wording. Do not loosen the test.
- [ ] `PIPELINE.md` is updated:
  - chart 1 shows four answers
  - chart 2 shows four questions
  - chart 3 shows the Regex parser answering ไม่มี
  - chart 4 shows the exclusion factor and the four-factor product
  - the A2 row covers four questions

## Comments

**2026-11-27, A2 tuning (live, `jev-1.13.0`).** The prototype wording failed two live tests:

- "ไก่ทอดไม่รีบ" (an existing test) showed nothing: Jev read ไม่รีบ as negating ไก่ทอด, unwanted ไก่ทอด .79. Fixed by the ไม่มี criterion's example (คำว่า ไม่ ที่ใช้กับเรื่องอื่น เช่น ไม่รีบ หรือไม่แพง ไม่นับ): unwanted ไม่มี .79 to .91, all 14 ไก่ทอด shown.
- Case 1 pizza flips between calls. 18 wordings tried, most of them 3 calls each. Hints about several food types ("บ้าง", "เท่ากัน", "ทุกประเภท", "แยกแต่ละชื่อ", a three-item example) pushed เบอร์เกอร์/พิซซ่า down to .09 to .15 and always showed it. The best, kept, adds "ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค": เบอร์เกอร์/พิซซ่า .16 to .28, pizza match confidence .30 to .66, hidden in about 7 of 12 calls. The test is not loosened, so case 1 still fails about 2 runs in 5. Not solved by wording; a fix needs a decision outside A2 (the exclusion rule or the question shape).
