# Map: Restaurant page and Jev top-ups

Label: wayfinder:map

## Destination

`docs/issues/restaurant-page/spec.md`: a spec of the restaurant page, the basket, the minimum spend and Jev's top-ups in `intent-search`, with no decision left open, ready to cut into implementation tickets.

## Notes

**Domain.** The intent search proof of concept. Terms follow `intent-search/GLOSSARY.md`: Restaurant page, Basket, Minimum spend and Top-up were added while charting. The page labels top-ups แนะนำ, but in code and docs they are never "recommended": that word belongs to Recommended restaurant.

**Read before any ticket.** `intent-search/GLOSSARY.md`, `intent-search/PIPELINE.md` (the relatedness call in chart 5 is the closest existing Jev call), `intent-search/docs/adr/`, and `research/jev-multi-answer.md` (Jev's question types and the one-noul-per-thing pattern).

**Skills.** Grilling tickets: call the Skill tool for `grilling` and `domain-modeling`. Prototype tickets: `prototype`. Research tickets: `research`, with findings saved under `research/` like the existing notes.

**Settled while charting.**

- It lives in `intent-search`: the same page, the same `/api`, the same `intent.db` seed, the same glossary.
- A menu item card opens its restaurant page with that menu item in the basket. A recommended restaurant card opens the page with that restaurant's best menu item for the query in the basket.
- The basket holds one restaurant's menu items. The person can add and remove menu items, each at most once. Opening another restaurant drops the basket silently, with no confirmation. Going back shows the same results, without searching again.
- The minimum spend is a mock 80 บาท for every restaurant.
- Jev favours menu items that go with what is already in the basket. Example: ไก่ทอด in the basket, so ส้มตำ or a drink. Jev does not favour menu items related to the query, or the cheapest ones.
- A top-up is a set of menu items that brings the basket to the minimum spend, added with one button. The page shows up to 3 top-ups, best first.
- Top-ups never hold an unwanted food type of the query. The page's filters (ราคาไม่เกิน, ส่งภายใน) do not apply to top-ups.
- The parser toggle carries over. With Regex selected, the page shows a baseline without Jev: the cheapest sets. With Jev selected, it shows Jev's top-ups.
- Debug view in the page: every menu item's "goes with the basket" probability beside it in the menu list. The top-ups under แนะนำ, each with its total and how far it goes past the minimum spend. One line naming the unwanted food types carried over from the query. The Jev call in the Raw request / response panel.
- A basket at or above the minimum spend shows "ถึงยอดขั้นต่ำแล้ว" and no top-ups. This happens often: 36 of the 95 seed menu items cost 80 บาท or more. Whether the page still shows goes-with menu items there is left to [When does the restaurant page ask Jev?](issues/04-when-to-ask-jev.md).
- The spec describes behaviour, not framework mechanics. Example: "the page opens from a card, and back shows the same results", not "a route" or "a view switch". So it holds on today's Vite + React app and after a later move to Next.js.

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [How do TypeSafe's docs and cookbooks ask Jev whether items go together?](issues/01-jev-goes-with-sources.md): no pairing pattern is documented; the closest shape is one `noul` per candidate in one request, basket in an object `state`, query left out (inference). Cost and limits are no constraint.
- [What does Jev ask to judge whether a menu item goes with the basket?](issues/02-goes-with-question.md): one `noul` per menu item not in the basket, one request, `state` holds basket names only, keys are menu item ids. Every Jev call in the app moves to `jev-latest`. Probabilities rank; no 0.5 cut separates good from bad.

## Not yet specified

- **API contract for the restaurant page.** What the page sends (the restaurant, the basket, the query or its answers, the parser) and what it gets back. Open: does the page parse the query again, or do the search result's answers travel with it? Clears after [When does the restaurant page ask Jev?](issues/04-when-to-ask-jev.md).
- **Planted cases and tests for top-ups.** Seed baskets with known expected top-ups. Live Jev cases skipped without `TYPESAFE_API_KEY`. Canned-response cases, as the search tests have. Clears after the goes-with question and the ranking are settled.
- **New adjust points, numbered from A16.** Candidates: the minimum spend (80), the number of top-ups shown (3), the largest set size, the goes-with question's wording, and any probability cut.
- **Docs.** A PIPELINE.md chart for the top-up flow. An ADR only if the goes-with question or the ranking turns out hard to reverse and surprising.
- **Writing `spec.md`**, once nothing above is left open.

## Out of scope

- Checkout, payment and placing a real order; delivery fees; a real minimum spend per restaurant; saving the basket across reloads; quantities above 1. Ruled out while charting: this effort is about Jev's top-ups, not food delivery as a whole.
- Moving `intent-search` to Next.js, TypeScript and oxlint. Ruled out while charting as a separate effort. The spec stays framework-neutral so it survives that move.
