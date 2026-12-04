# 04: Which planted queries decide whether tags make the search better?

Type: grilling
Status: resolved
Blocked by: 08

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which queries, and which expected results, decide that tags make the search better? Set this before any tag exists, so the results can't shape the bar. Settle:

- The planted queries, each with the menu items it must show, hide or rank first. Start from today's misses: "อะไรก็ได้ที่ไม่ใช่ของทอด" (หมูกรอบ names near the cut after the Jev parser), "อยากกินกุ้ง" (the Regex parser shows all 95 menu items), "ไม่เผ็ด", "ของหวานเย็นๆ". Add queries that tags must not break: the existing planted cases in `intent-search/src/search.test.js`.
- The baseline: what each query gives today on both parsers, measured on the current code before tags.
- The bar: how many planted queries must improve, and how many may get worse, for a "yes". Whether both parsers must improve, or one is enough.
## Answer

Settled by grilling on 2026-12-04, with the score and the bar shaped by [How do we score and chart the planted cases?](08-scoring-research.md). The answer keys, the baseline runs and the scorer are in [`assets/`](../assets/baseline-summary.md).

**Planted cases with an answer key.** Each new planted case has an answer key written now, from what the query asks, never from tags: **must show**, **must hide**, and **either** (not scored). A tag that ticket 02 drops can cost the search a point; that is the measurement. "Rest" means every other seed menu item.

1. **อยากกินกุ้ง** (only a tag, wanted). Must show: ข้าวผัดกุ้ง, ต้มยำกุ้งน้ำข้น. Either: กะเพราทะเล, สุกี้น้ำทะเล, ชาบูหม้อเดี่ยวทะเล, ส้มตำไทย. Must hide: rest.
2. **อะไรก็ได้ที่ไม่ใช่ของทอด** (cooking tag, unwanted). Must hide: every fried_chicken menu item, ข้าวมันไก่ทอด, ข้าวหมูกรอบ, ข้าวหมูแดงหมูกรอบ, กะเพราหมูกรอบ, ข้าวหน้าหมูทงคัตสึ. Either: กะเพราหมูสับไข่ดาว. Must show: rest.
3. **ไม่เผ็ด** (taste tag, ไม่ before the tag). Must hide: ส้มตำไทย, ส้มตำปูปลาร้า, ส้มตำลาว, ลาบหมู, ลาบเป็ด, น้ำตกหมู, น้ำตกเนื้อ, ต้มแซ่บกระดูกอ่อน, ก๋วยเตี๋ยวต้มยำ, ต้มยำกุ้งน้ำข้น, ต้มยำไก่, กะเพราหมูสับไข่ดาว, กะเพราไก่, กะเพราหมูกรอบ, กะเพราทะเล. Either: ไก่ทอดเกาหลี (เล็ก), ไก่ทอดเกาหลี (ใหญ่), รามยอน, every suki_shabu menu item. Must show: rest.
4. **ของหวานเย็นๆ** (food type plus temperature tag). Must show: ไอศกรีมกะทิ, ไอศกรีมวานิลลา, บิงซูมะม่วง, ทับทิมกรอบ, ลอดช่องสิงคโปร์. Either: โมจิ, น้ำมะพร้าวปั่น. Must hide: rest.
5. **ข้าวผัดกุ้ง** (food type plus ingredient tag). Must show, ranked first: ข้าวผัดกุ้ง. Either: ข้าวผัดหมู, ข้าวผัดปู, ข้าวผัดญี่ปุ่น. Must hide: rest.
6. **ไก่ทอดไม่เผ็ด** (the ADR 0004 trap). Must show: every fried_chicken menu item except the either ones. Either: ไก่ทอดเกาหลี (เล็ก), ไก่ทอดเกาหลี (ใหญ่), ไก่ทอดสมุนไพร. Must hide: rest.
7. **ไม่เอาหมู** (ingredient tag, unwanted, pork hidden in some names). Must hide: every name with หมู, ราเมงทงคตสึ, ต้มแซ่บกระดูกอ่อน, พิซซ่าฮาวายเอี้ยน. Either: บะหมี่เกี๊ยว. Must show: rest.
8. **ชานมไข่มุก** (the ไข่ substring trap). Must show: ชานมไข่มุก. Must hide: every non-drink menu item with ไข่ in its name. Either: rest.

