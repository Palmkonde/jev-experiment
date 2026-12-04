# 09: Run the planted cases with tags and write the decision

Type: task
Status: resolved
Blocked by: 05, 07

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Do tags make the search better, and are suggested tags good enough to show an owner? Done when:

- The 8 planted cases from [Which planted queries decide whether tags make the search better?](04-better-search-criteria.md) are run on the search with tags from [Make the search use tags](07-search-uses-tags-build.md): the Regex parser once, the Jev parser 5 times, back to back with 5 fresh baseline runs on today's code and the same recorded Jev version. Score both with `assets/score.js`.
- Each case on each parser is read as improve, same or worse, and the bar from ticket 04 is checked per parser, with the existing test suite as the no-break set.
- The two charts from ticket 04 are drawn from one long table: errors per case, baseline beside tags, and tags minus baseline per case.
- The suggested tags are scored against the bar from [How good must suggested tags be to show an owner?](05-suggestion-criteria.md).
- The decision on both questions is written into the map.

Record the Jev version, the input tokens and time, and any case whose answer key a person would now write differently.

## Answer

Run on 2026-12-04 (08:07 UTC). Both questions are answered **yes**. Tags make the search better on the Regex parser, but not on the Jev parser. Suggested tags are good enough to show an owner, and every kind of tag passes.

**How it was run** (all files in `assets/`):

- `tags-run.js` runs both variants in one process with one tokenizer: the search with tags (commit `c7829da`) and the code before tags (`1dcd316`, from a git worktree). For each case it runs Regex once per variant, then Jev 5 times on the baseline and 5 times with tags. The results go to `baseline-rerun.json` and `tags.json`, in the shape of `baseline.json`.
- `score.js` scores each file, as before. It now also exports the error count split into misses and false shows. On all three results files, its output is the same as the committed scorer's.
- `compare.js` writes the long table `long-table.csv`, with columns `parser, case, variant, run, misses, false_shows, errors, judged, jev_version`. It prints each verdict, the bar, and the menu items still wrong with tags.
- `charts.js` draws the two charts from `long-table.csv` into `charts.html`. The paired dot chart shows errors per case, baseline beside tags, with Jev's runs as faint dots. The bars show tags minus baseline per case, coloured improve, same or worse, with a min–max whisker for Jev. Each parser has its own panel and its own scale, since Regex errors reach 88 and Jev errors reach 16. The page also holds a table view.
- `node keep-tags.js score` gives the suggested tags' pooled R-precision from `kept-tags.json`.

**Jev version, tokens and time.** `jev-latest` answered as **`jev-1.14.0`** on every call of both variants, the same version as ticket 04's baseline.

| Variant | Jev calls | Input tokens | Output tokens | Jev time, 40 searches |
|---|---|---|---|---|
| baseline | 75 | 577,790 | 60,485 | 30.8 s |
| tags | 70 | 676,930 | 67,785 | 28.0 s |

The tags runs used 99,140 more input tokens (+17%), even with 5 fewer calls. Ticket 07 measured +5.9% for the same questions. The difference has two sources:

- ไม่เผ็ด and ไก่ทอดไม่เผ็ด now have เผ็ด inside negation, so they ask the unwanted question about every menu item. That adds nouls.
- ไม่เผ็ด's text outside negation is now empty, so it makes no wanted call. That is where the 5 fewer calls come from.

The time difference is network noise: the same baseline took 22.1 s in ticket 04.

**Search: per case** (errors; Jev values are the mean of 5 runs):

| # | Case | Regex: baseline → tags | Verdict | Jev: baseline → tags | Verdict |
|---|---|---|---|---|---|
| 1 | อยากกินกุ้ง | 88 → 1 | improve | 0 → 0 (top N) | same |
| 2 | อะไรก็ได้ที่ไม่ใช่ของทอด | 18 → 1 | improve | 0 → 0 | same |
| 3 | ไม่เผ็ด | 16 → 6 | improve | 16 → 0 | improve (clear) |
| 4 | ของหวานเย็นๆ | 3 → 1 | improve | 0 → 0 (top N) | same |
| 5 | ข้าวผัดกุ้ง | 1 → 0 | improve | 0 → 0 (top N) | same |
| 6 | ไก่ทอดไม่เผ็ด | 0 → 0 | same | 0 → 0 | same |
| 7 | ไม่เอาหมู | 20 → 2 | improve | 1.8 (1–2) → 1.4 (1–2) | same |
| 8 | ชานมไข่มุก | 0 → 0 | same | 1 → 1 | same |

