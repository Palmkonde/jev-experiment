# 12: How does the person check and score the summaries?

Type: grilling
Status: resolved
Blocked by: 11 (resolved)

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

Fix how the person checks and scores each **Review summary**, using [How do people score a review summary?](11-how-to-score-a-summary.md).

- The rubric: which criteria (faithfulness and coverage at least), what scale, what a score means.
- The procedure: whether model names are hidden and the order shuffled, how many restaurants are scored for every candidate, and whether the chosen method's summaries are scored for all 20 before the restaurant page shows them.
- What one person's score can claim, and the agreement check that goes with it (such as re-scoring a sample after some days).
- Where the score is saved and shown: on the report page next to each summary.
- What the restaurant page shows when the check fails, and when a restaurant has too few reviews for a summary (the look is ticket [What should the review section of the restaurant page look like?](05-review-section-look.md)).

## Settled before this ticket

From [What does "really small model" mean, and which candidates are tried?](09-small-model.md): the person scores every summary. The score decides alongside the two floors (a template and extractive sentences). The bullet count (1 to 5) and whether the Thai reads naturally are recorded too.

## Answer

Settled with the person on 2026-12-09. A worked example with diagrams is in `docs/issues/review-sentiment/assets/12-scoring-explained.md`.

**Rubric.** Each bullet gets one label: supported, partly supported, or not supported by the reviews. Each summary gets a tick for every **Main point** (present or absent) and one fluency score (natural, odd, broken). The bullet count is recorded automatically. There is no separate sentiment criterion: a bullet with the wrong direction is "not supported", and a main point is present only if the direction matches.

**Main points.** A script derives them from the Answer key before any summary exists. An aspect needs at least 3 mentions; its direction is the polarity that at least two thirds of the mentions share, otherwise "opinions split". The list is frozen once a summary has been seen. The method is the researcher's idea, not a published one, and the report says so. Term **Main point** added to the glossary.

**Procedure.** One restaurant per sitting. The person sees the reviews and the 8 summaries (6 models and 2 floors) as letters, with method names hidden and a new shuffle for each restaurant; the restaurant order is shuffled too. A written guide gives one good and one bad example per label. Two trial restaurants are scored first to write the guide, then re-scored under the final guide; trial scores are not reported.

**Scope.** Stage 1: all 8 methods on 8 restaurants (64 summaries), including the planted text cases and the 3-review restaurant. Stage 2: only the chosen method on the other 12 restaurants, done before the restaurant page may show summaries, so every summary the page shows has been scored. The script generates all 160 summaries; the person scores about 92 (16 trial, 64, 12).

**What one person's score claims.** The report says plainly that a score is one person's reading of these invented reviews. The person has little time, so the planned self re-score after 3 days is dropped. A friend's check is optional and nothing waits for it: a friend who reads Thai scores the same random 20% of stage 1 (about 13 summaries) with the same guide and names hidden, and the report gives percent agreement on bullet labels and on main-point ticks. With no friend, no agreement number is reported and the report says the check was not run.

**Choosing the method.** A method with more than 1 "not supported" bullet across the 8 restaurants is out. Among the rest, the most main points present wins; fluency, then speed, break ties. A gap under 2 main points over the 8 restaurants is a tie, and the faster method wins, using the timing run from [What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md). If no model has more main points present than the better floor, the report says no model beat the floors.

**Saved and shown.** A scoring page in the web app writes the scores to a local JSON file beside the saved summaries. The report page reads it, reveals the method names only after all scores are saved, and shows each summary's bullet labels, main-point ticks and fluency, with one table per method that includes both floors.

**What the restaurant page shows.** A restaurant with fewer than 5 reviews shows no summary box (the 3-review restaurant tests this). A summary with a "not supported" bullet or "broken" fluency is hidden, with no fallback to another method; "partly supported" is allowed. If more than 3 of the 20 restaurants fail, the chosen method is rejected and the page shows no summaries. The look of the empty state belongs to [What should the review section of the restaurant page look like?](05-review-section-look.md).
