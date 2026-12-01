# 03: How is a top-up ranked from Jev's probabilities against overspend?

Type: grilling
Status: open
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
