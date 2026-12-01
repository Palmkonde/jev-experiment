# 04: When does the restaurant page ask Jev?

Type: grilling
Status: open
Blocked by: 02

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

When does the restaurant page call Jev? The options:

- Once when the page opens, with code picking new top-ups as the basket changes.
- Again on every add and remove.

The answer depends on whether the `state` chosen in [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md) holds the basket.

Also settle:

- How a slow reply for an older basket is dropped. The search page drops a reply that is no longer the latest with a counter in `intent-search/src/main.jsx`.
- What the page shows while it waits, and when Jev fails or times out (10 s today).
- What a basket at or above the minimum spend shows. Either "ถึงยอดขั้นต่ำแล้ว" alone with no Jev call, or that line plus goes-with menu items still shown as a recommendation. The user leaned towards possibly showing them.
- What each choice costs in Jev calls and input tokens per restaurant visit.
