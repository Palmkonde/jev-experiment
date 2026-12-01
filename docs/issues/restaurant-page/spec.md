# Restaurant page: a basket, a minimum spend and Jev's top-ups

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`, which already has restaurant page, basket, minimum spend, goes-with question, goes-with probability and top-up. The pipeline charts and adjust points are in `intent-search/PIPELINE.md`.

## Problem Statement

A search returns menu items and recommended restaurants, and stops there. A person who finds a menu item cannot see what else its restaurant sells. A restaurant also has a minimum spend: a person who wants one cheap menu item has to work out what to add, and nothing says which menu items go with the one already picked. The cheapest way to reach the minimum spend is often more of the same food, such as a second portion of ไก่ทอด beside ไก่ทอด.

The proof of concept has not yet shown what Jev can do for that choice.

## Solution

A card in the search results opens the restaurant page: the restaurant's menu items and a basket. The page shows the basket total against a minimum spend of 80 บาท. When the basket is short, it shows up to 3 top-ups under แนะนำ, each added with one button.

With the Jev parser, Jev says how likely each other menu item goes with the basket, and code ranks the top-ups from those probabilities and how far each goes past the minimum spend. With the Regex parser, the page shows a baseline without Jev: the cheapest top-ups. The parser toggle compares the two.

Jev favours menu items that go with what is already in the basket, such as ส้มตำ or a drink beside ไก่ทอด. It does not favour menu items related to the query, or the cheapest ones.

It all lives in `intent-search`: the same page, the same `/api`, the same seed data and database.

## User Stories

### Opening the restaurant page

1. As a person searching, I want a menu item card to open its restaurant page with that menu item in the basket, so that I can keep ordering from what I found.
2. As a person searching, I want a recommended restaurant card to open its restaurant page with that restaurant's best menu item for the query in the basket, so that I start from the menu item that made it recommended.
3. As a person ordering, I want to see the restaurant's name, categories, distance and delivery time, so that I know where I am.
4. As a person ordering, I want a back button that returns to the same results without searching again, so that I can look at another card.
5. As a person ordering, I want opening another restaurant to drop the basket silently, so that a basket never holds two restaurants and I am not asked to confirm.
6. As a person ordering, I want reopening the same restaurant to keep my basket and add the menu item I clicked, if it is not already there, so that going back to the results loses nothing.

### The menu list and the basket

7. As a person ordering, I want every menu item of the restaurant listed in seed order, so that the list does not move when probabilities change.
8. As a person ordering, I want one button on each menu item, เพิ่ม or เอาออก, so that each menu item is in the basket at most once.
9. As a person ordering, I want to remove a menu item from the basket as well as from the menu list.
10. As a person ordering, I want the basket total, the minimum spend, the amount still short and a progress bar, such as "60 / 80 บาท · ขาดอีก 20 บาท", updated as soon as I add or remove.
11. As a person ordering, I want "ถึงยอดขั้นต่ำแล้ว" when the basket total is 80 บาท or more.
12. As a person ordering, I want an empty basket to show เลือกเมนูใส่ตะกร้าก่อน under แนะนำ, with no probabilities and no top-ups.
13. As a person ordering, I want the menu list and basket to work while Jev is slow or failing, so that Jev never blocks an order.
14. As a person ordering, I want the menu list beside a column with the basket above แนะนำ that stays in view, and on a narrow screen below the menu list.

### Top-ups

15. As a person short of the minimum spend, I want up to 3 top-ups, best first, so that I do not have to add up prices myself.
16. As a person short of the minimum spend, I want each top-up to show its menu items with their prices, the amount it adds, the basket total after it and how far that goes past the minimum spend, such as "+65 บาท · รวม 125 บาท · เกิน 45 บาท".
17. As a person short of the minimum spend, I want one button, เพิ่ม or เพิ่มทั้ง N เมนู, that adds the whole top-up.
18. As a person short of the minimum spend, I want no top-up to hold a menu item I could drop and still reach the minimum spend, so that nothing in it is padding.
19. As a person searching, I want no top-up to hold an unwanted food type of my query, so that "ไม่เอาส้มตำ" still means no ส้มตำ.
20. As a person searching, I want one line naming those food types, such as "ไม่แนะนำ: ส้มตำ (จากคำค้นหา)", so that I know why they are missing.
21. As a person searching, I want menu items of an unwanted food type still listed and addable, so that I can change my mind.
22. As a person ordering, I want the ราคาไม่เกิน and ส่งภายใน filters not to apply to top-ups, so that a search filter does not empty แนะนำ.
23. As a person ordering, I want a line saying no set can reach the minimum spend, ไม่มีชุดเมนูที่ถึงยอดขั้นต่ำ, when that is so.

### Jev

24. As a person with the Jev parser, I want top-ups that go with my basket, so that ไก่ทอด is topped up with ส้มตำ, not more ไก่ทอด.
25. As a person with the Jev parser, I want a large overspend to count against a top-up, so that a 599 บาท menu item is not offered first to close a small gap.
26. As a person with the Jev parser, I want each menu item not in the basket to show a meter and "เข้ากัน N%", also at or above the minimum spend, so that I can see what Jev thinks goes with the basket.
27. As a person with the Jev parser, I want Jev asked again after every add or remove, so that the probabilities and top-ups always match the basket.
28. As a person with the Jev parser, I want old probabilities and top-ups cleared at once and กำลังถาม Jev… shown while waiting, so that I never act on an answer for an older basket.
29. As a person with the Jev parser, I want a Jev error or timeout shown under แนะนำ, with no silent fallback to the cheapest sets, so that a failure never looks like Jev's choice.
30. As a person comparing parsers, I want the Regex parser to show the cheapest top-ups and no probabilities, so that I can see what Jev changes.
31. As a person comparing parsers, I want a parser switch on the restaurant page to run my search again with the new parser and keep my basket, so that the unwanted food types come from the new intent and going back shows the new results.
32. As a person comparing parsers, I want กำลังค้นหา… under แนะนำ while that search runs, and its error there if it fails.
33. As a person reading the demo, I want a collapsed Raw request / response panel on the restaurant page holding the goes-with call only, absent when no call was made.

### Developers

34. As a developer tuning the page, I want the minimum spend (A16), the goes-with wording (A17) and the number of top-ups shown (A18) each as one named value.
35. As a developer, I want every Jev call in the app on `jev-latest`, so that the search and the restaurant page use the same model.
36. As a developer, I want the top-up picker callable on its own, so that its rules are tested with a hand-written menu and probabilities.
37. As a developer, I want the server's choice to call Jev reachable by a test without the page.
38. As a developer, I want planted cases from the current seed that show goes-with beating the same food, overspend counting, a two-item top-up and an unreachable minimum spend.
39. As a reader of the docs, I want `PIPELINE.md` to chart the top-up flow and keep the reasons and weak spots, so that they survive after the issue files are deleted.

## Implementation Decisions

### Opening, going back and the basket

- A menu item card opens its restaurant page with that menu item. A recommended restaurant card opens it with the first menu item card of that restaurant in the results.
- The page takes the header (name, categories, distance, delivery time) from the card that opened it.
- The back button returns to the same results without searching again.
- The basket holds one restaurant's menu items, each at most once. Opening another restaurant drops it silently and starts a new one. Opening the same restaurant again keeps it, and adds the clicked card's menu item if it is not there. A new search does not drop it by itself.

### Layout

- The page title and parser toggle stay. The search bar and filters give way to the back button and the restaurant header.
- The menu list is on the left in seed order (the order in the seed file), never sorted by probability. A side column on the right stays in view, with the basket above แนะนำ. On a narrow screen the side column goes below the menu list.
- Each menu item shows name, price and one button (เพิ่ม or เอาออก). With a probability it also shows a meter and "เข้ากัน N%".
- The basket shows its menu items, each with เอาออก, then "total / 80 บาท · ขาดอีก N บาท" and a progress bar. At or above the minimum spend, ถึงยอดขั้นต่ำแล้ว replaces the amount short.
- Each top-up is a card under แนะนำ with its menu items and prices, "+added บาท · รวม total บาท · เกิน over บาท" and one button, เพิ่ม or เพิ่มทั้ง N เมนู.
- Below the cards or the line that replaces them: "ไม่แนะนำ: <unwanted food types> (จากคำค้นหา)", labels joined with ", ", absent when there are none.

### What แนะนำ shows

The page decides this from its own basket total and the request states. The first row that applies wins.

| State | Shown in place of the cards |
|---|---|
| Empty basket | เลือกเมนูใส่ตะกร้าก่อน |
| The search is running again after a parser switch | กำลังค้นหา… |
| That search failed | Its error, styled as an error |
| Jev parser, waiting for the top-up request | กำลังถาม Jev… |
| The top-up request failed | Its error, styled as an error |
| Basket at or above the minimum spend | ถึงยอดขั้นต่ำแล้ว |
| The reply has no top-ups | ไม่มีชุดเมนูที่ถึงยอดขั้นต่ำ |

The Regex parser has no waiting line: the cards stay empty until the reply.

### Requests

Two requests, so the menu list and basket never wait for Jev.

The menu request runs when the restaurant page opens and never calls Jev:

```
GET /api/menu?restaurant=<id>

