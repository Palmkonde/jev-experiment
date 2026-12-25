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
The kind of food a menu item is, from a fixed list, such as ไก่ทอด or กะเพรา. Some food types hold two foods, such as เบอร์เกอร์/พิซซ่า: wanting either food counts for the whole food type, and so does not wanting it after the Regex parser: there "ไม่ใช่พิซซ่า" also hides burgers.
_Avoid_: dish, type, menu category

**Tag**:
A word from the tag list that says something about a menu item its food type does not, such as ทอด, เผ็ด or กุ้ง. A menu item can have several tags, or none. Not a category: restaurants have categories, menu items have tags.
_Avoid_: label, attribute, keyword

**Tag list**:
Every tag that exists. It starts as the starter tags, and a tag an owner adds for the first time stays in it from then on.
_Avoid_: tag vocabulary, taxonomy

**Tag meaning**:
A few words beside a tag whose word alone is ambiguous, such as เนื้อวัว for เนื้อ, sent to Jev with the tag so it reads the tag as meant. Most tags have none.
_Avoid_: tag description, tag hint, gloss

**Starter tag**:
A tag that is in the tag list from the start, before any owner adds one.
_Avoid_: default tag, seed tag

**Owner**:
The person who adds a restaurant and its menu items to the platform, and picks each menu item's tags.
_Avoid_: merchant, partner, seller

**Tag probability**:
Jev's probability, from 0 to 1, that a menu item, given by its name only, has a tag.
_Avoid_: tag score, similarity, confidence

**Suggested tag**:
A tag Jev proposes for a menu item. Suggested tags are listed by tag probability, highest first, for an owner to keep or drop. No cut decides for the owner.
_Avoid_: auto tag, predicted tag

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
What the search understood from a query: the wanted food types, and what the person does not want. The Regex parser also reads wanted tags, and reads what is not wanted as unwanted food types and unwanted tags; the Jev parser keeps it as the text inside negation and asks an unwanted question about each menu item.
_Avoid_: filters, parsed query, slots

**Wanted food type**:
A food type the query says the person wants, such as ไก่ทอด in "อยากกินไก่ทอด". A query can want several, or none: then every food type is wanted.
_Avoid_: target type, positive filter

**Unwanted food type**:
A food type the query says the person does not want, such as ไก่ทอด in "อะไรก็ได้ที่ไม่ใช่ไก่ทอด". A menu item with an unwanted food type is hidden, even when its other food types are wanted. Only the Regex parser reads unwanted food types, so it cannot reject part of a food type: "ของหวานไม่เอาบิงซู" both wants and rejects ของหวาน.
_Avoid_: excluded type, exception, negative filter

**Wanted tag**:
A tag named in the text outside negation, such as กุ้ง in "ข้าวผัดกุ้ง". A tag word that is part of a food type named in the same text does not count: "ไก่ทอด" wants the food type ไก่ทอด, not the tags ไก่ and ทอด.
_Avoid_: tag filter, positive tag

**Unwanted tag**:
A tag named in the text inside negation, such as ทอด in "อะไรก็ได้ที่ไม่ใช่ของทอด". A menu item with an unwanted tag is rejected, as one with an unwanted food type is.
_Avoid_: excluded tag, negative tag

**Unwanted question**:
A Jev yes/no question asking whether a menu item, given by its name and tags, is a food that the text inside negation names, such as บิงซูมะม่วง for "ของหวานไม่เอาบิงซู". Asked only after the Jev parser, and only when the query has text inside negation. Menu items with the same name and tags share one unwanted question.
_Avoid_: exclusion question, negative question

**Unwanted probability**:
Jev's probability, from 0 to 1, from the unwanted question, that a menu item is a food the person does not want. Over the cut, the menu item is hidden.
_Avoid_: exclusion score, P(unwanted)

**Negation word**:
A word in a query, such as ไม่เอา or ไม่ใช่, that marks the foods named after it as unwanted food types. ไม่ on its own is not one: ไม่รีบ and ไม่ซ่า reject no food. ไม่ directly before a tag is one, and its negation scope is that tag alone: "ไก่ทอดไม่เผ็ด" does not want เผ็ด.
_Avoid_: negator, cue, negative word

**Negation scope**:
The part of a query that one negation word covers. Foods named inside a negation scope are unwanted food types; foods named outside every negation scope are wanted food types.
_Avoid_: clause, negated span, exclusion phrase

**Scope-ending word**:
A word in a query, such as เอา or ขอ, that ends the negation scope before it. It counts only as a whole word: the ขอ at the start of ของหวาน is not one.
_Avoid_: terminator, stop word, closing word

**Text outside negation**:
The part of a query that no negation scope covers, scope-ending words included. Wanted food types are read from it.
_Avoid_: positive text, wanted query, remainder

**Text inside negation**:
The part of a query that the negation scopes cover, without the negation words. Unwanted food types are read from it.
_Avoid_: negative text, unwanted query, negated span

