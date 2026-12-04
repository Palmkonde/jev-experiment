# 01: What does Jev ask to give a tag probability?

Type: prototype
Status: resolved
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which Jev request gives every seed menu item name a tag probability for every starter tag, good enough to list suggested tags highest first? Settle:

- The Thai wording of the tag noul and its criteria, given the menu item name only, and whether one wording fits all four kinds of tag (cooking, main ingredient, taste, temperature) or each kind needs its own.
- How the nouls are grouped into requests: one request per name with 15 nouls, one per tag with 85 nouls, or larger batches. 85 names × 15 tags is 1,275 nouls; `PIPELINE.md` Known issues gives about 130 input tokens per question and a 64k token cap per request. Give the measured input tokens and time for the chosen grouping, and the cost of asking one new tag about every name.
- What the result looks like for a person to review: suggested tags per name, highest first, with their tag probabilities.

Probe on a handful of names with an obvious answer and a few hard ones (หมูกรอบ for ทอด, ส้มตำไทย for กุ้ง, ต้มยำ for เผ็ด). Link the probe script and its output from the answer; don't paste them in.

## Answer

**Request.** One noul per (menu item name, tag), with the name and the tag in the noul's instructions and an empty `state`, grouped **one request per tag**: 85 nouls each, 15 requests for the 15 starter tags. Wording "D" in the probe:

- One wording for every kind of tag: `instructions: { candidate: <name>, tag: <tag>, question: 'แท็ก \`tag\` บอกลักษณะของเมนู \`candidate\` ได้ถูกต้องไหม' }`, `criteria.true: 'ถูกต้อง เมนูนี้ตามที่คนทั่วไปรู้จัก มีลักษณะตาม \`tag\` ไม่ว่าจะเป็นวิธีปรุง วัตถุดิบหลัก รสชาติ หรืออุณหภูมิ'`, `criteria.false: 'ไม่ถูกต้อง เมนูนี้ตามที่คนทั่วไปรู้จัก ไม่มีลักษณะตาม \`tag\`'`.
- A tag whose word alone is ambiguous is sent with a short meaning in brackets: เนื้อ (เนื้อวัว), ไข่ (ไข่ไก่หรือไข่เป็ด), ดิบ (เนื้อสัตว์หรือปลาที่กินดิบ ไม่ผ่านความร้อน), ปลา (เนื้อปลา ไม่นับน้ำปลา). So a tag in the tag list is a word plus an optional meaning that Jev sees and the search does not need.

**Why this wording.** On 16 probe names with a guessed answer, two runs each on `jev-1.14.0`, counting guessed tags inside the top N (N = how many were guessed):

- A, the same wording with no meanings: 35/35 in three of four runs, 34/35 in one. But เนื้อ was read as "meat": pork and chicken items scored .50 to .85 on it.
- B, one wording per kind of tag: 33/35 twice, and the same เนื้อ problem.
- C, wording A with meanings for เนื้อ, ไข่ and ดิบ: 35/35 and 34/35, with the เนื้อ false hits gone. On all 85 names, ดิบ still scored .4 to .8 on drinks and ice cream, and ปลา .62 on ไก่ทอดน้ำปลา.
- D, wording C with ดิบ and ปลา narrowed: 34/35 twice. Drinks drop to .02 to .04 on ดิบ, and ไก่ทอดน้ำปลา to .06 on ปลา. The one miss is ปลา on ส้มตำปูปลาร้า (.36): ปลาร้า is now read like a sauce. That is defensible, and a person can add it back.

**Hard cases, wording D.** หมูกรอบ items rank ทอด second at .71 to .77, after หมู (today's ของทอด miss, chart 5). ส้มตำไทย gets กุ้ง .45, below เผ็ด .93. ต้มยำ dishes get เผ็ด .92 to .94. The weakest name is น้ำตกหมู: เนื้อ .49, ต้ม .46, หมู .43, with nothing clear. Its name does not say what it is.

**Grouping and cost** (all 85 names × 15 tags = 1,275 nouls, wording D):

| Grouping | Requests | Input tokens | Per noul | Wall time, 6 in parallel |
|---|---|---|---|---|
| One request per name, 15 nouls | 85 | 362,190 | 284 | 4.0 s |
| **One request per tag, 85 nouls** | 15 | 344,060 | 270 | 1.1 s |
| 10 names per request, 150 nouls | 9 | 342,506 | 269 | 0.8 s |

- Grouping barely moves the answers: against one request per name, the mean difference is .01 and the largest is .13 (per tag) or .20 (10 names).
- 20 names per request (300 nouls, about 84k tokens) was refused with `max_tokens_exceeded`, over the 64k cap. One request per tag fits about 230 names.
- One request per tag was chosen because asking one new tag about every name is the same request: 22,382 input tokens and about 300 to 320 ms for the 85 names. All 15 tags cost about $0.014 at $0.042 per million input tokens.
- About 270 input tokens per noul is about twice the 130 per relatedness question in `PIPELINE.md`, since the tag noul's criteria are longer.

**What a person reviews.** Per name, every tag in the tag list, highest tag probability first, with no cut: for example `ข้าวหมูกรอบ | หมู .93, ทอด .77, ไข่ .35, เย็น .30, …`. See the review table at the end of the output file. It was made with one request per name, so the differences are as above.

**Assets** (branch `prototype/tag-noul` on origin, never merged):

- Probe script: `intent-search/seed/tag-noul.PROTOTYPE.js` (`node seed/tag-noul.PROTOTYPE.js wordings`, then `groupings D_generic_meaning_narrow`).
- Output: `intent-search/seed/tag-noul.PROTOTYPE-output.md`, with every wording run and the review table.
- Raw probabilities and per-request usage: `intent-search/seed/tag-noul.PROTOTYPE-raw.json`.
