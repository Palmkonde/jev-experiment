# 08: What does the restaurant page send to `/api`, and what comes back?

Type: grilling
Status: resolved
Blocked by: 03, 04

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What is the API contract for the restaurant page, given [When does the restaurant page ask Jev?](04-when-to-ask-jev.md) and [How is a top-up ranked from Jev's probabilities against overspend?](03-top-up-ranking.md)? Settle:

- What the page sends: the restaurant, the basket, the parser, and the query or its answers.
- Whether the page parses the query again for its unwanted food types, or the search result's answers travel with the request.
- What comes back: the restaurant and its menu items, goes-with probabilities, top-ups, the unwanted food types, and the raw Jev request and response.
- Whether code in the page or on the server picks the top-ups, and what shows without waiting for Jev.
- How a Jev failure is reported while the menu list and basket keep working.
- What the page shows, and asks Jev, while the search runs again after a parser switch ([What does the restaurant page look like?](05-restaurant-page-look.md)): the unwanted food types are unknown until it returns, and it can fail.

## Answer

**Two requests.** The menu request runs when the restaurant page opens and never calls Jev. The top-up request runs on opening and after each basket change. So the menu list and basket never wait for Jev.

**Who does what.** The server reads the menu, decides whether to call Jev ([When does the restaurant page ask Jev?](04-when-to-ask-jev.md)), calls it and picks the top-ups, for both parsers. It must be reachable by a test without the page. The page computes the basket total and the amount short, takes the header from the card that opened it, and chooses the line shown in place of the top-up cards from its basket total.

**Menu request.**

```
GET /api/menu?restaurant=<id>

{ "menuItems": [ { "id": "<id>", "name": "<name>", "price": 45 } ] }
```

**Top-up request.**

```
GET /api/top-ups?restaurant=<id>&parser=regex|jev&basket=<id,id>&unwanted=<foodType,foodType>

{ "probabilities": { "<menuItemId>": 0.78 },
  "topUps": [ { "menuItemIds": ["<id>"], "total": 125 } ],
  "raw": { "request": {}, "response": {} } }
```

- `total` is the basket total after the top-up.
- `probabilities` and `raw` are `null` when Jev is not called.
- `unwanted` holds the search result's unwanted food types, without `none`. The page sends no query, and nothing is parsed again.
- The server rejects an unknown parser, restaurant or food type, and a basket id that is repeated or from another restaurant.

**Failure.** Status 500 with `{ error }`, as the search request does.

- Top-up request: the error shows under แนะนำ, with no probabilities, top-ups or Raw request / response panel. The menu list and basket keep working.
- Menu request: the error shows in place of the menu list. The basket and back button keep working. No retry button.

**Parser switch.** The page waits for the new search before asking for top-ups.

- While the search runs: probabilities, top-ups and the ไม่แนะนำ line are cleared, and กำลังค้นหา… shows under แนะนำ. Add and remove still work.
- Success: the page sends the top-up request with the new unwanted food types.
- Failure: the search error shows under แนะนำ. No top-up request is sent until a search succeeds.
- An empty basket still shows เลือกเมนูใส่ตะกร้าก่อน.

### Why

- **Two requests.** One reply for everything makes the menu wait for Jev and needs a partial reply on failure.
- **Server picks.** The choice to call Jev, the picker and the Regex baseline stay together, where tests reach them.
- **Send the answers, not the query.** Parsing again adds Jev calls on every basket change, and could disagree with the search results.
- **Wait on a parser switch.** Old unwanted food types could briefly show a top-up the new parser rejects.
