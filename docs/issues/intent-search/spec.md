# Intent search POC: Thai food search with a Regex parser and a Jev parser

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`. The pipeline charts and the list of adjust points (A1 to A10) are in `intent-search/PIPELINE.md`.

## Problem Statement

A person who wants food types what they want the way they would say it out loud: "ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท" or "อยากกินไก่ทอดเร็วๆ ราคาไม่แพง". A plain keyword search cannot use that sentence. It does not know that "ใกล้ๆ" and "เร็วๆ" are about delivery time, that "ราคาไม่แพง" means something different for ไก่ทอด than for ชาบู, or that "ไม่เกิน 90 บาท" is a hard price cap.

The developer also wants to know whether Jev, a typed-decision model that returns a probability for every allowed answer, understands these queries better than fixed text patterns. They want to see where each approach succeeds or fails, and how sure each one is. Today there is no data, no app and no way to compare the two.

## Solution

A small local web app with one search bar. The person types a Thai query and presses Enter. A toggle picks one of two parsers:

- The **Regex parser** reads the query with fixed keyword and number patterns.
- The **Jev parser** sends the query to Jev once, with three Thai questions: which food type, what budget, and how urgent.

Both parsers produce the same kind of intent. The search then gives every menu item a match confidence from three factors (type × budget × urgency) and shows the menu items at 0.5 or above, best first. Up to five recommended restaurants appear beside them. Each card shows its confidence calculation. Chips under the search bar show what the parser understood, with each question's confidence in Jev mode. A raw panel shows the exact Jev request and response.

The data is fictional: about 20 restaurants around BTS Ari, kept in a JSONL seed file and loaded into SQLite. The person's location is fixed at BTS Ari.

## User Stories

### Searching

1. As a person searching for food, I want to type a whole Thai sentence into one search bar, so that I can ask for food the way I would say it.
2. As a person searching for food, I want the search to run when I press Enter, so that it does not fire on every keystroke.
3. As a person searching for food, I want to see a list of menu items that fit my query, so that I can pick something to order.
4. As a person searching for food, I want each menu item card to show its name, price, restaurant, distance and delivery time, so that I can compare options at a glance.
5. As a person searching for food, I want the best matches first, so that I don't have to scroll for the right one.
6. As a person searching for food, I want equally good matches ordered cheapest first, so that ties go in my favour.
7. As a person searching for food, I want weak matches (below 50% match confidence) hidden, so that the list stays relevant.
8. As a person searching for food, I want a clear "ไม่พบเมนูที่ตรง" message when nothing matches, so that I know the search ran and found nothing.
9. As a person searching for food, I want to see where the search thinks I am (BTS Ari), so that I understand what the distances are measured from.

### Food type

10. As a person searching for food, I want "ไก่ทอด" to match every menu item whose food type is ไก่ทอด, even when its name is worded differently (for example "ไก่ทอดกับข้าวสวย"), so that I don't miss options.
11. As a person searching for food, I want a menu item like "ข้าวมันไก่ทอด" to count as both ข้าวมันไก่ and ไก่ทอด, so that it shows up for either query.
12. As a person searching for food, I want a query with no food in it ("อยากกินอะไรก็ได้ถูกๆ") to match every food type, so that I can search by price or speed alone.

### Budget

13. As a person searching for food, I want "ไม่เกิน 90 บาท" to hide every menu item over 90 บาท, so that a stated price limit is respected exactly.
14. As a person searching for food, I want "ประมาณ 100", "งบ 100", "ต่ำกว่า 100" and "100 บาท" all treated as a cap of 100 บาท, so that common phrasings behave the same.
15. As a person searching for food, I want "ราคาไม่แพง" to mean cheap for that kind of food, so that "ชาบูราคาไม่แพง" still shows the cheaper ชาบู instead of nothing.
16. As a person searching for food, I want a query with no price words to apply no budget limit, so that the search doesn't guess at a budget I never gave.
17. As a person searching for food, I want "ไม่แพง" read as cheap, never as expensive, so that negations don't flip my meaning.
18. As a person searching for food, I want the stricter budget word to win when I use two ("ถูกๆ ถูกที่สุด"), so that the result honours the tighter request.

### Urgency

19. As a person searching for food, I want "เร็วๆ", "ใกล้ๆ" or "ส่งไว" to limit results to a delivery time of 30 minutes or less, so that I get food quickly.
20. As a person searching for food, I want "ด่วนมาก" to limit results to 20 minutes or less, so that very urgent requests get the fastest options.
21. As a person searching for food, I want "ไม่รีบ" read as no urgency, so that the word "รีบ" inside it doesn't limit my results.
22. As a person searching for food, I want a query with no speed words to apply no delivery time limit, so that far restaurants are not hidden for no reason.
23. As a person searching for food, I want each card's delivery time to include the restaurant's prep time, so that a slow kitchen nearby is not shown as fast.

### Recommended restaurants

24. As a person searching for food, I want up to five recommended restaurants beside the menu items, so that I can choose a place rather than a single item.
25. As a person searching for food, I want a restaurant ranked by its best matching menu item, so that one great match is enough to recommend it.
26. As a person searching for food, I want equally ranked restaurants ordered by fastest delivery, so that ties go to the quicker one.
27. As a person searching for food, I want each recommended restaurant card to show its categories, distance, delivery time and match confidence, so that I know what kind of place it is.

### Understanding the result

28. As a developer evaluating Jev, I want chips under the search bar showing the food type, budget and urgency the parser understood, so that I can see the intent before reading results.
29. As a developer evaluating Jev, I want each chip in Jev mode to show Jev's question confidence (for example `ไก่ทอด 90%`), so that I can see how sure Jev was about each part.
30. As a developer evaluating Jev, I want the budget chip to say `จากตัวเลข` when a price number set the cap, so that I know Jev's budget answer was overridden.
31. As a developer evaluating Jev, I want every card to show its calculation (`มั่นใจ 81% = ประเภท 0.90 × งบ 0.90 × ความเร็ว 1.00`), so that I can see which factor lowered a match.
32. As a developer evaluating Jev, I want a panel, closed by default, with the exact Jev request and response JSON, so that I can inspect what was sent and what came back.
33. As a developer evaluating Jev, I want the same panel in regex mode to show the regex answers in the same shape, so that I can compare the two parsers field by field.

### Comparing parsers

34. As a developer evaluating Jev, I want a toggle between the Regex parser and the Jev parser, so that I can run the same query through each.
35. As a developer evaluating Jev, I want both parsers scored by the same formula, so that any difference in results comes from the parser alone.
36. As a developer evaluating Jev, I want the Jev parser to make exactly one Jev call per search, so that cost and latency stay low.
37. As a developer evaluating Jev, I want the Jev questions written in Thai, so that I can test how Jev handles Thai questions on Thai queries.
38. As a developer evaluating Jev, I want the Jev model version pinned, so that results don't change silently when TypeSafe releases a new model.
39. As a developer evaluating Jev, I want the app to keep working in regex mode when Jev fails or no key is set, so that one broken parser doesn't block the other.
40. As a developer evaluating Jev, I want the Jev error shown on the page, so that I know why Jev mode returned nothing.

### Running and tuning

41. As a developer, I want one `npm run dev` to start everything, so that the POC is quick to run.
42. As a developer, I want the Jev API key read on the server from a local env file, so that it never reaches the browser or git.
43. As a developer, I want the database rebuilt from the seed file at every start, so that editing the seed file is the only way to change data.
44. As a developer, I want the seed file in git and the database file ignored, so that the data is reviewable and the database is disposable.
45. As a developer, I want each tunable value (A1 to A10 in the pipeline doc) kept as one named value in the code, so that I can adjust behaviour without redesigning.
46. As a developer, I want the planted test cases runnable with `npm test` only when I choose, so that tests never run by surprise or spend Jev credits.
47. As a developer, I want Jev test cases skipped when no API key is set, so that the offline tests still pass on any machine.

### Data

48. As a developer, I want a generator that writes about 20 fictional restaurants with 4 to 6 menu items each, so that I don't need real, licensed data.
49. As a developer, I want restaurant positions (within about 10 km of BTS Ari) and prep minutes (5 to 15) randomized once at generation time, so that the data is varied but stable between runs.
50. As a developer, I want every food type to have at least 4 menu items, so that "cheap for this food type" is meaningful.
51. As a developer, I want each size of a dish stored as its own menu item with its own price, so that price caps stay a simple comparison.
52. As a developer, I want each restaurant to have one or more categories from a fixed list of 8, so that recommended restaurant cards can say what kind of place they are.
53. As a developer, I want hand-placed planted cases in the seed data (see Testing Decisions), so that known edge cases are always there to check.

## Implementation Decisions

### Stack

- Vite + React in plain JavaScript (no TypeScript), no UI library, npm. This matches the existing `research` app.
- The server side is a middleware inside the Vite dev server. It uses Node's built-in SQLite module and built-in `fetch` for Jev. There is no separate server process, no Docker and no Postgres.
- Tests use Vitest.
- Limit: the Jev parser and the search API exist only under the dev server. There is no static build or deployment.

### Data model

- Seed source: a JSONL file named `restaurants.jsonl`, with one restaurant per line and its menu items nested inside it. The file is the single source of truth and lives in git. It sits outside any folder called `data/`, because the root `.gitignore` ignores those.
- Restaurant: id, name (fictional Thai), lat, lng, prep minutes, one or more categories, menu items. There is no address, rating, opening hours or delivery fee.
- Menu item: id, name (Thai), price (whole บาท), one or more food types. There is no description and no image. Each size is a separate menu item.
- Category: fixed list of 8, display only, not used in scoring: ข้าวมันไก่/ไก่ทอด, อาหารตามสั่ง, ก๋วยเตี๋ยว, อาหารอีสาน, ฟาสต์ฟู้ด, อาหารญี่ปุ่น, คาเฟ่/ของหวาน, ชาบู/หมูกระทะ.
- Food type: fixed list of 15: ไก่ทอด, ข้าวมันไก่, กะเพรา, ข้าวผัด, ก๋วยเตี๋ยว, ส้มตำ, ลาบ/น้ำตก, ข้าวขาหมู, หมูแดง/หมูกรอบ, สุกี้/ชาบู, ซูชิ/ญี่ปุ่น, เบอร์เกอร์/พิซซ่า, ต้มยำ, ของหวาน, เครื่องดื่ม. Parsers also have a `ไม่ระบุ` option, which matches every menu item.
- SQLite schema: restaurant, menu item, category, food type, plus two join tables (restaurant–category and menu item–food type). The DB file is rebuilt from the JSONL at every dev server start and is gitignored.
- Distance and delivery time are never stored. They are computed at search time from the user location.
- Generator: run once by hand, not at startup. It writes the JSONL with randomized positions and prep minutes, at least 4 menu items per food type, and the hand-placed planted cases.

### Domain rules

- **User location**: fixed at BTS Ari and shown on the page. No browser geolocation.
- **Delivery time** = the restaurant's prep minutes + 3 minutes per km of straight-line distance to the user location (A5).
- **Urgency** levels and their longest delivery times (A3): ไม่ได้ระบุ (no limit), ปกติ (≤ 45 min), รีบ (≤ 30 min), ด่วนมาก (≤ 20 min).
- **Budget** levels and their price caps (A4), measured against the prices of all menu items of the same food type: ไม่ได้ระบุ (no cap), ปกติ (cheapest 90%), ประหยัด (cheapest 50%), ถูกมาก (cheapest 25%). A menu item with more than one food type uses the looser cap of them.
- **Price number override** (A9): a number next to `ไม่เกิน`, `ต่ำกว่า`, `ไม่ถึง`, `ถูกกว่า`, `งบ`, `ประมาณ` or `บาท` sets a hard cap of ≤ N in both parsers. It replaces the budget answer, and the budget factor becomes 1 or 0. Jev is still asked the budget question, and its answer appears in the raw panel.

### Parsers

- Both parsers return **answers** for three questions, `type`, `budget` and `urgency`. Each answer gives the chosen option(s), a question confidence, and a probability for every option. The Regex parser puts 100% on what it found. The Jev parser returns Jev's probabilities. The search, the chips and the raw panel use this one shape.
- **Regex parser**:
  - Each food type has a keyword list (A1), and every food type whose keyword appears in the query counts. No keyword found means `ไม่ระบุ`.
  - Urgency and budget come from word lists per level (A10). The longest phrase matches first, so `ไม่รีบ` beats `รีบ`, `ไม่แพง` beats `แพง` and `ถูกมาก` beats `ถูก`. When two levels are found, the stricter one wins. No word found means `ไม่ได้ระบุ`.
  - No word maps to urgency ปกติ.
- **Jev parser**: one request per search to TypeSafe's system-one endpoint, with `state = { query }` and the model pinned to `jev-1.13.0` (A8). The three questions and their criteria are in Thai (A2). The choice keys stay English and the page maps them to Thai labels, the same pattern as the Thai question set in comment-moderation.
  - `type`: `choice` over the 15 food types plus `ไม่ระบุ`.
  - `budget`: `score` over the 4 budget levels, in order.
  - `urgency`: `score` over the 4 urgency levels, in order.
  - The lowest level of budget and urgency is described to Jev as "the query does not talk about price / speed".

### Scoring (the search module)

- The search module is the single deep module. It takes a query and a parser name and returns:
  - the answers and the raw request and response (for regex, the answers themselves);
  - the shown menu items, each with its restaurant, distance, delivery time, three factors and match confidence;
  - the recommended restaurants.
- **Type factor**: Jev gives P(any of the menu item's food types) + P(ไม่ระบุ), capped at 1. Regex gives 1 if one of the menu item's food types was found, or if nothing was found, else 0.
- **Budget factor**: the sum of P over budget levels whose cap allows the price, or 1 / 0 against a price number.
- **Urgency factor**: the sum of P over urgency levels whose limit allows the delivery time.
- **Match confidence** = type × budget × urgency.
- Shown menu items: match confidence ≥ 0.5 (A6), sorted by match confidence (highest first), then price (cheapest first).
- Recommended restaurants: a restaurant's match confidence is that of its best menu item. Only restaurants at ≥ 0.5 appear, at most 5 (A7), sorted by match confidence, then fastest delivery time.
- SQLite only stores and joins rows. All scoring runs in JavaScript on the server, because it needs probability sums and there are only about 100 menu items.

### API contract

- One endpoint on the dev server: a GET with the query text and the parser name (`regex` or `jev`). It returns the search module's result as JSON.
- The Jev API key is read from an env file in the intent-search folder (already covered by the root `.env` ignore rule) and sent as a Bearer token. The browser never sees it.
- When the Jev call fails (no key, auth error, network error, timeout), the endpoint returns an error message that the page shows. The Regex parser is unaffected. (This was not discussed explicitly; it is the default.)

### Page

- Header: the user location label "BTS อารีย์ (จำลอง)".
- A parser toggle (Regex / Jev), one parser at a time, not side by side.
- A search bar that searches on Enter only.
- Intent chips: food type, budget level or `≤ N บาท จากตัวเลข`, and urgency level. Jev mode adds question confidence to each chip. Regex mode shows no percentages.
- Menu item cards: name, price, restaurant name, distance, delivery time, and `มั่นใจ X% = ประเภท a × งบ b × ความเร็ว c`.
- Recommended restaurant panel (right column on wide screens): name, categories, distance, delivery time of its best menu item, match confidence.
- A raw request / response panel, closed by default.
- Empty state "ไม่พบเมนูที่ตรง" with no fallback suggestions. The Jev error is shown in place of results.

## Testing Decisions

- **What makes a good test here**: it calls the search the way the page does, with a query and a parser name, and checks what a person would see: which menu items are shown or hidden, their order, their factors, and the recommended restaurants. It does not check regex internals, SQL, or how answers are built.
- **One seam**: the search module. Tests load the real seed file into a fresh in-memory SQLite database and call the search directly. The React page, the HTTP middleware and the generator are not tested.
- **Regex cases** run offline and assert exact outcomes.
- **Jev cases** call the live Jev API through the same seam, with no mocks or recorded responses. They are skipped when `TYPESAFE_API_KEY` is not set. They assert loosely (for example "the planted 65 บาท ไก่ทอด is shown; the 95 บาท one is not"), because Jev's probabilities can move.
- Tests run only on `npm test`, never automatically.
- **Planted cases** (hand-placed in the seed data; expected results are for the Regex parser):
  - Query "ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท":
    - ไก่ทอด at 65 บาท, about 14 min delivery: shown.
    - ไก่ทอด at 95 บาท: hidden by the 90 บาท cap.
    - ไก่ทอด at 85 บาท with a 40 min delivery time: hidden by urgency รีบ (≤ 30 min).
    - "ข้าวไก่ทอดกระเทียม" at 70 บาท: shown.
    - "ไก่ทอดกับข้าวสวย" at 60 บาท (food type ไก่ทอด): shown in both parsers, because matching is by food type, not by name.
    - "ข้าวมันไก่ทอด" at 55 บาท (food types ข้าวมันไก่ + ไก่ทอด): shown.
  - "อยากกินไก่ทอดเร็วๆ ราคาไม่แพง": only ไก่ทอด menu items in the cheaper half of ไก่ทอด prices and within 30 min are shown.
  - "ชาบูราคาไม่แพง": the cheaper half of สุกี้/ชาบู menu items is shown. None are hidden by a fixed low price.
  - "ไก่ทอด" with no price or speed words: no budget cap and no delivery time limit.
  - "ไก่ทอดไม่รีบ": urgency ไม่ได้ระบุ, so a ไก่ทอด menu item 40 min away is shown.
  - "อยากกินอะไรก็ได้ถูกๆ": food type ไม่ระบุ, budget ประหยัด, and menu items of many food types are shown.
  - Recommended restaurants: a restaurant ranks by its best menu item, and ties go to the faster delivery time.
- **Prior art**: none. There are no JavaScript tests in the repo, and comment-moderation has no test suite. This is the first test file.

## Out of Scope

- Real restaurant data, real menus, and any scraping or licensed datasets.
- Browser geolocation, maps, or a movable user location.
- Ordering, carts, checkout, delivery fees, opening hours, ratings, reviews, images and descriptions.
- Using categories in scoring. Categories are display only.
- An LLM parser, or any parser other than Regex and Jev.
- Showing both parsers side by side. The page uses a toggle.
- Searching on every keystroke.
- English queries.
- Sizes or options inside one menu item.
- Fallback suggestions when nothing matches.
- A static build, deployment, Docker, Postgres or a separate API server.
- Caching Jev responses, showing Jev cost per search, and rate-limit handling beyond showing the error.
- Mocked or recorded Jev responses in tests.

## Further Notes

- `jev-1.13.0` comes from an existing example response in comment-moderation. Whether TypeSafe still serves it is unverified, so confirm it on the first live call.
- The earlier comment-moderation report found that English questions gave the same action as Thai for 193 of 200 comments, while Thai questions cost 1.79× more. This POC uses Thai questions on purpose, to test Thai on Thai queries. The question wording is adjust point A2.
- With matching done by food type, the Regex parser now also finds "ไก่ทอดกับข้าวสวย". The parsers differ mainly on wording the keyword lists don't cover, and in the probabilities behind budget and urgency.
- Every tunable value is listed as A1 to A10 in `intent-search/PIPELINE.md`. Keep that table in sync when a value changes.
- When this feature is finished, move any new terms into `intent-search/GLOSSARY.md`, then delete this `docs/issues/intent-search/` directory, as `docs/agents/issue-tracker.md` says.
