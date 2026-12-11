# 01: What do review sections look like in other apps?

Type: research
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

In food delivery and restaurant apps, what does the review part of a restaurant page actually look like? Cover Thai apps first (LINE MAN, Wongnai, foodpanda, ShopeeFood, Grab) and then any other well-documented one (Google Maps, Uber Eats).

For each app, record from screenshots or the vendor's own pages:

- Where reviews sit on the restaurant page, and how much room they get.
- The stars summary: average, count, a histogram or not.
- What one review card holds: stars, text, date, reviewer name or picture, photos, an owner reply, a helpful button.
- Sorting and filtering of reviews.
- Topic or aspect chips, and any label that shows sentiment.
- An AI review summary: where it sits, how it is worded, whether it is marked as AI.
- What shows when a restaurant has no reviews or only a few.
- Anything shown about the reviewer, such as how many reviews they wrote.

`research/reviews/delivery-sentiment-analysis.md` section 1 already says how apps label and summarise reviews. This ticket is about how it looks to a customer, so do not repeat that section. Mark each finding *verified* (a page or screenshot was read), *partial* or *unverified*. Say what could not be seen, such as screens behind a login.

Save the findings as `research/reviews/review-sections-in-food-apps.md`.

## Answer

Written up in `research/reviews/review-sections-in-food-apps.md` on the branch `research/review-sections-in-food-apps` (commit `63d5109`, pushed, no pull request). Research date 2026-12-09. The ticket was resolved by a subagent; the top of the note was read to check it. The subagent read page text with a text reader and saw no rendered screen and no screenshot of any app.

- **Wongnai** (web; LINE MAN reuses Wongnai reviews) is the only Thai source that gave a real page. Reviews sit mid-page, after the menu and the owner message: an average with "N ratings (M reviews)", no histogram, a sort bar (default "Popular"), then long cards. A card holds reviewer name, avatar, follower / review / photo counts, an identity-verified badge, date, view count, title, text, up to 3 photos, owner reply, and like / comment / share. Reviews the system doubts are collapsed behind a notice. A restaurant with no reviews still shows a "write a review" button and no cards. This was one small restaurant, and three tiny ones in all.
- **Uber Eats** shows customers no review list: only an average (last 91 days, at least 10 ratings, from the Ireland page).
- **Google Maps** is the only one with tappable topic chips, which may carry a sentiment. Its AI summary is marked "Summarized with Gemini." Details are partly third-party.
- No app that could be read shows a star histogram on the restaurant page.
- **Gap that matters:** no Thai delivery app's own review screen was seen (LINE MAN, foodpanda and ShopeeFood are unverified; Grab Thailand is prose only). App Store screenshots were blank placeholders, and foodpanda and DoorDash pages returned 403. The note says phone screenshots are needed. That became [Collect screenshots of review screens in Thai delivery apps](10-collect-app-screenshots.md).
