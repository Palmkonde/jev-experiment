# Intent search

Terms for the food search proof of concept, where a person types a Thai sentence such as "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" and gets matching menu items.

## Food

**Restaurant**:
A place that sells food, with a name, a location, one or more categories, and a list of menu items.
_Avoid_: shop, store, ร้าน (in code and docs)

**Category**:
A kind of restaurant from a fixed list, such as อาหารตามสั่ง or ก๋วยเตี๋ยว.
_Avoid_: tag, cuisine, type (for restaurants)

**Menu item**:
One thing a restaurant sells, at one price, with one or more food types. Each size is its own menu item. A search returns menu items.
_Avoid_: dish, food, product, listing

**Food type**:
The kind of food a menu item is, from a fixed list, such as ไก่ทอด or กะเพรา.
_Avoid_: dish, type, menu category

**Delivery time**:
Estimated minutes from order to arrival: the restaurant's prep time plus 3 minutes for each km to the user location.
_Avoid_: ETA, wait time

**User location**:
The point that distance and delivery time are measured from.
_Avoid_: my location, current position


## Search

**Query**:
The raw text a person types into the search bar.
_Avoid_: keyword, search term, prompt

**Intent**:
What the search understood from a query: the food type wanted and the unwanted food types.
_Avoid_: filters, parsed query, slots

**Unwanted food type**:
A food type the query says the person does not want, such as ไก่ทอด in "อะไรก็ได้ที่ไม่ใช่ไก่ทอด". A menu item with an unwanted food type is hidden, even when its other food types are wanted.
_Avoid_: excluded type, exception, negative filter

**Filter**:
A limit the person picks from fixed buttons in the page, not in the query: a highest price (ราคาไม่เกิน) or a longest delivery time (ส่งภายใน). A menu item over a filter is hidden, whatever its match confidence. The search reads no price or speed words from the query.
_Avoid_: budget, urgency, price cap

**Parser**:
The method that turns a query into an intent. There are two, and the person picks one in the page.
_Avoid_: extractor, NLU

**Regex parser**:
A parser that reads the query with fixed text patterns only.
_Avoid_: rule parser, local parser

**Jev parser**:
A parser that asks Jev typed questions about the query.
_Avoid_: AI parser, model parser

**Answer**:
A parser's reply to one of the two questions about a query (food type wanted, unwanted food type): the chosen option or options, and a probability for every option.
_Avoid_: prediction, output, slot

**Question confidence**:
Jev's probability for the answer it gave to one question about a query.
_Avoid_: parser confidence, certainty

**Match confidence**:
How sure the search is, from 0 to 1, that a menu item fits the intent. A restaurant's match confidence is that of its best menu item. Anything below 0.5 is not shown.
_Avoid_: score, relevance, probability

**Factor**:
One of the two parts of a menu item's match confidence, from 0 to 1: the type factor and the exclusion factor. Match confidence is their product.
_Avoid_: weight, sub-score

**Recommended restaurant**:
One of up to five restaurants with the highest match confidence for a query, shown beside the menu items.
_Avoid_: top restaurant, suggested shop

## Tuning

**Adjust point**:
A value that changes how the search behaves without changing its design, numbered from A1. A removed adjust point's number is not reused.
_Avoid_: knob, parameter, setting

**Planted case**:
A restaurant or menu item placed by hand in the seed data, with a known expected outcome for a given query.
_Avoid_: fixture, test row