**Filter**:
A limit the person picks from fixed buttons in the page, not in the query: a highest price (ราคาไม่เกิน) or a longest delivery time (ส่งภายใน). A menu item over a filter is hidden, whatever its match confidence. The search reads no price or speed words from the query.
_Avoid_: budget, urgency, price cap

**Parser**:
The method that turns a query into an intent. There are two, and the person picks one in the page. On the restaurant page, the parser also decides how top-ups are ordered.
_Avoid_: extractor, NLU

**Regex parser**:
A parser that reads the query with fixed text patterns only.
_Avoid_: rule parser, local parser

**Jev parser**:
A parser that asks Jev typed questions about the query.
_Avoid_: AI parser, model parser

**Answer**:
A parser's reply to a question about a query: the chosen option or options, and a probability for every option. Both parsers answer which food types are wanted; only the Regex parser also answers which are unwanted. The Jev parser asks its question as one yes/no question per food type, so several food types can be chosen.
_Avoid_: prediction, output, slot

**Match confidence**:
After the Regex parser, how well a menu item fits the intent: 1 when it fits, 0.5 when it has only some of the wanted tags, 0 when it does not fit. A restaurant's match confidence is that of its best menu item. Anything below 0.5 is not shown. The Jev parser has none: a menu item is shown when it has a wanted food type and its unwanted probability is not over the cut.
_Avoid_: score, relevance, probability

**Factor**:
One of the three parts of a menu item's match confidence after the Regex parser: the type factor (0 or 1), the tag factor (1 with every wanted tag, 0.5 with some, 0 with none, 1 when no tag is wanted) and the exclusion factor (0 with an unwanted food type or tag, else 1). Match confidence is their product.
_Avoid_: weight, sub-score

**Relatedness question**:
A yes/no question to Jev, or to another typed-decision model under test, asking whether a menu item, given by its name and tags, is related to the query. Menu items with the same name and tags share one relatedness question.
_Avoid_: similarity question, match question

**Relatedness**:
The probability, from 0 to 1, that Jev or another typed-decision model under test gives in answer to the relatedness question, that a menu item is related to the query. After the Jev parser, menu items are sorted by it first. It hides nothing.
_Avoid_: P(match), similarity, relevance, score

**Retrieve and rerank**:
A way to order menu items in two steps: a first model picks a **Shortlist** from the whole menu, then a second model orders only that shortlist. Each pair is named in the order the models run: BGE-M3 + Jev means BGE-M3 first, then Jev. The two models' scores are not added together.
_Avoid_: combined, hybrid (that merges two rankings), two-step

**Shortlist**:
The menu items the first model of a **Retrieve and rerank** passes to the second. It can be any size smaller than the whole menu. A menu item left out of it never reaches the second model.
_Avoid_: candidates, top 20 (that is one size)

**Recommended restaurant**:
One of up to five restaurants with the highest match confidence for a query, shown beside the menu items. After the Jev parser, they follow the order of their best menu items instead, so they are ranked by relatedness first and the first one sells the first menu item.
_Avoid_: top restaurant, suggested shop

**Hidden menu item**:
A menu item the page does not show. In search results: over a filter, or after the Regex parser a match confidence below 0.5, or after the Jev parser no wanted food type or an unwanted probability over the cut. On the restaurant page: a menu item not in the basket that the query rejects, an unwanted food type after the Regex parser or an unwanted probability over the cut after the Jev parser; the Jev parser asks the unwanted probability only once the basket is not empty, so with an empty basket it hides nothing there. Both lists show hidden menu items below the shown ones, greyed, only with "แสดงที่ซ่อน" on, with the same values as a shown card and no reason: the values say why. A hidden menu item can still be put in the basket.
_Avoid_: excluded item, filtered-out item, rejected item

## Restaurant page

**Restaurant page**:
The view of one restaurant's menu items, the basket and its reviews. It opens from a menu item card, or from a recommended restaurant card with that restaurant's best menu item.
_Avoid_: shop page, store page, restaurant detail

**Basket**:
The menu items a person has picked from one restaurant, each at most once. It starts with the menu item that opened the restaurant page. Opening another restaurant drops it and starts a new one. Opening the same restaurant again keeps it and adds the menu item that opened it, if it is not there.
_Avoid_: cart, order

**Minimum spend**:
The least basket total a restaurant accepts.
_Avoid_: budget, minimum order, min order

**Goes-with question**:
A Jev yes/no question asking whether a person who ordered the basket's menu items would likely add one more menu item to eat with them.
_Avoid_: pairing question, relatedness question, similarity question

**Goes-with probability**:
Jev's probability, from 0 to 1, from the goes-with question, that a menu item goes with the basket.
_Avoid_: relatedness, pairing score, score

**Top-up**:
A set of menu items, none already in the basket and none the query rejects (an unwanted food type after the Regex parser, an unwanted probability over the cut after the Jev parser), whose prices bring the basket total to at least the minimum spend. The set is minimal: removing any one of them leaves the total below it. The page labels top-ups แนะนำ, but they are not recommended restaurants.
_Avoid_: recommendation, recommended menu item, suggestion, add-on

## Reviews

