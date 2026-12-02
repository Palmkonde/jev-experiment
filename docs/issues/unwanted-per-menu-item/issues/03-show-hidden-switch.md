# 03: "แสดงที่ซ่อน" switch for hidden menu items and dropped top-up candidates

Status: resolved

Spec: [Unwanted per menu item](../spec.md), "Hidden menu items in the search result", "Dropped top-up candidates" and "The แสดงที่ซ่อน switch" in "Implementation Decisions", and "Testing Decisions". Terms follow `intent-search/GLOSSARY.md`.

**What to build:** the person running the proof of concept turns on one "แสดงที่ซ่อน" switch, next to the parser switch, and sees why menu items disappear. The search results list every hidden menu item below the shown ones, greyed, with the same values a shown card has. The restaurant page lists the menu items that could not be in any top-up, with their goes-with and unwanted probabilities after the Jev parser and their food types after the Regex parser. No reason labels: the values say why. Works with both parsers; off by default; renders only, it never changes what is asked of Jev.

**Blocked by:** 01, 02.

- [x] The search result returns a hidden list beside the shown menu items: same fields as a shown menu item; after the Jev parser, relatedness and unwanted probability only when they were asked
- [x] Every menu item is in exactly one of the shown and hidden lists, after both parsers
- [x] The top-up result returns the list of menu items not in the basket that could not be in any top-up, with their unwanted probability after the Jev parser when asked
- [x] One switch, off by default, shared by the search results and the restaurant page; with it off, both pages look as before
- [x] With it on, hidden menu items show below the shown ones, greyed, as cards like the shown ones; dropped top-up candidates show under the top-ups
- [x] Turning the switch on or off sends no request
- [x] Tests at the search and top-up seams cover the hidden and dropped lists after both parsers; no UI test

## Comments

Done. `search` returns `hiddenMenuItems` (every menu item not in `menuItems`, same fields and sort; after the Jev parser one hidden before the relatedness call carries no relatedness or unwanted probability). `topUps` returns `dropped`: the menu items not in the basket with an unwanted food type (Regex parser) or an unwanted probability over A19 (Jev parser), in menu order, as `{ id, name, price, foodTypes }` plus `probability` (goes-with) and `unwantedProbability` when asked. The switch is a checkbox next to the parser switch, held in the page's state and passed to both pages; it only renders. The page builds, but was not checked in a browser.
