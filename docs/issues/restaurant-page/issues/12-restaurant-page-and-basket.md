# 12: Open a restaurant page and build a basket

Status: resolved

Spec: [Restaurant page](../spec.md), user stories 1 to 11 and 13. Terms follow `intent-search/GLOSSARY.md`.

**What to build:** a person opens a restaurant page from a search result card, adds and removes menu items, sees the basket total against the minimum spend, and goes back to the same results. No top-ups and no แนะนำ section yet.

**Blocked by:** None (can start immediately).

- [x] A menu item card opens its restaurant page with that menu item in the basket.
- [x] A recommended restaurant card opens it with the first menu item card of that restaurant in the results.
- [x] The page title and parser toggle stay. The search bar and filters give way to a back button, then the restaurant's name, categories, distance and delivery time, taken from the card that opened it.
- [x] The back button returns to the same results without searching again. The browser's back button is not required.
- [x] The menu request returns the restaurant's menu items (id, name, price) in seed order, which is not id order. It never calls Jev, and it rejects an unknown restaurant.
- [x] A failed menu request shows its error in place of the menu list, with no retry button. The basket and back button keep working.
- [x] Each menu item shows name, price and one button, เพิ่ม or เอาออก. Each is in the basket at most once.
- [x] The basket shows its menu items, each with เอาออก, then "60 / 80 บาท · ขาดอีก 20 บาท" and a progress bar. At or above the minimum spend, ถึงยอดขั้นต่ำแล้ว replaces the amount short.
- [x] The menu list is on the left and the basket in a side column that stays in view. On a narrow screen the column goes below the menu list. Check a narrow screen: the prototype did not.
- [x] Opening another restaurant drops the basket silently. Reopening the same one keeps it and adds the clicked card's menu item if it is not there. A new search alone does not drop it.
- [x] The minimum spend (80 บาท) is one named value, listed as A16 in `PIPELINE.md`.
- [x] The menu request has tests.

The layout prototype is on the local branch `prototype/restaurant-page-look`, `?variant=A`. It is a reference for the look only: it drops the basket on every open.

## Answer

Done in e179b1f. The page was checked in headless Chrome only, not on a phone, Safari or Firefox. Review fixes are in 834fb71. `bun run test` with the key gave 112 passed on 0c5ba9e, in one run.
