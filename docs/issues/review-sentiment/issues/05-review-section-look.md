# 05: What should the review section of the restaurant page look like?

Type: prototype
Status: resolved
Blocked by: 01, 10

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

Using what other apps do ([What do review sections look like in other apps?](01-review-sections-in-other-apps.md)), prototype the review section of the restaurant page and decide:

- Where it sits next to the menu list and the basket.
- The stars summary: the average, the count, a histogram or not.
- One review card: stars, text, reviewer, the overall polarity chip and the aspect chips.
- The counts per aspect, such as "รสชาติ: 12 ดี / 2 แย่".
- The review summary box, and how it is marked.
- A review that stars and text disagree on, and a low-confidence label.
- What shows with few reviews or none.
- A mark for a reviewer who rates everything low, if the data ticket keeps one.

The prototype is throwaway. Link it from the answer.

## Answer

Settled with the person on 2026-12-09 after three layouts were tried (screenshots of Thai delivery apps were skipped, see [Collect screenshots of review screens in Thai delivery apps](10-collect-app-screenshots.md)). The prototype is on the local branch `prototype/review-section-look` (commits `317c477`, `c9aeaff`, `7106d4e`, `a52a94c`, not pushed, never merged). It lives in `intent-search/src/components/prototype-reviews/` and is mounted in `restaurantPage.tsx`; `?variant=A|B|C` and `?reviews=many|few|none|bad` switch it. Variant C won, with the changes below. A (everything under the menu) and B (tabs) lost.

**Where it sits.** A strip across the top of the restaurant page, under the name and above the menu and basket. The review list sits below the menu in the main column; the basket stays on the right and is not touched.

**The strip.** Average (one decimal), five stars, the review count, then the review summary box, then a graph of the count of reviews for each star, 5 down to 1, a bar plus the number. The star graph is the person's choice; no app read in [What do review sections look like in other apps?](01-review-sections-in-other-apps.md) shows one.

**The review summary box.** A purple box headed "✦ สรุปรีวิว" with "สรุปโดย AI จาก N รีวิว · อาจคลาดเคลื่อน" and the 1 to 5 bullets. It shows only with 5 or more reviews, the same floor as in [How does the person check and score the summaries?](12-checking-summaries.md).

**One review card** (long, as on Wongnai). Top line: reviewer name, their review count, their average stars, and the date. Second line: the stars, the overall polarity chip, then any of the three marks below. Then the text. Then one chip per aspect the review mentions, such as "รสชาติ ＋". Every polarity chip carries a sign and a word (＋ ดี, － แย่, ○ กลางๆ, ± ผสม), so colour is never the only cue.

- **Reviewer flag:** a dashed amber chip "⚑ ให้ 1 ดาวทุกร้าน (11 ร้าน)" on every card of that reviewer. The wording follows the star (a 5-star reviewer reads "ให้ 5 ดาวทุกร้าน"). Rule as in [What reviews and reviewers does the seed hold, and what does the answer key say?](04-review-data.md).
- **Label by hand:** a blue chip "ตรวจโดยคน" on a review whose label was under the cut ([Which method labels reviews in the mock-up?](08-labeller.md)).
- **Stars and text disagree:** a yellow chip "ดาวกับข้อความไม่ตรงกัน" when the stars are 4 or 5 on a negative text, or 1 or 2 on a positive one.

**Filter.** A button group "ทั้งหมด, 5 ★, 4 ★, 3 ★, 2 ★, 1 ★", each with its count; pressing the active star clears it. Reviews are always newest first; there is no sort.

**Few or no reviews.** No reviews: "ยังไม่มีรีวิว" in the strip, no list. Under 5: the strip still shows the average, the count and the star graph, but no summary box, only a short note that there are too few reviews to summarise. The prototype's note also said they are not counted by aspect; that part goes, see below.

**Invented data.** A note in the strip: "รีวิวทั้งหมดเป็นข้อมูลสมมติสำหรับต้นแบบนี้".

**Cut: counts per aspect.** The page shows no "รสชาติ: 12 ดี / 2 แย่" table or bars. The person did not need it (the table caption and its "อื่นๆ" column were also confusing). This changes the settled line in the map Notes. Aspects show only as chips on each card. The labels are still saved per aspect, so the report page and the baseline test can still count them. The search result card still shows only the average stars and the review count.

**For the spec to carry.** Rebuild the winner properly in `restaurantPage.tsx` and a review component, not from the prototype code; drop the prototype folder and the switcher from main. The prototype used fixed Thai strings and fake data; the real page reads the saved labels and summary.

