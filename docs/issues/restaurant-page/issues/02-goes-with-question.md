# 02: What does Jev ask to judge whether a menu item goes with the basket?

Type: prototype
Status: open
Blocked by: 01

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which Jev question gives each menu item of the restaurant that is not in the basket a probability that it goes with the basket? Settle all four of these:

- The question type. A `noul` per menu item is the expected shape, like the relatedness question (A12).
- The Thai wording and criteria.
- The `state` shape: the basket by names only, or with food types. Decide whether the query goes in too.
- How the question keys map back to menu items.

Settle it with live runs on a few seed baskets, several runs each to see the spread. Example baskets:

- ไก่ทอดหาดใหญ่ (เล็ก) at `near-fried-chicken`. Expect ส้มตำไทย high.
- A dessert at `bua-loy`, where every menu item is a dessert.
- A ชาบู set at `shabu-ari`.
- A basket of two menu items.

Record these in the answer: the chosen wording, the state shape, the measured probabilities, and the input tokens per request. Also record any wording that failed, as PIPELINE.md does for A2.

Build on the findings of [How do TypeSafe's docs and cookbooks ask Jev whether items go together?](01-jev-goes-with-sources.md).
