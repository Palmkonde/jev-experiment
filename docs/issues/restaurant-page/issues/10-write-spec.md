# 10: Write `spec.md`

Type: task
Status: resolved
Blocked by: 09

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Write `docs/issues/restaurant-page/spec.md`, the map's destination: the restaurant page, the basket, the minimum spend and Jev's top-ups in `intent-search`, ready to cut into implementation tickets. Take it from the map's Notes and every resolved ticket's answer. Describe behaviour, not framework mechanics. If writing it exposes an open decision, ask rather than fill it in.

## Answer

Spec: [spec.md](../spec.md), `Status: ready-for-agent`.

Two points no ticket settled, decided while writing:

- **Reopening the same restaurant.** The basket is kept, and the clicked card's menu item is added if it is not there. `intent-search/GLOSSARY.md` (Basket) says so.
- **Browser back button.** Not required: only the page's back button. Browser history is out of scope.

The order of the lines under แนะนำ, and the ไม่แนะนำ line staying under them, come from the layout prototype.
