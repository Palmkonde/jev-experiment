# 02: How do other apps tell a harsh reviewer from a bad restaurant?

Type: research
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

One **Reviewer** gives 1 star to every restaurant. Another restaurant gets 1 star from many different reviewers. The first is probably a habit of the reviewer; the second is probably a bad restaurant. What published methods or app features separate the two, and what data does each one need?

Look at least at:

- Averages that resist a few extreme ratings: a Bayesian or shrunk average, a trimmed mean, a minimum review count.
- Ratings corrected for the reviewer's own habit, such as subtracting a reviewer's average.
- Checks that the reviewer really ordered ("verified purchase" and similar).
- Review filtering or "not recommended" systems (Yelp's is the best-known) and what they say they use.
- What Thai apps (Wongnai, LINE MAN, Grab, foodpanda) say about handling fake or extreme reviews.

Mark each finding *verified* (the owner's page was read), *partial* or *unverified*. Prefer first-party sources. For each method say what it needs: only the stars, the text, the reviewer's other reviews, or order data. The mock-up has stars, text and a reviewer id, and no order data.

Save the findings as `research/reviews/harsh-reviewer-vs-bad-restaurant.md`.

## Answer

Written up in `research/reviews/harsh-reviewer-vs-bad-restaurant.md` on the branch `research/harsh-reviewer-vs-bad-restaurant` (commit `bc6ad52`, pushed, no pull request). Research date 2026-12-09. The ticket was resolved by a subagent; the top of the note was read to check it.

- The two cases look the same on one restaurant page. They differ only across restaurants, so telling them apart needs each reviewer's other stars. The mock-up has a reviewer id and stars, so it can, but only if each reviewer id appears on several restaurants.
- Shrunk averages, medians and minimum review counts (IMDb, Just Eat, Yandex Eats) fix small samples only. They do not separate a harsh reviewer from a bad restaurant. They need only stars.
- The standard fix for a reviewer's habit is a per-reviewer offset (user bias in recommender systems). FairJudge (2017) is the closest published match: it scores reviewer fairness and restaurant quality together. The note read only parts of these papers.
- Yelp and Wongnai both filter low-credibility reviews out of the star average, and both name the reviewer's history as a signal. Neither publishes a formula. Wongnai's post is from 2016.
- Verified purchase needs order data, so it cannot be used in the mock-up.
- Gaps: nothing first-party from LINE MAN, foodpanda Thailand or ShopeeFood; no app shows reviewer-adjusted stars; nothing tested on Thai delivery data.
- The note's recommendation, for [What reviews and reviewers does the seed hold, and what does the answer key say?](04-review-data.md) and the look ticket to weigh: show the plain average beside a shrunk average, show per-reviewer count, mean and spread, flag a reviewer who gave the same extreme star on every review, and never drop reviews silently.
