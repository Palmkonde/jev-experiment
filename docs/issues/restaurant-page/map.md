# Map: Restaurant page and Jev top-ups

Label: wayfinder:map

## Destination

`docs/issues/restaurant-page/spec.md`: a spec of the restaurant page, the basket, the minimum spend and Jev's top-ups in `intent-search`, with no decision left open, ready to cut into implementation tickets.

## Notes

**Domain.** The intent search proof of concept. Terms follow `intent-search/GLOSSARY.md`: Restaurant page, Basket, Minimum spend and Top-up were added while charting. The page labels top-ups แนะนำ, but in code and docs they are never "recommended": that word belongs to Recommended restaurant.

**Read before any ticket.** `intent-search/GLOSSARY.md`, `intent-search/PIPELINE.md` (the relatedness call in chart 5 is the closest existing Jev call), `intent-search/docs/adr/`, and `research/jev/jev-multi-answer.md` (Jev's question types and the one-noul-per-thing pattern).

**Skills.** Grilling tickets: call the Skill tool for `grilling` and `domain-modeling`. Prototype tickets: `prototype`. Research tickets: `research`, with findings saved under `research/` like the existing notes.

**Settled while charting.**

- It lives in `intent-search`: the same page, the same `/api`, the same `intent.db` seed, the same glossary.
- A menu item card opens its restaurant page with that menu item in the basket. A recommended restaurant card opens the page with that restaurant's best menu item for the query in the basket.
- The basket holds one restaurant's menu items. The person can add and remove menu items, each at most once. Opening another restaurant drops the basket silently, with no confirmation. Going back shows the same results, without searching again. A parser switch on the restaurant page does search again ([What does the restaurant page look like?](issues/05-restaurant-page-look.md)).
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
- [How is a top-up ranked from Jev's probabilities against overspend?](issues/03-top-up-ranking.md): minimal sets of any size, scored mean probability × minimum spend ÷ total after; up to 3, no probability cut. Regex orders the same sets by total. Clashes inside a set are accepted.
- [When does the restaurant page ask Jev?](issues/04-when-to-ask-jev.md): on open and after every add or remove, also at or above the minimum spend (probabilities only); never with Regex or an empty basket. Stale replies are dropped; a Jev failure shows its error, with no retry or fallback.
- [What does the restaurant page look like?](issues/05-restaurant-page-look.md): menu list in seed order on the left, basket above แนะนำ in a side column; Raw panel holds the goes-with call only; a parser switch there searches again.
- [Does intent search still hold on `jev-latest`?](issues/06-search-on-jev-latest.md): yes, move as is, with no re-tuning; the only live test failures are the expected model name. One noul on a known-miss query now reaches the 0.5 cut now and then.
- [Which planted cases and tests prove the top-ups?](issues/07-planted-top-up-cases.md): four current-seed baskets, no new menu items; live cases assert which top-ups come first, never probabilities; ranking rules are tested by calling the picker directly, the Jev side with stubbed `fetch`.
- [What does the restaurant page send to `/api`, and what comes back?](issues/08-api-contract.md): a menu request that never calls Jev, and a top-up request per basket change; the server decides the Jev call and picks the top-ups; the page sends the search's unwanted food types, not the query.
- [Which new adjust points and docs does the spec list?](issues/09-adjust-points-and-docs.md): A16 minimum spend, A17 goes-with wording, A18 top-ups shown; a new top-up chart in `PIPELINE.md`, with the reasons and weak spots kept there; no ADR.
- [Write `spec.md`](issues/10-write-spec.md): [`spec.md`](spec.md) is written; reopening the same restaurant keeps the basket and adds the clicked menu item; the browser back button is not required.

## Not yet specified

Nothing. The map is done: the destination is reached.

## Out of scope

- Checkout, payment and placing a real order; delivery fees; a real minimum spend per restaurant; saving the basket across reloads; quantities above 1. Ruled out while charting: this effort is about Jev's top-ups, not food delivery as a whole.
- Moving `intent-search` to Next.js, TypeScript and oxlint. Ruled out while charting as a separate effort. The spec stays framework-neutral so it survives that move.