**Review**:
A **Reviewer**'s star rating, from 1 to 5, with written Thai text, about one **Restaurant**. A restaurant has many reviews.
_Avoid_: comment, feedback, rating (for the stars and text together)

**Reviewer**:
The person who wrote a **Review**. One reviewer can review many restaurants.
_Avoid_: customer, user, rater

**Aspect**:
One topic a **Review** can speak about, from a fixed list: taste, delivery speed, packaging, price, portion and order accuracy. Portion is how much food came, and order accuracy is whether it matches what was ordered. Delivery speed is how fast the order really came, not the estimated **Delivery time**.
_Avoid_: topic, feature, category (that is a restaurant's)

**Polarity**:
How a **Review** feels: positive, neutral, negative or mixed. A review has one overall polarity, and one for each **Aspect** it speaks about. An aspect it does not speak about has none.
_Avoid_: sentiment (for the label itself), mood, score

**Reviewer flag**:
A mark on a **Review** whose **Reviewer** has 5 or more reviews, all with the same extreme star (1 or 5). It tells a reader the stars are probably the reviewer's habit. It never removes the review from the restaurant's average, and a reviewer with a mild habit such as always 2 stars is not flagged.
_Avoid_: warning, spam mark, trust score

**Review summary**:
A short Thai text saying what a **Restaurant**'s reviews mostly say.
_Avoid_: digest, TL;DR, overview

**Main point**:
What most of a **Restaurant**'s reviews agree on about one **Aspect**, worked out from the **Answer key** before any **Review summary** is written: an aspect that at least 3 reviews mention, with the **Polarity** that at least two thirds of those mentions share, or "opinions split" when none does. A summary covers a main point only if its direction matches.
_Avoid_: key point, highlight, topic

**Labeller**:
A method that gives a **Review** its overall **Polarity** and one polarity for each **Aspect**, such as Jev, a word list or a model. A person's labels are the **Answer key**, not a labeller's. A review is not a **Query**, so a labeller is not a **Parser**. The same model with a different prompt is a different labeller: Typhoon asked one question at a time and Typhoon asked all 7 at once are two.
_Avoid_: parser (for reviews), classifier, annotator

**Default labeller**:
The **Labeller** to use for Thai review sentiment unless a reason says otherwise. It must beat the **Baseline**; where several do and none is clearly better than the best, the cheaper and then the faster one is chosen. Not a "base model": that means a pretrained model before fine-tuning.
_Avoid_: base model, best labeller, winner

**Hand label**:
A person's label for one field of a **Review** (the overall **Polarity** or one **Aspect**) that the **Labeller**'s top probability left under the cut. The page shows it in place of the labeller's label, marked "ตรวจโดยคน", and counts it apart. The labeller's own label is kept beside it, never overwritten.
_Avoid_: manual label, override, correction

## Tuning

**Adjust point**:
A value that changes how the search or the restaurant page behaves without changing its design, numbered from A1. A removed adjust point's number is not reused.
_Avoid_: knob, parameter, setting

**Planted case**:
A query, basket or review with a known expected outcome, over restaurants or menu items placed by hand in the seed data or already in it. A planted review is one written to be hard on purpose, such as with negation or sarcasm, or one whose stars disagree with its text. The second kind is no harder for a **Labeller**, which reads only the text: it shows where the stars alone mislead. A planted pattern is the same for a reviewer or a restaurant: a set of reviews placed to look like a habit (a reviewer who gives 1 star everywhere) or a real fault (a restaurant that many reviewers rate low).
_Avoid_: fixture, test row, benchmark query

**Base query**:
A planted case's query that has query variants.
_Avoid_: original query, canonical query, seed query

**Query variant**:
Another way of typing a base query's want, such as with a typo, in English or in romanized Thai. It shares the base query's answer key.
_Avoid_: paraphrase (it covers only rewording), noisy query, augmentation

**Run-to-run variation**:
Different answers from one model to the same request on different runs. It is not what query variants test.
_Avoid_: randomness, noise, variance

**Query type**:
The kind of want a base query expresses, such as an ingredient or a situation.
_Avoid_: category (that is a restaurant's), slice

**Answer key**:
A planted case's expected outcome, written by hand: which menu items the query must show, which it must hide, and which may go either way and are not scored. It is written from what the query asks, never from the menu items' tags. Where menu items are only ordered, never hidden, must show means ordered ahead of the ones it must hide. For a review it is the overall **Polarity** and one polarity per **Aspect** (or not mentioned), written by hand before any method labels the text. It is one person's judgement: a score against it means "agrees with this person".
_Avoid_: gold set, ground truth, expected list

**Baseline**:
The simple methods a labeller has to beat, scored against the **Answer key**: always the most common polarity, the stars alone, and a Thai word list with negation rules. A labeller beats the baseline only when its macro-F1 is clearly above that of the strongest of them.
_Avoid_: benchmark, control

**Floor**:
One simple method that needs no model, scored so that a method that does has something to beat. The **Baseline** is made of three floors, and a **Labeller** is compared with the strongest, the one with the highest macro-F1 in that table.
_Avoid_: baseline (for one floor alone)
