# How do we score and chart the planted cases?

Date: 2026-12-04

Question from [ticket 08](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/menu-item-tags/issues/08-scoring-research.md): how to turn the 8 planted cases with an answer key (must show, must hide, either) from [ticket 04](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/menu-item-tags/issues/04-better-search-criteria.md) into numbers and charts that compare today's code (baseline) with tags, on the Regex parser and the Jev parser. Terms follow `intent-search/GLOSSARY.md`.

## TL;DR

- **The draft error count is a standard set measure.** It is TREC's linear set utility with the weights `(0, -1, -1, 0)`: no credit for a must-show menu item shown, -1 for a must-hide menu item shown, -1 for a must-show menu item hidden, nothing for a must-hide menu item hidden. `trec_eval` ships it as `utility` ([`m_utility.c`](https://github.com/usnistgov/trec_eval/blob/master/m_utility.c)). Keep it as the per-query score on both parsers, and log its two halves (misses and false shows) separately.
- **"Either" means drop the menu item before scoring.** This is the "condensed list" of Sakai (2007) and `trec_eval -J`: every unjudged item is removed from the result before any measure is computed. bpref is not needed. It was built for pools where an unjudged item's relevance is unknown, and Sakai found that condensed-list AP and nDCG beat it anyway ([Sakai 2007](https://doi.org/10.1145/1277741.1277756); [`trec_eval.c`](https://github.com/usnistgov/trec_eval/blob/master/trec_eval.c)).
- **The draft's rank-only rule for the Jev parser is R-precision.** "A must-show menu item outside the top N, N = the size of must show" is R minus the hits in the top R of the condensed list, where R = |must show|. At rank R, precision equals recall ([IR book §8.4](https://web.archive.org/web/2024/https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html); [`m_Rprec.c`](https://github.com/usnistgov/trec_eval/blob/master/m_Rprec.c)). It probably applies to case 4 as well as cases 1 and 5 (see §3).
- **nDCG adds nothing here.** It is for graded relevance ([Järvelin & Kekäläinen 2002](https://doi.org/10.1145/582415.582418)), and this answer key is binary. Case 5's "ranked first" is R-precision with R = 1.
- **Do not average raw error counts across queries.** Cases 2, 3 and 7 judge about 80 menu items each, while case 8 judges a handful, so one large case would swamp the mean. Precision at a fixed cutoff "does not average well" for the same reason ([`m_P.c`](https://github.com/usnistgov/trec_eval/blob/master/m_P.c)). The headline is a count of improved, same and worse cases per parser, which is what the draft bar already is.
- **No significance test means much at 8 queries, and these 8 are chosen, not sampled.** For scale: 5 improved and 0 worse is a one-sided sign test p of 0.031. 5 improved and 3 worse is 0.36, no better than a coin. Error rates with few topics are "larger than anticipated" ([Voorhees & Buckley 2002](https://doi.org/10.1145/564376.564432)). Smucker et al. (2007) advise against the sign and Wilcoxon tests even with many topics ([doi](https://doi.org/10.1145/1321440.1321528)). Read the count as a rule of thumb, not a p-value.
- **Jev parser: 5 runs, reported as mean plus min–max.** A case improves when the mean falls by at least 1 error. It is a *clear* improvement when the 5 tags runs and the 5 baseline runs do not overlap at all. Under "no difference", that happens by chance with p = 1/252 ≈ 0.004 one-sided (the exact Mann–Whitney U = 0 case, [Mann & Whitney 1947](https://doi.org/10.1214/aoms/1177730491)).
- **Charts:** (1) a per-query paired dot chart (dumbbell) of errors, with baseline and tags side by side, one panel per parser, and the Jev parser's 5 runs as faint dots; (2) per-query delta bars (tags − baseline) with a min–max whisker for the Jev parser, coloured improve/same/worse. A recall–precision arrow chart is optional and only worth drawing if misses and false shows trade off.
- **Restate the bar, yes, but only lightly.** Keep "≥ 5 of 8 improve", and keep the score as the error count, with the R-cutoff for the Jev parser's rank-only cases. Change "worse": on the Regex parser, which is deterministic, *any* extra error counts as worse. On the Jev parser, worse means the mean rose by ≥ 1 error. The draft's 1-error allowance belongs only where run-to-run noise exists.

---

## 1. Set measures for a shown/hidden result (both parsers)

The Regex parser returns a shown set: match confidence 1 or 0.5, sorted. The rest are hidden menu items (match confidence below 0.5). The Jev parser also returns a shown set: menu items with a wanted food type and an unwanted probability at or under the A19 cut, sorted by relatedness (`intent-search/PIPELINE.md` §1b, §5, "Why a menu item is hidden"). For each query, both outputs fill the contingency table that IR uses for unranked sets:

|  | must show | must hide |
|---|---|---|
| shown | hit (a) | false show (b) |
| hidden | miss (c) | correct hide (d) |

"Either" menu items appear in neither column (§2).

- **Precision, recall, F.** The IR book defines these on this table and warns against accuracy: "the data is extremely skewed: normally over 99.9% of the documents are in the nonrelevant category. A system tuned to maximize accuracy can appear to perform well by simply deeming all documents nonrelevant" ([IR book §8.3](https://web.archive.org/web/2024/https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-unranked-retrieval-sets-1.html)). `trec_eval` computes `set_F` as "(x+1) * P * R / (R + x*P)" ([`m_set_F.c`](https://github.com/usnistgov/trec_eval/blob/master/m_set_F.c)).
  - Here the skew flips from case to case. In cases 2, 3 and 7 most menu items are must show; in cases 1, 4, 5 and 6 most are must hide. F1 ignores correct hides, so it barely moves on cases 2, 3 and 7, where the whole point is hiding a few items out of 95.
- **Error count = linear utility.** `trec_eval`'s `utility` is "p1 * a + p2 * b + p3 * c + p4 * d … each retrieved relevant doc is worth something positive to a user, each retrieved nonrelevant doc has a negative worth, each relevant doc not retrieved may have a negative worth" ([`m_utility.c`](https://github.com/usnistgov/trec_eval/blob/master/m_utility.c)). The draft score is that measure with `p = (0, -1, -1, 0)`, sign flipped. Two properties make it the right fit here:
  - It is symmetric between show and hide. That suits cases 2, 3 and 7, where the job is to hide, as much as cases 1 and 4, where the job is to show.
  - It is a count of menu items a person would see wrongly, which is easy to read per query.
  - Its weakness is that it is unbounded. The same `trec_eval` help notes that its own summary "averages over all topics; it could be argued that simply summing is more useful". So use it per query, and do not average it across queries (§4).
- **Log misses and false shows apart.** Equal weights are a choice. Tags could trade one for the other, for example hiding more fried menu items in case 2 while also hiding some that are not fried. The total would hide that trade. Keeping `misses` (c) and `false_shows` (b) in the data costs nothing, and it is what chart 3 needs.

## 2. "Either": condensed lists, not bpref

- **bpref.** Buckley & Voorhees (2004) introduced bpref because "current evaluation measures are not robust to substantially incomplete relevance judgments" ([doi](https://doi.org/10.1145/1008992.1009000), abstract via [OpenAlex](https://api.openalex.org/works/doi:10.1145/1008992.1009000)). `trec_eval` describes it as "Fraction of the top R nonrelevant docs that are retrieved after each relevant doc… bpref is the fraction of the preferences that the ranking preserves" ([`m_bpref.c`](https://github.com/usnistgov/trec_eval/blob/master/m_bpref.c)). Unjudged documents are ignored.
- **Condensed lists.** Sakai (2007) showed that applying AP, Q-measure or nDCG "to condensed lists, obtained by filtering out all unjudged documents from the original ranked lists, is actually a better solution to the incompleteness problem than bpref" ([doi](https://doi.org/10.1145/1277741.1277756), abstract via [OpenAlex](https://api.openalex.org/works/doi:10.1145/1277741.1277756)). `trec_eval -J` does exactly this: "All unjudged documents are removed from the retrieved set before any calculations" ([`trec_eval.c`](https://github.com/usnistgov/trec_eval/blob/master/trec_eval.c)).
- **Why condensed fits better here.** Our "either" menu items are not unknowns from a shallow pool. They are a deliberate "don't care" over a fully judged set of 95. So remove them from both the shown and the hidden side, and from the ranked list before any cutoff. For set measures this simply means the either items never enter the table in §1. For the rank-only cutoff (§3) it matters more: a must-show menu item at rank 3 behind two "either" menu items counts as rank 1 in the condensed list, so it is not a miss.

## 3. Ranked measures for the Jev parser

After the Jev parser, menu items are "sorted by [relatedness] first. It hides nothing" (GLOSSARY, Relatedness). A wanted tag can therefore only move a menu item up the list. The draft scores the cases where hiding depends on a wanted tag by a cutoff.

- **The draft rule is R-precision.** The IR book: "R-precision… requires having a set of known relevant documents Rel, from which we calculate the precision of the top |Rel| documents returned… R-precision turns out to be identical to the break-even point" (precision equals recall there) ([IR book §8.4](https://web.archive.org/web/2024/https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html)). `trec_eval`'s note: "a good single point measure for an entire retrieval ranking that averages well since each topic is being averaged at an equivalent point in its result ranking. Note that this is the point that Precision = Recall" ([`m_Rprec.c`](https://github.com/usnistgov/trec_eval/blob/master/m_Rprec.c)).
  - So, on the condensed list: errors = R − hits in the top R.
  - At rank R every miss pushes exactly one must-hide menu item inside the cutoff, so counting both halves would just give 2 × misses. Counting misses only, as the draft does, is fine.
- **Which cases it applies to.**
  - Case 1 (อยากกินกุ้ง): no food type is named, so ไม่ระบุ is chosen and every menu item is shown. R = 2.
  - Case 5 (ข้าวผัดกุ้ง): only the ข้าวผัด menu items are shown; the rest are hidden by food type. R = 1, which is the "ranked first" check.
  - Case 4 (ของหวานเย็นๆ) is probably a third such case. The food type ของหวาน is wanted, but "เย็น" is a wanted tag. On the Jev parser that tag only ranks, so desserts that are not cold stay shown in both variants. Plain set errors would charge those menu items to both variants and hide any ranking gain. Use R = 5 there too, unless the Jev parser's wanted question ends up excluding non-cold desserts. **Confirm when the baseline is measured.**
  - On the Regex parser, case 5 also needs a check that ข้าวผัดกุ้ง ranks first: count 1 error if it is not first in the condensed shown list.
- **AP, nDCG, bpref as secondary measures.** R-precision ignores everything below rank R. To also see where the misses landed, condensed-list AP is the standard next step (Sakai 2007). nDCG "is designed for situations of non-binary notions of relevance" ([IR book §8.4](https://web.archive.org/web/2024/https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html)). Järvelin & Kekäläinen built cumulated gain to "credit IR methods for their ability to retrieve highly relevant documents", on "graded relevance judgments on a four-point scale" ([doi](https://doi.org/10.1145/582415.582418), abstract via [OpenAlex](https://api.openalex.org/works/doi:10.1145/582415.582418)). With must show / must hide only, nDCG is just a discounted binary measure and tells you nothing that R-precision and AP do not. Skip it, along with bpref and precision at a fixed k.

## 4. Comparing two variants over 8 queries

- **Per query first.** The unit of comparison is the per-query delta, tags − baseline, in errors. Across queries, count improve / same / worse per parser. Do not take a mean error across queries: as §1 shows, the cases differ by more than ten times in how many menu items they judge. `trec_eval` warns the same about precision at a cutoff, which "has very different expected characteristics if there 300 total relevant docs for a topic as opposed to 10" ([`m_P.c`](https://github.com/usnistgov/trec_eval/blob/master/m_P.c)). If one cross-query number is wanted as a side note, use the mean error *rate* (errors / judged menu items), so that each case weighs the same.
- **Significance at n = 8.**
  - Voorhees & Buckley (2002) measured how often a different topic set of the same size reverses a conclusion. The rates were "larger than anticipated… especially if few topics are used", even at 25 topics ([doi](https://doi.org/10.1145/564376.564432), abstract via [OpenAlex](https://api.openalex.org/works/doi:10.1145/564376.564432)).
  - Sakai's topic set size design picks n from power or confidence-interval width and the measure's variance, and lands on test collections of 50–100 topics ([doi](https://doi.org/10.1007/s10791-015-9273-z), [open PDF](https://link.springer.com/content/pdf/10.1007/s10791-015-9273-z.pdf)).
  - Smucker, Allan & Carterette (2007) found "little practical difference between the randomization, bootstrap, and t tests". They found that "the Wilcoxon and sign test have a poor ability to detect significance and have the potential to lead to false detections… their use should be discontinued" ([doi](https://doi.org/10.1145/1321440.1321528), [ACM-hosted PDF](https://dl.acm.org/action/downloadSupplement?doi=10.1145%2F1321440.1321528&file=p623-smucker.pdf)).
  - More basically, these 8 cases were picked to probe known misses, not sampled from real queries. A p-value would claim something about a population of queries we do not have.
  - The honest reading is a test-suite reading: which of these 8 known behaviours changed, and in which direction.
- **What the count means anyway.** A one-sided sign test computed on the bar, ties dropped, for scale only:

| Improved | Worse | Sign test p (one-sided) |
|---|---|---|
| 5 | 0 | 0.031 |
| 6 | 0 | 0.016 |
| 5 | 1 | 0.109 |
| 7 | 1 | 0.035 |
| 5 | 3 | 0.363 |
| 6 | 2 | 0.145 |

  The draft bar admits "5 improve, 3 slightly worse", which is the 0.36 row: no better than a coin. "5 improve, none worse" is the 0.03 row. This is the main reason to tighten "worse" in §6.

- **The Jev parser's 5 runs.**
  - Run-to-run variation is real but small. TypeSafe's consistency tests found that a borderline decision changes about 4% of the time ([jev-sampling-parameters.md §1.4](../jev/jev-sampling-parameters.md)).
  - Here the borderline items are concentrated. In the probe, หมูกรอบ names scored .54–.63 for "ของทอด", right at the A19 cut (`intent-search/PIPELINE.md`, Known issues). So case 2 on the Jev parser will be the noisiest.
  - Per query and variant, report the mean of the 5 error counts (the score, as drafted) together with min and max. With n = 5, min–max is more honest than a standard deviation.
  - The delta is mean(tags) − mean(baseline). Its range runs from min(tags) − max(baseline) to max(tags) − min(baseline).
  - "Clear" means the two sets of 5 do not overlap. If the variants did not differ, that would happen with probability 1/C(10,5) = 1/252 in one direction, the exact Mann–Whitney U = 0 case ([Mann & Whitney 1947](https://doi.org/10.1214/aoms/1177730491)). Tied integer counts make this conservative.
  - Record the Jev version each run answered as, already in the draft. An alias change between baseline and tags runs would confound the comparison ([jev-sampling-parameters.md §1.3](../jev/jev-sampling-parameters.md)). Run the baseline and tags back to back on the same day.

## 5. Charts

Both charts read from one long table, one row per (parser, case, variant, run):

```
parser, case, variant, run, misses, false_shows, errors, judged, jev_version
regex,  1,    baseline, 1,   0,      89,          89,     91,     -
jev,    1,    tags,     3,   1,      0,           1,      91,     jev-1.14.0
```

For the Regex parser `run` is always 1. For the Jev parser's R-cutoff cases, `errors` = misses in the top R and `false_shows` = 0. `judged` = |must show| + |must hide|. The sample values above are placeholders.

1. **Paired dot chart (dumbbell), errors per case.** One panel per parser; y = the 8 cases, x = errors; a baseline dot and a tags dot joined by a line, coloured by direction. On the Jev panel, draw the 5 runs as faint dots and the mean as a solid dot. This is the slope chart turned sideways: it shows the size, the direction and the noise of every case at once. Data: the long table above.
2. **Per-case delta bars.** y = case, x = tags − baseline (mean for the Jev parser), with a zero line. Bars are coloured improve / same / worse by the rule in §6. On the Jev parser, add a whisker from min to max of the delta and a mark for "clear". The improve/same/worse counts in the title are the bar verdict. Data: `parser, case, delta, delta_lo, delta_hi, verdict, clear`, computed from the long table.
3. **Optional: recall vs precision arrows.** One point per (parser, case, variant): x = hits / |must show|, y = hits / (hits + false shows). Draw an arrow from baseline to tags. This is the per-query precision–recall point the ticket asked about. Draw it only if chart 1 shows cases where the total held steady but misses and false shows moved in opposite directions. Data: the same long table, summed per variant.

Skip per-run ROC curves, 11-point interpolated precision–recall curves and cross-query mean bars. They need more queries or graded labels than we have, or they average across cases of very different sizes.

## 6. Recommendation

- **Score per query, both parsers:** the error count = misses + false shows, a linear set utility with weights (0, −1, −1, 0). Compute it on the condensed result, with every "either" menu item removed first. Log misses and false shows separately.
- **Jev parser on a wanted-tag case** (1, 5, and probably 4): errors = must-show menu items outside the top R of the condensed shown list, with R = |must show|. That is R × (1 − R-precision).
- **Regex parser, case 5:** add 1 error if ข้าวผัดกุ้ง is not first in the condensed shown list.
- **Reading one case on the Regex parser:** it is deterministic, so the delta is an integer. Below 0 is improve, 0 is same, above 0 is worse.
- **Reading one case on the Jev parser:** run 5 times on each variant, back to back on the same Jev version. A mean delta ≤ −1 is improve, ≥ +1 is worse, anything between is same (noise). Mark a case "clear" when the 5 and 5 run values do not overlap. Report the mean with min–max.
- **Restated bar:** "Yes" on a parser when at least 5 of the 8 cases improve, none gets worse (Regex: any extra error; Jev: mean +1 error or more), and no existing planted case breaks. A "yes" on one parser is enough, and the write-up names which one.
  - Compared with the draft, this moves the 1-error allowance from a blanket rule to the Jev parser's noise band only.
  - The draft allowed 5 improved with 3 slightly worse, which a sign test cannot tell from chance (p = 0.36). The restated bar requires the p = 0.03 pattern.
- **Reporting:** chart 1 and chart 2 per parser, plus a table of per-case mean (min–max) errors for baseline and tags. No p-values, no cross-case mean error. If a single summary number is wanted, use the improve/same/worse count.

## Gaps / not resolved

- **Case 4 on the Jev parser.** Whether it needs the R-cutoff depends on whether non-cold desserts stay shown. Check it when the baseline is measured.
- **Judged counts per case** (|must show|, |must hide|) were not computed from the seed. "Rest" and "every fried_chicken menu item" need expanding against the 95 seed menu items.
- **The IR book** host (`nlp.stanford.edu`) refused connections, so it was read through the Internet Archive copy linked above.
- **ACM papers.** ACM DL returned 403 for the full texts. The claims from Buckley & Voorhees 2004, Sakai 2007, Järvelin & Kekäläinen 2002, Voorhees & Buckley 2002 and Smucker et al. 2007 rest on their abstracts, read through OpenAlex, and on `trec_eval`'s source, which Buckley maintains and which cites them. Their exact formulas and tables were not re-checked.
- **TREC Filtering track reports.** The TREC-9 report ([PDF](https://trec.nist.gov/pubs/trec9/papers/filtering_new.pdf)) is a scanned image with no text layer, so the track's own utility formula and its normalisation across topics were not quoted. `trec_eval`'s `utility` stands in for it.
- **The sign-test and Mann–Whitney figures** are exact binomial and combinatorial counts computed here, not taken from a paper.

## Sources

**IR evaluation literature (primary)**
- Buckley & Voorhees, "Retrieval evaluation with incomplete information", SIGIR 2004: [doi:10.1145/1008992.1009000](https://doi.org/10.1145/1008992.1009000)
- Sakai, "Alternatives to bpref", SIGIR 2007: [doi:10.1145/1277741.1277756](https://doi.org/10.1145/1277741.1277756)
- Järvelin & Kekäläinen, "Cumulated gain-based evaluation of IR techniques", ACM TOIS 20(4), 2002: [doi:10.1145/582415.582418](https://doi.org/10.1145/582415.582418)
- Voorhees & Buckley, "The effect of topic set size on retrieval experiment error", SIGIR 2002: [doi:10.1145/564376.564432](https://doi.org/10.1145/564376.564432)
- Smucker, Allan & Carterette, "A comparison of statistical significance tests for information retrieval evaluation", CIKM 2007: [doi:10.1145/1321440.1321528](https://doi.org/10.1145/1321440.1321528) · [PDF](https://dl.acm.org/action/downloadSupplement?doi=10.1145%2F1321440.1321528&file=p623-smucker.pdf)
- Sakai, "Topic set size design", Information Retrieval Journal 19, 2016: [doi:10.1007/s10791-015-9273-z](https://doi.org/10.1007/s10791-015-9273-z) · [PDF](https://link.springer.com/content/pdf/10.1007/s10791-015-9273-z.pdf)
- Mann & Whitney, "On a test of whether one of two random variables is stochastically larger than the other", Ann. Math. Statist. 1947: [doi:10.1214/aoms/1177730491](https://doi.org/10.1214/aoms/1177730491)
- Abstracts read through OpenAlex (`https://api.openalex.org/works/doi:<doi>`).

**Textbook**
- Manning, Raghavan & Schütze, *Introduction to Information Retrieval*, ch. 8: [§8.3 unranked sets](https://web.archive.org/web/2024/https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-unranked-retrieval-sets-1.html) · [§8.4 ranked results](https://web.archive.org/web/2024/https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html) (Internet Archive copies)

**TREC tooling (NIST, source read at `master` on 2026-12-04)**
- [`usnistgov/trec_eval`](https://github.com/usnistgov/trec_eval): [`m_utility.c`](https://github.com/usnistgov/trec_eval/blob/master/m_utility.c) · [`m_Rprec.c`](https://github.com/usnistgov/trec_eval/blob/master/m_Rprec.c) · [`m_bpref.c`](https://github.com/usnistgov/trec_eval/blob/master/m_bpref.c) · [`m_set_F.c`](https://github.com/usnistgov/trec_eval/blob/master/m_set_F.c) · [`m_P.c`](https://github.com/usnistgov/trec_eval/blob/master/m_P.c) · [`trec_eval.c`](https://github.com/usnistgov/trec_eval/blob/master/trec_eval.c) (`-J`)

**This repo**
- `docs/issues/menu-item-tags/issues/04-better-search-criteria.md` (planted cases, draft score and bar), `intent-search/GLOSSARY.md`, `intent-search/PIPELINE.md` (§1, §5, Known issues), [jev-sampling-parameters.md](../jev/jev-sampling-parameters.md) (Jev run-to-run variation).
