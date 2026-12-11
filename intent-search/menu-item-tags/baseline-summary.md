# Baseline: the 8 planted cases on today's search (no tags)

For [ticket 04](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/menu-item-tags/issues/04-better-search-criteria.md). Run 2026-12-04 (06:55 UTC) on the current code, unchanged. Jev model `jev-latest`, which answered as **`jev-1.14.0`** on all 75 calls. Regex parser once, Jev parser 5 times per query.

- Answer keys: [answer-keys.json](answer-keys.json), built by [answer-keys.js](answer-keys.js) from the ticket's names and food types; every one of the 95 seed menu items is in exactly one list per query (asserted).
- Raw runs: [baseline.json](baseline.json), built by [baseline.js](baseline.js): per query, per parser, per run, the shown and hidden menu item ids in display order with match confidence (Regex) or relatedness and unwanted probability (Jev), the split, the parser answers, ms, and each Jev response's `model` and `usage`.
- Scores: `node score.js`. Either items are dropped first. Error count: must-show hidden + must-hide shown. Jev parser on cases 1, 4 and 5 (a wanted tag can only rank): must-show outside the top N, N = |must show|. Regex parser on case 5: the set count plus 1 when ข้าวผัดกุ้ง is not first; case 5's top N is taken over everything shown, either items included.

## Error count

| # | Query | Parser | Errors per run | Mean | Min–max | Shown per run |
|---|---|---|---|---|---|---|
| 1 | อยากกินกุ้ง | Regex | 88 | 88 | 88–88 | 95 |
| 1 | อยากกินกุ้ง | Jev (top N) | 0, 0, 0, 0, 0 | 0 | 0–0 | 95, 95, 95, 95, 95 |
| 2 | อะไรก็ได้ที่ไม่ใช่ของทอด | Regex | 18 | 18 | 18–18 | 95 |
| 2 | อะไรก็ได้ที่ไม่ใช่ของทอด | Jev | 0, 0, 0, 0, 0 | 0 | 0–0 | 77, 77, 77, 77, 76 |
| 3 | ไม่เผ็ด | Regex | 16 | 16 | 16–16 | 95 |
| 3 | ไม่เผ็ด | Jev | 16, 16, 16, 16, 16 | 16 | 16–16 | 95, 95, 95, 95, 95 |
| 4 | ของหวานเย็นๆ | Regex | 3 | 3 | 3–3 | 9 |
| 4 | ของหวานเย็นๆ | Jev (top N) | 0, 0, 0, 0, 0 | 0 | 0–0 | 9, 9, 9, 9, 9 |
| 5 | ข้าวผัดกุ้ง | Regex (+ top N) | 1 | 1 | 1–1 | 4 |
| 5 | ข้าวผัดกุ้ง | Jev (top N) | 0, 0, 0, 0, 0 | 0 | 0–0 | 4, 4, 4, 4, 4 |
| 6 | ไก่ทอดไม่เผ็ด | Regex | 0 | 0 | 0–0 | 14 |
| 6 | ไก่ทอดไม่เผ็ด | Jev | 0, 0, 0, 0, 0 | 0 | 0–0 | 14, 14, 14, 14, 14 |
| 7 | ไม่เอาหมู | Regex | 20 | 20 | 20–20 | 95 |
| 7 | ไม่เอาหมู | Jev | 2, 1, 1, 2, 2 | 1.6 | 1–2 | 77, 76, 76, 77, 77 |
| 8 | ชานมไข่มุก | Regex | 0 | 0 | 0–0 | 17 |
| 8 | ชานมไข่มุก | Jev | 1, 1, 1, 1, 1 | 1 | 1–1 | 26, 26, 26, 26, 26 |

Jev cost: 40 searches, 75 calls (no wanted-food-type call for ไม่เอาหมู, whose text outside negation is empty), 577,790 input tokens and 60,485 output tokens in all, 22.1 s in all (about 0.55 s a search, tokenizer included). Regex: under 10 ms a search.

## Notes

- **ไม่เผ็ด and ไก่ทอดไม่เผ็ด have no negation scope**: the split puts the whole query outside (`inside` is empty), so neither parser asks an unwanted question. ไม่เผ็ด shows all 95 menu items on both parsers. ไก่ทอดไม่เผ็ด scores 0 only because its either list holds the 3 spicy-looking fried_chicken items.
- **ข้าวผัดกุ้ง, Regex**: 1 error: ข้าวผัดกุ้ง is shown second, after the cheaper ข้าวผัดหมู. The Jev parser put it first in all 5 runs.
- **ของหวานเย็นๆ, Jev**: scored by rank, 0 errors: the 5 cold desserts are the top 5 in every run. By the set rule it was 3 (บัวลอยไข่หวาน, โทสต์เนยน้ำตาล, ครัวซองต์ shown below them), which the Jev parser cannot hide on a wanted tag.
- **ชานมไข่มุก, Jev**: chose food types dessert and drink, so it shows 26 menu items; the 1 error is บัวลอยไข่หวาน (relatedness 0.16). Regex chose drink only.
- **ไม่เอาหมู, Jev**: the errors are พิซซ่าฮาวายเอี้ยน (ถาดเล็ก) and ราเมงทงคตสึ, shown with unwanted probability 0.45 to 0.50, just under the 0.5 cut.
- **อะไรก็ได้ที่ไม่ใช่ของทอด, Jev**: 0 errors in all 5 runs; the only either item, กะเพราหมูสับไข่ดาว, was hidden in 1 run (unwanted 0.53).
- **Answer key**: the ticket's "พิซซ่าฮาวายเอี้ยน" matches no seed name exactly; the seed name is "พิซซ่าฮาวายเอี้ยน (ถาดเล็ก)" (`pizza-tao-tan-3`), matched by prefix. Every other ticket name matched exactly.

## No-break set: the existing test suite

`cd intent-search && npx vitest run` with `TYPESAFE_API_KEY` loaded from `.env`, so the live tests ran (not skipped), 2026-12-04:

- 4 test files passed; **126 tests passed, 1 expected fail, 0 failed, 0 skipped** (127 in all).
- The expected fail is `it.fails` by design: `search.test.js` › Jev parser search (live API) › negation › "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" hides all three food types and still shows ก๋วยเตี๋ยว and ส้มตำ.
