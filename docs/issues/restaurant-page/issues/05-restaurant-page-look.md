# 05: What does the restaurant page look like?

Type: prototype
Status: open
Blocked by: None

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What should the restaurant page look like and do? Build a throwaway UI to react to, with mock probabilities and no Jev call. It must cover:

- Opening from a menu item card and from a recommended restaurant card, and going back to the same results.
- The header: the restaurant's name, categories, distance and delivery time.
- The menu list: add and remove for each menu item, and its goes-with probability.
- The basket: its total against the minimum spend (80 บาท), and the amount still short.
- The top-ups under แนะนำ: each with its menu items, its total, how far it goes past the minimum spend, and one add button.
- The line naming the unwanted food types carried over from the query, such as "ไม่แนะนำ: ส้มตำ (จากคำค้นหา)".
- The "ถึงยอดขั้นต่ำแล้ว" state.
- How the Regex baseline looks beside Jev's top-ups when the parser toggle changes.
- Where the Jev call sits in the Raw request / response panel.

The answer is the layout the user picks, with the prototype linked as an asset.