**No-break set.** The existing planted cases in `intent-search/src/search.test.js`, canned and live. Tags must not make one that passes today fail.

**Score per case.** Either menu items are dropped first. The error count is must-show menu items hidden plus must-hide menu items shown. Where a wanted tag can only rank, on the Jev parser for cases 1, 4 and 5, it is instead the must-show menu items outside the top N, N the size of must show. On the Regex parser, case 5 adds 1 error when ข้าวผัดกุ้ง is not first; its top N is taken over everything shown, either items included, since dropping them would put it first by default. `node assets/score.js` scores any results file the same way.

**Runs.** The Regex parser runs once. The Jev parser runs 5 times per case on `jev-latest`, reported as mean with min–max, and the version Jev answers as is recorded; the tags runs go back to back with fresh baseline runs on the same version.

**Improve, same or worse per case.** Regex parser: any change in the error count. Jev parser: the mean of 5 tags runs against the mean of 5 baseline runs; a drop of 1 or more is improve, a rise of 1 or more is worse, else same, and "clear" when no tags run overlaps any baseline run.

**The bar.** "Yes" on a parser when all three hold: at least ¾ (rounded up) of the cases with errors at baseline improve; none of the 8 cases gets worse; no existing planted case breaks. Cases at 0 on the baseline only check that nothing breaks. A "yes" on one parser is enough, and the write-up names which; "no" on both is a no.

**Report.** Per parser, the count of cases improved, same and worse; no mean across cases and no p-value. Two charts from one long table (`parser, case, variant, run, misses, false_shows, errors, judged, jev_version`): a paired dot chart of errors per case, baseline beside tags, the Jev runs as faint dots; and bars of tags minus baseline per case, coloured improve/same/worse, with a min–max whisker for Jev.

**Baseline** (2026-12-04, today's code, `jev-latest` answering as `jev-1.14.0`; full table and notes in [baseline-summary.md](../assets/baseline-summary.md)):

| # | Case | Regex | Jev mean (min–max) |
|---|---|---|---|
| 1 | อยากกินกุ้ง | 88 | 0 (0–0), top N |
| 2 | อะไรก็ได้ที่ไม่ใช่ของทอด | 18 | 0 (0–0) |
| 3 | ไม่เผ็ด | 16 | 16 (16–16) |
| 4 | ของหวานเย็นๆ | 3 | 0 (0–0), top N |
| 5 | ข้าวผัดกุ้ง | 1, ranked second | 0 (0–0), top N |
| 6 | ไก่ทอดไม่เผ็ด | 0 | 0 (0–0) |
| 7 | ไม่เอาหมู | 20 | 1.6 (1–2) |
| 8 | ชานมไข่มุก | 0 | 1 (1–1) |

So the bar is: on the Regex parser, 5 of cases 1, 2, 3, 4, 5 and 7 improve; on the Jev parser, all 3 of cases 3, 7 and 8 improve. The existing test suite gives 126 passed, 1 expected fail (`it.fails` on purpose), 0 failed, with the live tests run. The baseline used 75 Jev calls, 577,790 input tokens and 22.1 s; running it again costs the same.

**What the baseline showed.** Case 2 is no longer a miss on the Jev parser: 0 errors in all 5 runs, where `PIPELINE.md` Known issues put the หมูกรอบ names near the cut on an older run. ไม่เผ็ด is read with no negation scope today, as ADR 0004 expects until it is built. Case 7's Jev misses, ราเมงทงคตสึ and พิซซ่าฮาวายเอี้ยน (ถาดเล็ก), sit at unwanted probability 0.45 to 0.50, just under the cut. The answer key's พิซซ่าฮาวายเอี้ยน is the seed's พิซซ่าฮาวายเอี้ยน (ถาดเล็ก).
