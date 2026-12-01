# 03: How is a top-up ranked from Jev's probabilities against overspend?

Type: grilling
Status: resolved
Blocked by: 02

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Each candidate menu item has a goes-with probability from [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md), and the basket is some amount short of the minimum spend. Which sets count as top-ups, and in what order do they appear? Settle all of these:

- How the per-menu-item probabilities combine into one score per set: mean, minimum, product, or something else.
- How much overspend counts against a set.
- The largest set size.
- Whether only minimal sets count. A minimal set is one where removing any menu item drops the total below the minimum spend.
- Tie-breaks.
- What happens when no set reaches the minimum spend once unwanted food types are hidden.
- The Regex baseline: the cheapest sets, and how its ties break.

Already settled: the page shows up to 3 top-ups, and top-ups never hold an unwanted food type of the query.

Test the rules on these seed cases:

- `bua-loy`: its dearest menu item costs 45, so every top-up needs 2 or more menu items.
- `shabu-ari`: prices run from 39 to 599, so one menu item can overspend by hundreds.
- `near-fried-chicken`: a typical case.

## Answer

**Which sets are top-ups.** Only minimal sets: removing any menu item drops the basket total below the minimum spend. Menu items already in the basket, or of an unwanted food type, are never used. The set size has no cap.

**Jev ranking.** `score = mean goes-with probability × minimum spend ÷ basket total after the top-up`. Ties go to the lower total, then fewer menu items, then menu order. The page shows up to 3, with no probability cut.

**Regex baseline.** The same sets, ordered by lower total, then fewer menu items, then menu order.

**No set reaches the minimum spend.** The page shows no top-ups and one line saying none can reach the minimum spend.

### Why

- **Mean.** The minimum makes many sets tie. The product punishes larger sets twice, since the score already counts their extra cost.
- **Overspend in the score.** As a tie-break only, a 599 บาท menu item could be shown to close a 41 บาท gap. A hard limit adds a value to tune and can leave no top-ups.
- **No size cap.** Prices keep minimal sets small.
- **No probability cut.** A cut leaves some baskets with no top-up although one reaches the minimum spend, and [no cut separates good from bad](02-goes-with-question.md).

### Known limit

Jev judges each menu item against the basket, never against the others in its set, so one set can hold clashing menu items. Accepted.

### Measured

One live run on `jev-latest`, 2026-12-01: every seed basket of one menu item under 80 บาท, 59 baskets, 163 top-ups shown.

- Set sizes: 157 held one menu item, 6 held two, none held more.
- 4 top-ups paired menu items of the same food type, all ranked second. Three are dessert pairs at `bua-loy`. One is ข้าวมันไก่ทอด + ข้าวมันไก่ต้ม (.81, .82).
- 22 had a mean probability under .3, 2 of them ranked first.

Not measured: baskets of two or more menu items, and the spread across runs.