{ "menuItems": [ { "id": "<id>", "name": "<name>", "price": 45 } ] }
```

The top-up request runs when the page opens and after each basket change:

```
GET /api/top-ups?restaurant=<id>&parser=regex|jev&basket=<id,id>&unwanted=<foodType,foodType>

{ "probabilities": { "<menuItemId>": 0.78 },
  "topUps": [ { "menuItemIds": ["<id>"], "total": 125 } ],
  "raw": { "request": {}, "response": {} } }
```

- `total` is the basket total after the top-up.
- `probabilities` and `raw` are `null` when Jev is not called.
- `unwanted` holds the search result's unwanted food types, without `none`. The page sends no query, and nothing is parsed again.
- `basket` and `unwanted` may be empty. An empty basket gets no top-ups.
- The server rejects an unknown parser, restaurant or food type, and a basket id that is repeated or from another restaurant.
- Failure is status 500 with `{ error }`, as the search request does.
- The server reads the menu, decides whether to call Jev, calls it and picks the top-ups, for both parsers. The page computes the basket total and the amount short.

### When requests are sent and how they fail

- With the Jev parser, Jev is called on every top-up request, also when the basket is at or above the minimum spend. It is not called when the basket is empty or holds every menu item of the restaurant. The Regex parser never calls it. No debounce and no cache.
- On each basket change the old probabilities, top-ups and raw call are cleared at once. The basket total and amount short update at once, and add and remove stay usable.
- A reply for an older basket, parser or restaurant is dropped, as the search page drops a reply that is no longer the latest.
- A top-up request that fails (including Jev's 10 s timeout) shows its error under แนะนำ, with no probabilities, top-ups or raw panel. No automatic retry and no fallback to the cheapest sets. The next basket change asks again.
- A menu request that fails shows its error in place of the menu list. The basket and back button keep working. No retry button.

### Parser switch on the restaurant page

- It runs the last search again with the new parser, as on the results page, and keeps the basket. Going back shows the new results.
- While the search runs, probabilities, top-ups and the ไม่แนะนำ line are cleared. Add and remove still work.
- On success, the page sends the top-up request with the new unwanted food types. On failure, it sends none until a search succeeds.

### The goes-with question

One `noul` per menu item of the restaurant that is not in the basket, all in one request. Unwanted food types are asked too.

```js
{
  model: 'jev-latest',
  state: { basket: ['<menu item name>', ...] },
  questions: {
    [menuItem.id]: {
      type: 'noul',
      instructions: { candidate: menuItem.name, question: 'คนที่สั่งอาหารใน `basket` แล้ว น่าจะสั่ง `candidate` เพิ่มเพื่อกินด้วยกันไหม' },
      criteria: {
        true: 'น่าสั่งเพิ่ม เพราะเป็นของคนละอย่างที่ช่วยเสริมมื้อ เช่น กับข้าว ของกินเล่น เครื่องดื่ม หรือของหวาน',
        false: 'ไม่น่าสั่งเพิ่ม เพราะเป็นอาหารอย่างเดียวกับที่มีใน `basket` แล้ว แม้ต่างขนาดหรือเสิร์ฟพร้อมข้าว หรือกินด้วยกันไม่เข้า',
      },
    },
  },
}
```

- The state holds basket menu item names only: no food types, prices or query.
- The question key is the menu item id.
- A missing or non-number `noul` is an error that names the menu item.
- The wording and criteria are A17.

### Picking top-ups

The picker is callable on its own, wherever it runs.

- A top-up is a set of menu items, none in the basket and none of an unwanted food type, that brings the basket total to at least the minimum spend (A16). A menu item with any unwanted food type is never used.
- Only minimal sets: removing any one menu item leaves the total below the minimum spend. No cap on set size.
- A basket at or above the minimum spend gets no top-ups.
- Jev parser: `score = mean goes-with probability × minimum spend ÷ basket total after the top-up`, highest first. Ties go to the lower total, then fewer menu items, then menu order.
- Regex parser: lower total, then fewer menu items, then menu order.
- At most 3 (A18). No probability cut.
- When no set reaches the minimum spend, there are no top-ups.

### Model

`JEV_MODEL` (A8) becomes `jev-latest`, for the parser calls, the relatedness call and the goes-with call. No other wording or cut changes. The alias moves on its own, so only the live tests catch a regression.

### Adjust points

Exactly three new ones, each a single named value in the code.

| # | What it controls | Starting value |
|---|---|---|
| A16 | Minimum spend, the same for every restaurant | 80 บาท |
| A17 | Thai wording of the goes-with question and its criteria | as above |
| A18 | Top-ups shown | 3 |

The score formula and the `state` shape are design, not adjust points.

### Naming

The page labels top-ups แนะนำ, but code and docs never call them "recommended": that word belongs to recommended restaurant.

### Docs

In `intent-search/PIPELINE.md`:

- New chart 6, "Top-ups on the restaurant page": when Jev is called, the goes-with call, which menu items are left out, minimal sets reaching A16, the Jev score, the Regex order and the A18 limit. Loading, error and stale-reply behaviour are not charted.
- "Where each step runs" gains the menu request and the top-up request. It and "Data" become charts 7 and 8.
- Adjust point table: add A16 to A18; A8 becomes `jev-latest`, with the note that it moves on its own and only the live tests catch a regression.
- Charts 2 and 5: the model name.
- Beside chart 6, short reasons. Overspend is in the score because as a tie-break only, a 599 บาท menu item could be shown to close a 41 บาท gap, and a hard limit adds a value to tune and can leave no top-ups. There is no probability cut because no cut separates good from bad, and a cut leaves some baskets with no top-up although one reaches the minimum spend.
- Known issues: the failed goes-with wordings, ไก่ทอดกับข้าวสวย still scoring .64 beside ไก่ทอดหาดใหญ่ (เล็ก), and clashing menu items in one set (see Further Notes). Add the `jev-latest` ranges and mark which model each older range was measured on (see Further Notes).
- Data rules: the planted top-up cases and their tests.

No ADR: the wording, the ranking and the model are each easy to reverse.

## Testing Decisions

- **Planted cases**, from the current seed, with no new menu items:

| Basket | Expected top-ups | What it shows |
|---|---|---|
| ไก่ทอดหาดใหญ่ (เล็ก), `near-fried-chicken` | ส้มตำไทย first | goes-with beats the same food |
| ไอศกรีมกะทิ, `shabu-ari` | ชาเขียวเย็น first | overspend counts against a set |
| บัวลอยไข่หวาน, `bua-loy` | น้ำมะพร้าวปั่น first, ทับทิมกรอบ + ลอดช่องสิงคโปร์ second | a top-up of two menu items |
| ส้มตำไทย, `near-fried-chicken`, ไก่ทอด unwanted | none | unwanted food types leave nothing |

- **Live cases.** The first three baskets assert which top-up comes first, and for `bua-loy` also which comes second. They assert the request shape, with model `jev-latest`. They never assert probability values, scores or the version that answers. Skipped without `TYPESAFE_API_KEY`.
- **Picker tests** call the top-up picker with a hand-written menu, basket, probabilities and unwanted food types. The fourth planted case needs no Jev probabilities. The rules:
  1. Only minimal sets.
  2. A set reaching exactly the minimum spend counts, and a basket exactly at it gets no top-ups.
  3. The score formula.
  4. Ties: lower total, then fewer menu items, then menu order. No seed basket has two top-ups of equal total and different size, so "fewer menu items" needs a hand-written menu.
  5. At most 3, with no probability cut.
  6. Menu items in the basket or of an unwanted food type are never used.
  7. No set reaches the minimum spend: no top-ups.
  8. The Regex order.
- **Server tests** stub `fetch`, as the search tests do: the request, a missing or non-number noul, a Jev error, no call with the Regex parser or an empty basket, and a call for a basket at or above the minimum spend.
- **Existing tests.** The 4 tests that fail on `jev-latest` expect it in the request, and do not pin the response's version.
- **Not tested.** Page behaviour, including dropping a stale reply: the repo has no page tests.

## Out of Scope

- Checkout, payment, placing an order, delivery fees.
- A real minimum spend per restaurant, quantities above 1, saving the basket across reloads.
- The browser's own back button and browser history: only the page's back button is required.
- A separate list of goes-with menu items, and side-by-side parsers.
- Judging the menu items of a set against each other.
- Moving `intent-search` to Next.js, TypeScript and oxlint. This spec describes behaviour, so that it survives that move.

## Further Notes

All measured on 2026-12-01, when `jev-latest` answered as `jev-1.14.0`.

### Goes-with calls

- 1190 to 1837 input tokens and about 270 to 330 ms per request, at most about $0.00008. A restaurant visit costs one call plus one per basket change.
- Spread across 5 runs: at most .05.
- 36 of the 95 seed menu items cost 80 บาท or more, so many pages open at the minimum spend.
- Prototype script and logs: branch `prototype/goes-with`, `intent-search/PROTOTYPE-goes-with*`. Layout prototype: branch `prototype/restaurant-page-look` (local), `?variant=A`, mock probabilities, narrow screens not checked.

### Weak spots, for Known issues

- ไก่ทอดกับข้าวสวย scores .64 beside ไก่ทอดหาดใหญ่ (เล็ก). "เสิร์ฟพร้อมข้าว" in the `false` criterion was written for this case, and no other basket tests it.
- No cut at 0.5 separates good from bad: น้ำตกหมู (.40) is below ข้าวไก่ทอดกระเทียม (.51).
- Jev judges each menu item against the basket only. Of 163 top-ups shown for 59 one-item baskets, 4 paired menu items of the same food type, all ranked second.
- The first top-up changed between runs in 8 of those 59 baskets, none of them a planted case.
- Failed wordings:
  - `เมนู "X" เข้ากันกับอาหารใน basket ไหม` was read as similarity: other sizes and the double burger ranked high (`jev-1.13.0`).
  - `คนไทยนิยมกินเมนู "X" คู่กับ...ไหม` gave low, bunched probabilities (`jev-1.13.0`).
  - Criteria saying only `ซ้ำกับของที่มีอยู่` ranked ไก่ทอดกับข้าวสวย above ส้มตำไทย (both models).
  - "Different kind" said in the question instead of the criteria was weaker on ชาบู and บัวลอย.
  - Food types in `state` put น้ำตกหมู below ส้มตำปูปลาร้า.
  - The query in `state` steers the answer: ส้มตำไทย went from .78 to .53 with "อยากกินของหวานเย็นๆ".

### Search on `jev-latest`, for Known issues

With expected model names updated, all 69 tests passed in 5 of 5 runs. Noul ranges over 5 runs:

| Noul | `jev-latest` |
|---|---|
| Lowest chosen on a planted case: ข้าวมันไก่ for "ข้าวไก่ทอด" | .60 to .64 |
| Highest not chosen, unwanted: ไก่ทอด for "พิซซ่ากับข้าวมันไก่" | .23 to .30 |
| Highest not chosen, wanted: ข้าวขาหมู for "ข้าวไก่ทอด" | .19 to .25 |
| Unwanted ไก่ทอด, เบอร์เกอร์/พิซซ่า, เครื่องดื่ม for "เครื่องดื่มไก่ทอดพิซซ่า" | .92 to .98 |
| Every food type for "อะไรก็ได้ที่" and "ข้าวอะไรก็ได้ที่" | .10 or less |

- Known miss, no test asserts it: for "ไม่เอาไก่ทอดข้าวผัดก็ได้", unwanted ข้าวมันไก่ ranged .35 to .52 over 30 runs and was over the cut once.
- Relatedness over 12 drink names: "เครื่องดื่มซ่าๆ" gives the 3 fizzy drinks .86 to .93 and the other 9 .09 to .22; "เครื่องดื่มที่ไม่ซ่า" gives the other 9 .78 to .90 and the fizzy 3 .17 to .30.
- Only some Known issues ranges were re-measured (the rows above). The other per-query ranges in `PIPELINE.md` are from `jev-1.13.0` and should say so unless re-measured.

### For the implementation

- Today the search reads menu items ordered by id. That is not seed order, which the menu list and the "menu order" tie-break need.
