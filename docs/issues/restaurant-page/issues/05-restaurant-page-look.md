# 05: What does the restaurant page look like?

Type: prototype
Status: resolved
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
- The line shown when no top-up can reach the minimum spend.
- The states from [When does the restaurant page ask Jev?](04-when-to-ask-jev.md): the empty basket line, loading under แนะนำ, and a Jev error.
- How the Regex baseline looks beside Jev's top-ups when the parser toggle changes.
- Where the Jev call sits in the Raw request / response panel.

The answer is the layout the user picks, with the prototype linked as an asset.

## Answer

**Layout.** The menu list on the left, and a side column on the right that stays in view with the basket above แนะนำ. On a narrow screen the side column goes below the menu list.

**Above both.** The page title and parser toggle stay. The search bar and filters give way to a back button, then the restaurant's name, categories, distance and delivery time.

**Menu list.** Seed order, never sorted by probability. Each menu item shows its name, price and one button, เพิ่ม or เอาออก. With a probability it also shows a meter and "เข้ากัน N%". Menu items of an unwanted food type stay listed, with their probability, and can be added.

**Basket.** Its menu items, each with เอาออก, then "60 / 80 บาท · ขาดอีก 20 บาท" and a progress bar. At or above the minimum spend, "ถึงยอดขั้นต่ำแล้ว" replaces the amount short.

**แนะนำ.** One card per top-up: each menu item with its price, "+65 บาท · รวม 125 บาท · เกิน 45 บาท", and one button, เพิ่ม or เพิ่มทั้ง N เมนู. Below the cards, "ไม่แนะนำ: ส้มตำ (จากคำค้นหา)".

**One line in place of the cards.**

| State | Line |
|---|---|
| Empty basket | เลือกเมนูใส่ตะกร้าก่อน |
| Waiting for Jev | กำลังถาม Jev… |
| Jev failure | The error message, styled as an error |
| At or above the minimum spend | ถึงยอดขั้นต่ำแล้ว |
| No top-up reaches the minimum spend | ไม่มีชุดเมนูที่ถึงยอดขั้นต่ำ |

**Regex baseline.** The same places. The toggle swaps the content: cheapest sets under แนะนำ and no probabilities. The two parsers are never shown side by side.

**Raw request / response.** Collapsed at the bottom of the restaurant page. It holds the goes-with call only, not the search calls, and is absent when no call was made.

**Parser toggle on the restaurant page.** It runs the search again with the new parser, as it does on the results page. The unwanted food types then come from the new intent, and going back shows the new results. The basket is kept.

## Asset

Branch `prototype/restaurant-page-look` (local, not pushed). The chosen layout is `?variant=A`. Probabilities are mock, and the dropdown in the bottom bar forces the loading, error and unreachable states. Run `bun run dev` in `intent-search`, search, then click a card.

Not checked: narrow screens.
