# Map: Reviews, sentiment analysis and a review summary

Label: wayfinder:map

## Destination

`docs/issues/review-sentiment/spec.md`: a spec of reviews in `intent-search`, with no decision left open, ready to cut into implementation tickets. Each restaurant has reviews (stars and Thai text). Each review gets a polarity, overall and per aspect. The restaurant page shows the reviews, the counts and a review summary. The spec includes at least a **baseline of sentiment analysis**: the simple methods any model has to beat, and how they are scored against an answer key.

## Notes

**Domain.** The intent search proof of concept. Terms follow `intent-search/GLOSSARY.md`. Review, Reviewer, Aspect, Polarity and Review summary were added while charting. "Comment" is not used: `comment-moderation/` uses it for another thing. The aspect is called delivery speed, not delivery time, because **Delivery time** is already the estimated minutes.

**Where the idea comes from.** The person's supervisor asked for a mock-up of sentiment analysis. The person asked for a "really small model" for the summary, with p95 under 500 ms.

**Read before any ticket.** `intent-search/GLOSSARY.md`, `research/delivery-sentiment-analysis.md` (how apps label reviews, how to check labels, Jev's question types, models on the market) and `research/small-model-review-summary.md` (small models, latency math, how to measure p95, questions for the supervisor). Both were written on 2026-12-08. Their file paths for `intent-search` are out of date: the app is now Next.js and TypeScript (`src/lib/jev.ts`, `src/server/`, `src/app/api/`, `src/components/restaurantPage.tsx`). The second note works out what fits in **200 ms**; the target here is **500 ms**, and its feasibility table has not been redone for that.

**Skills.** Grilling tickets: call the Skill tool for `grilling` and `domain-modeling`. Prototype tickets: `prototype`. Research tickets: `research`, with findings saved under `research/` like the existing notes. The baseline is the person's wording: the map covers at least a baseline, so every ticket that touches labelling keeps the baseline in view.

**Settled while charting.**

- A **Review** is stars (1 to 5) plus written Thai text about one restaurant, written by a **Reviewer**.
- Sentiment means an overall polarity (positive, neutral, negative, mixed) and a polarity for each of five aspects (taste, delivery speed, packaging, price, rider, each possibly not mentioned), counted per restaurant.
- Reviews show on the restaurant page: the review list, stars, label chips, aspect counts and the summary. A search result card shows only the average stars and the review count. Search ordering does not change.
- The reviews are invented. Claude drafts at least 7 per restaurant (20 restaurants, so at least 140), including planted cases: negation, sarcasm, slang, Thai mixed with English, stars that disagree with the text, two aspects with opposite polarity, and no opinion at all. The person writes the answer key for every review before any model labels it. The page says the reviews are invented.
- The data must also let the page tell apart a reviewer who gives 1 star to every restaurant from a restaurant that really is bad. So reviews carry a reviewer, and the seed plants both patterns.
- The person wants to see what review sections look like in other apps before deciding the look.
- Whether the summary is written ahead of time or at page view, and what the 500 ms measures, are not settled. They are a ticket.

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [How do other apps tell a harsh reviewer from a bad restaurant?](issues/02-harsh-reviewer-vs-bad-restaurant.md): only by comparing a reviewer's stars across restaurants (needs reviewer ids that span several restaurants); shrunk averages and medians fix small samples only; no app publishes a formula; verified purchase needs order data the mock-up lacks. Note on branch `research/harsh-reviewer-vs-bad-restaurant`.
- [What do review sections look like in other apps?](issues/01-review-sections-in-other-apps.md): Wongnai (which LINE MAN reuses) shows an average with counts, no histogram, a sort bar and rich cards with a reviewer history and owner reply; Uber Eats shows no public list; only Google has topic chips and a labelled AI summary. No Thai delivery app's own screen was seen (text reader only), so screenshots are a separate task. Note on branch `research/review-sections-in-food-apps`.
- [What is the baseline of sentiment analysis, and how is it judged?](issues/03-baseline.md): floor = majority class, stars only, Thai word list with negation rules; scored per class over the whole set (macro-F1, aspect "mentioned" apart from polarity, counts, planted cases in their own table); beaten = paired-bootstrap 95% interval of the macro-F1 difference from the strongest floor above zero; measured in the build, not in this map; wisesight run after as an overall-polarity sanity check, not a gate. Note on branch `research/baseline-scoring-and-public-thai-sets`.

## Not yet specified

- **Timing a small model's summary.** Which small model, on which machine, with what prompt length, and the p95 method. It hangs on [What does the 500 ms p95 measure, and where is the summary written?](issues/06-latency-target.md) and [What does "really small model" mean?](issues/09-small-model.md).
- **Checking summaries.** How a person checks that a summary says only what the reviews say, what shows when the check fails, and what shows when a restaurant has too few reviews.
- **Review text leaving our servers.** Whether review text may go to Jev or another hosted model. It hangs on the supervisor's answer in [Ask the supervisor](issues/07-ask-supervisor.md).
- **Storage and API.** The review table, seed file and API route. It hangs on the data and look tickets.
- **Writing the spec.** Graduates once the tickets above are closed.

## Out of scope

- Ranking or ordering search results by sentiment. Settled while charting: search does not change.
