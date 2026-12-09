# 04: What reviews and reviewers does the seed hold, and what does the answer key say?

Type: grilling
Status: open
Blocked by: 02

Map: [Reviews, sentiment analysis and a review summary](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Settle the shape of the invented review data and its answer key.

- **Size.** At least 7 reviews for each of the 20 restaurants in `intent-search/seed/restaurants.jsonl`. How many **Reviewers**, and how many reviews each?
- **Planted reviewer patterns.** At least a reviewer who gives 1 star to every restaurant, and a restaurant that really is bad (low stars from many different reviewers). What other patterns: a reviewer who gives 5 stars to everything, a restaurant with one angry 1-star reviewer among good ones?
- **Planted text cases.** Negation, sarcasm, slang, Thai mixed with English, stars that disagree with the text, two aspects with opposite polarity, no opinion at all. How many of each?
- **Fields.** For a review: id, restaurant, reviewer, stars, text. Anything else, such as a date?
- **The answer key.** The overall polarity and one polarity per aspect (or not mentioned), written by the person before any model sees the text. Does the key also say, for a reviewer or a restaurant, whether the pattern is "habit" or "really bad"?
- **What the page does about a serial 1-star reviewer.** Show the reviewer, flag them, count their reviews less, or nothing? Use what [How do other apps tell a harsh reviewer from a bad restaurant?](02-harsh-reviewer-vs-bad-restaurant.md) found.
- **Who writes what.** Claude drafts the reviews, the person writes the key.
- **Who checks the key.** One person writes the key, so scores mean "agrees with this person" ([What is the baseline of sentiment analysis, and how is it judged?](03-baseline.md)). Decide the check: a second person labels 30 to 50 reviews with every class and every planted case type present (raw agreement and kappa, per field, with counts), or the same person relabels after a gap (self-consistency, a weaker check). See section A4 of `research/baseline-scoring-and-public-thai-sets.md`.
