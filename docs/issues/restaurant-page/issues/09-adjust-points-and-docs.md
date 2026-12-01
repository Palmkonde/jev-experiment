# 09: Which new adjust points and docs does the spec list?

Type: grilling
Status: resolved
Blocked by: None

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What does the spec require beyond behaviour? Settle:

- Which values become adjust points, numbered after the last one in `intent-search/PIPELINE.md`, from A16. Candidates: the minimum spend (80), the number of top-ups shown (3), and the goes-with question's wording from [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md).
- Whether `intent-search/PIPELINE.md` gets a chart for the top-up flow, and what it covers.
- Whether the goes-with question or the ranking needs an ADR: only if hard to reverse, surprising without context, and a real trade-off.

## Answer

**Adjust points.** Exactly three new ones, each a single named value in the code.

| # | What it controls | Starting value |
|---|---|---|
| A16 | Minimum spend, the same for every restaurant | 80 บาท |
| A17 | Thai wording of the goes-with question and its criteria | as in [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md) |
| A18 | Top-ups shown | 3 |

The score formula and the `state` shape (basket menu item names only) are design, not adjust points. The model stays under A8.

**Chart.** `intent-search/PIPELINE.md` gets a new chart 6, "Top-ups on the restaurant page": when Jev is called, the goes-with call, which menu items are left out, minimal sets reaching A16, the Jev score and the Regex order, and the A18 limit. Loading, error and stale-reply behaviour stay in the spec only. "Where each step runs" gains the menu request and the top-up request. It and "Data" become charts 7 and 8.

**ADR.** None. The wording is one string, the ranking is one function and `jev-latest` is one value, so each is easy to reverse.

**Reasons kept in `PIPELINE.md`**, since the ticket files are deleted when the feature is finished. Short entries:

- Beside chart 6: why overspend is in the score, and why there is no probability cut ([How is a top-up ranked from Jev's probabilities against overspend?](03-top-up-ranking.md)).
- Known issues: the failed goes-with wordings, the weak ไก่ทอดกับข้าวสวย score, and clashing menu items in one set.
- Data rules: the planted top-up cases and their tests ([Which planted cases and tests prove the top-ups?](07-planted-top-up-cases.md)).
- A8: `jev-latest` moves on its own, so only the live tests catch a regression.

The `PIPELINE.md` changes listed in [Does intent search still hold on `jev-latest`?](06-search-on-jev-latest.md) also apply.

**Glossary.** Updated in `intent-search/GLOSSARY.md`: added Goes-with question and Goes-with probability; Parser now also covers the top-up order; Adjust point now also covers the restaurant page.
