# 02: Keep or drop the suggested tags for every seed menu item

Type: task
Status: resolved
Blocked by: 01, 04, 05

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Standing in for the owner, which suggested tags does each of the 85 distinct seed menu item names keep? Done when:

- Jev's suggested tags for every name, from the request settled in [What does Jev ask to give a tag probability?](01-tag-noul.md), are saved with their tag probabilities.
- A person has kept or dropped each starter tag by hand, blind to Jev: each name is shown with all starter tags in tag list order, with no tag probabilities and no Jev order, as settled in [How good must suggested tags be to show an owner?](05-suggestion-criteria.md). Jev's order is joined only afterwards. This is HITL: the agent prepares the list, and the person decides.
- The kept tags and Jev's full order are both saved, so [How good must suggested tags be to show an owner?](05-suggestion-criteria.md) can score one against the other.

Record where the files are and how many tags were kept and dropped.

## Answer

Done. Every starter tag was kept or dropped by hand for all 85 names, blind to Jev, then joined to Jev's order.

**Files** (all in `assets/`):

- `keep-tags.js`: the script. `ask` asks Jev, `sheet` and `html` make the blind review, `join` joins it to Jev's order.
- `suggested-tags.json`: Jev's tag probabilities and full order for every name. One request per tag with the wording from ticket 01: 15 requests, 1,275 nouls, 344,060 input tokens, 1.3 s wall time with 6 requests at a time, `jev-1.14.0`, run 2026-12-04.
- `review.md`: the ticked blind sheet (`review.html` is the same sheet to click through).
- `kept-tags.json`: per name, the kept tags, the dropped tags and Jev's full order. This is what ticket 05's score and ticket 07's build read.

**Counts.** 156 tags kept, 1,119 dropped, of 1,275. By kind: cooking 44, main ingredient 64, taste 30, temperature 18. Every kind has 10 or more kept tags, so ticket 05's per-kind bar applies to all four.

**Names with no kept tag (3).** พิซซ่ามาร์เกอริต้า (ถาดเล็ก) and (ถาดใหญ่), and พิซซ่าฮาวายเอี้ยน (ถาดเล็ก). The reviewer left Hawaiian empty on purpose: ham and pineapple were too ambiguous as หมู and หวาน. ข้าวหน้าปลาไหล was first left empty; on a check, the reviewer kept ปลา for it (eel counts as fish meat). These are R-precision's empty cases: a name with no kept tag adds nothing to ticket 05's pooled score.

Size variants of the same dish (ไก่ทอดหาดใหญ่, พิซซ่ามาร์เกอริต้า) were ticked the same.

**Fixed after review (2026-12-04).** Three ticks had landed one column to the left of the tag the name says, and were moved: ไก่ทอดสมุนไพร ผัด to ทอด, ก๋วยเตี๋ยวเรือเนื้อ ไก่ to เนื้อ, ปีกไก่ทอด 6 ชิ้น หมู to ไก่. These are slips, not judgments, so the review stays blind. The counts are unchanged.
