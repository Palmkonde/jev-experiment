# 04: What reviews and reviewers does the seed hold, and what does the answer key say?

Type: grilling
Status: resolved
Blocked by: 02

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

Settle the shape of the invented review data and its answer key.

- **Size.** At least 7 reviews for each of the 20 restaurants in `intent-search/seed/restaurants.jsonl`. How many **Reviewers**, and how many reviews each?
- **Planted reviewer patterns.** At least a reviewer who gives 1 star to every restaurant, and a restaurant that really is bad (low stars from many different reviewers). What other patterns: a reviewer who gives 5 stars to everything, a restaurant with one angry 1-star reviewer among good ones?
- **Planted text cases.** Negation, sarcasm, slang, Thai mixed with English, stars that disagree with the text, two aspects with opposite polarity, no opinion at all. How many of each?
- **Fields.** For a review: id, restaurant, reviewer, stars, text. Anything else, such as a date?
- **The answer key.** The overall polarity and one polarity per aspect (or not mentioned), written by the person before any model sees the text. Does the key also say, for a reviewer or a restaurant, whether the pattern is "habit" or "really bad"?
- **What the page does about a serial 1-star reviewer.** Show the reviewer, flag them, count their reviews less, or nothing? Use what [How do other apps tell a harsh reviewer from a bad restaurant?](02-harsh-reviewer-vs-bad-restaurant.md) found.
- **Who writes what.** Claude drafts the reviews, the person writes the key.
- **Who checks the key.** One person writes the key, so scores mean "agrees with this person" ([What is the baseline of sentiment analysis, and how is it judged?](03-baseline.md)). Decide the check: a second person labels 30 to 50 reviews with every class and every planted case type present (raw agreement and kappa, per field, with counts), or the same person relabels after a gap (self-consistency, a weaker check). See section A4 of `research/reviews/baseline-scoring-and-public-thai-sets.md`.

## Answer

Settled with the person on 2026-12-09. Builds on [How do other apps tell a harsh reviewer from a bad restaurant?](02-harsh-reviewer-vs-bad-restaurant.md) and [What is the baseline of sentiment analysis, and how is it judged?](03-baseline.md). Glossary: **Reviewer flag** added, **Planted case** widened to cover patterns, in `intent-search/GLOSSARY.md`.

**Size and fields**

- 155 reviews from 32 reviewers. 19 restaurants have 8 reviews and one has 3 (the sparse restaurant below). Each reviewer is on 3 to 12 restaurants, so every reviewer id spans several restaurants.
- A review holds `id`, `restaurant_id`, `reviewer_id`, `stars`, `text` and `posted_on` (a date). Reviewers are a separate list with `id` and an invented Thai display name. No owner reply, photos or order data.

**Planted text cases.** Seven types with 6 reviews each (42 in all), one type per review: negation, sarcasm, slang, Thai mixed with English, stars that disagree with the text, two aspects with opposite polarity, no opinion at all. The other reviews are ordinary text.

**Planted patterns.** Each sits on its own restaurant or reviewer.

1. Serial 1-star reviewer: 1 star on 10 restaurants, including the bad one.
2. Serial 5-star reviewer: 5 stars on 10 restaurants.
3. Really bad restaurant: 8 of 8 reviews at 1 or 2 stars, from 8 different reviewers who give ordinary stars elsewhere.
4. Good restaurant with one angry 1-star reviewer (not the serial one); the other 7 reviews are 4 or 5 stars.
5. Split restaurant: 4 reviews at 5 stars and 4 at 1 star.
6. Boosted restaurant: 3 reviewers each give 5 stars and review only this restaurant. Known limit: cross-restaurant history cannot flag them.
7. Restaurant that improved: the oldest 4 reviews are 1 to 2 stars, the newest 4 are 4 to 5 stars, by `posted_on`.
8. Mildly harsh reviewer: 2 stars on 10 restaurants. Known limit: not an extreme star, so not flagged.
9. Sparse restaurant: 3 reviews, to test the "too few reviews" state.

All other reviewers give ordinary mixed stars.

**Balance.** Overall polarity about 45% positive, 25% negative, 15% neutral, 15% mixed. Each of the five aspects is mentioned in at least 30 reviews, with positive and negative each at least 10 times per aspect. Neutral and mixed per aspect may fall under 10 and carry the "fewer than about 10" note from the baseline ticket.

**Who writes what.** Claude drafts stars and text, plus a separate file listing each review's planted case type, and records no polarity. The person labels every review from stars and text only, blind to the case type, before any model sees the text.

**The answer key.**

- One row per review: the overall polarity, one polarity per aspect (or not mentioned), and the planted case type.
- A separate pattern list marks which reviewers are "habit" and which restaurants are "really bad", across all nine patterns. It only checks the page's behaviour. No labeller sees it and it is not a sentiment label.
- A one-page labelling guide is fixed before labelling starts: "mixed" overall means one clearly positive and one clearly negative point, and a plain "okay" is neutral; when stars disagree with the text, the text decides; sarcasm is labelled by what it means; an aspect is "mentioned" only when the text says something about it.

**Who checks the key.** A second person labels 40 reviews, drawn so every overall class and every planted case type is present, and the spec reports raw agreement and kappa per field with counts. If nobody is free, the person relabels the same 40 after at least 3 days, and the spec says plainly that this is the weaker self-consistency check.

**What the page does about a serial 1-star reviewer.** Every review stays in the plain average and none is dropped silently. Each review shows a reviewer line (their review count and average stars). A reviewer with 5 or more reviews, all with the same extreme star, gets the Reviewer flag chip. No shrunk average is shown: search ordering does not use it and it adds a second number to explain. Where the line and chip sit is decided in [What should the review section of the restaurant page look like?](05-review-section-look.md).

**For the spec to carry.** After the build, update `intent-search/PIPELINE.md` §8 "Data" and "Data rules" with the review tables and the planted review cases.