The fresh baseline matches ticket 04's baseline on every case except Jev case 7 (1.8 here, 1.6 there). The set of cases with baseline errors is the same.

**The bar from ticket 04:**

- **Regex parser: yes.** 6 of 6 cases with baseline errors improve, where 5 were needed. None of the 8 gets worse.
- **Jev parser: no.** 1 of 3 (cases 3, 7, 8) improves, where all 3 were needed. None gets worse.
  - Case 3's improvement comes from the split (ADR 0004: ไม่ before a tag word). It does not come from tags beside names in Jev's questions.
  - Tags beside names fixed ราเมงทงคตสึ and ต้มแซ่บกระดูกอ่อน on case 7, but they newly hide สุกี้ชุดเล็ก (see below). Case 8's one error, บัวลอยไข่หวาน, comes from Jev choosing the dessert food type, which tags do not touch.
- **No-break set:** `npx vitest run` with the live tests gives 145 passed, 1 expected fail (`it.fails` on purpose), 0 failed, 0 skipped. No existing planted case broke. The 11 tests ticket 07 changed were changed for the new shapes, not for new results.

A "yes" on one parser is enough, so **tags make the search better: yes, on the Regex parser.**

**Suggested tags** (ticket 05's pooled R-precision on the saved run from ticket 02, `jev-1.14.0`; 3 names with no kept tag add nothing):

| Kind | Hits / kept tags | R-precision |
|---|---|---|
| all starter tags | 145 / 156 | **0.929** |
| cooking | 41 / 44 | 0.932 |
| main ingredient | 60 / 64 | 0.938 |
| taste | 27 / 30 | 0.900 |
| temperature | 17 / 18 | 0.944 |

The overall score clears the 0.85 bar, and every kind has 10 or more kept tags at 0.85 or above. So **suggested tags are good enough to show an owner: yes**, with suggestions for every kind. ทะเล is reported on its own in [Add ทะเล as the first new tag](06-add-first-tag.md). With its tag meaning, its 3 kept names were Jev's top 3.

**Answer keys a person would now write differently.** Neither change moves a verdict.

- **Case 7, สุกี้ชุดเล็ก.** The key says must show. The reviewer kept หมู for it, so both parsers hide it with tags (Jev's unwanted probability is 0.70–0.73). A suki set usually carries pork, so a person would now put it under either. With that change:
  - Jev case 7 goes from 1.8 to 0.4, which is an improve. Jev would then reach 2 of 3, still a no.
  - Regex case 7 goes from 2 to 1.
- **Case 1, ก๋วยเตี๋ยวต้มยำ.** The key says must hide. The reviewer kept กุ้ง for it, as ticket 07 noted. Either would be fairer.

**What the remaining Regex errors show: kept tags, not the search.** The other errors left with tags trace to tags the blind review did not keep, and Jev ranks most of them high:

- เผ็ด is not kept for ต้มยำกุ้งน้ำข้น, ต้มยำไก่ and the four กะเพรา names. This gives 6 errors on ไม่เผ็ด. Jev gives เผ็ด 0.89–0.95 for these names.
- ทอด is not kept for ข้าวหน้าหมูทงคัตสึ. This gives the 1 error on case 2. Jev gives ทอด 0.91.
- เย็น is kept for โทสต์เนยน้ำตาล, which gives the 1 error on case 4. Jev gives เย็น 0.10. Worth one look from the reviewer: it may be a slip like the three fixed in ticket 02.
- พิซซ่าฮาวายเอี้ยน (ถาดเล็ก) keeps no หมู, on purpose. That gives 1 error on case 7, and Jev gives หมู 0.88.

These were left as kept, since ticket 02's review is the measurement. They do suggest that an owner who sees Jev's suggestions would miss fewer tags than a blind reviewer did.
