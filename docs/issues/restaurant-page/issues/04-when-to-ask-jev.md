# 04: When does the restaurant page ask Jev?

Type: grilling
Status: resolved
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
- What happens when the person empties the basket, since Jev then has nothing to compare against.
- What each choice costs in Jev calls and input tokens per restaurant visit.

## Answer

**When Jev is called.** With the Jev parser, when the restaurant page opens and after every add or remove, also when the basket is at or above the minimum spend. No debounce and no cache. The Regex parser never calls Jev.

**No call.** The basket is empty, or every menu item of the restaurant is already in it.

**At or above the minimum spend.** "ถึงยอดขั้นต่ำแล้ว" and no top-ups. Each menu item keeps its goes-with probability in the menu list. There is no separate list of goes-with menu items.

**Empty basket.** One line asking the person to pick a menu item. No probabilities and no top-ups, with either parser.

**While waiting.** The old probabilities and top-ups are cleared at once and a loading line shows under แนะนำ. The basket total and the amount short update at once, and add and remove stay usable.

**Slow replies.** A reply for an older basket, parser or restaurant is dropped, as the search page drops a reply that is no longer the latest.

**Failure or timeout (10 s).** The Jev error message shows under แนะนำ, with no probabilities, no automatic retry and no fallback to the cheapest sets. The next basket change asks Jev again.

**Cost per restaurant visit.** One call, plus one per basket change. Each is 1190 to 1837 input tokens, at most about $0.00008, and about 270 to 330 ms ([measured](02-goes-with-question.md)).

### Why

- **Every change.** The `state` holds the basket, so a reply for an older basket is stale.
- **Call at or above the minimum spend.** 36 of 95 seed menu items cost 80 บาท or more, so many pages open there. The menu list still shows what goes with the basket, without a second kind of suggestion.
- **No fallback.** The cheapest sets would make a Jev failure look like Jev's choice. The parser toggle already shows them.
