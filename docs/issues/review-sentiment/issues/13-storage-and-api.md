# 13: How are the reviews, labels, summaries and scores stored, and how does the page read them?

Type: grilling
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

The data shape is settled in [What reviews and reviewers does the seed hold, and what does the answer key say?](04-review-data.md) and the page in [What should the review section of the restaurant page look like?](05-review-section-look.md). Settle the plumbing so the spec has no decision left here:

- The review and reviewer tables in `intent.db`, and how `seed/` and the `generate` / `rebuildDb` steps load them. Is the answer key a separate seed file the app never reads?
- The saved labels: Jev's label per review, the person's hand label for reviews under the cut ([Which method labels reviews in the mock-up?](08-labeller.md)), and the three-run check. Where do they live, and how does the page know a label is by hand?
- The saved summary file and the saved score file ([What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md), [How does the person check and score the summaries?](12-checking-summaries.md)): file names, JSON shape, who writes them.
- The API route or routes the restaurant page calls (the timed call is the one that returns a saved summary), and what the search result card needs for its average stars and review count.
- The reviewer flag: computed when the data is built or when the page asks.
- The report pages (labeller check, summary report with timings, scoring page): their routes, like `bge-m3-vs-jev`.
- The rebuild note: what to re-run when seed reviews or labels change.

## Answer

Settled with the person on 2026-12-09, in three rounds of questions, all accepted as recommended. Builds on [What reviews and reviewers does the seed hold, and what does the answer key say?](04-review-data.md), [What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md), [Which method labels reviews in the mock-up?](08-labeller.md) and [How does the person check and score the summaries?](12-checking-summaries.md). Glossary: **Hand label** added to `intent-search/GLOSSARY.md`.

**Why files.** `rebuildDb` (`src/server/db.ts`) drops and recreates every table on each server start and loads only seed files. So everything the page reads from `intent.db` comes from a file in git, and the offline jobs write files, not the database.

**Seed files (`intent-search/seed/`).**

- `reviews.jsonl`: one review per line, fields `id`, `restaurant_id`, `reviewer_id`, `stars`, `text`, `posted_on`.
- `reviewers.jsonl`: `id` and the invented Thai display name.
- `answer-key.jsonl`: per review, the overall polarity, the five aspects and the planted case type.
- `patterns.json`: which reviewers are "habit" and which restaurants are "really bad", across the nine patterns.
- `rebuildDb` never reads the key or the patterns. Only the tests and the report scripts do.
- `seed/generate.js` is unchanged: reviews are written by hand, not generated.
- `review-labels.json`: Jev's labels from the first of the 3 runs. Per review and per field (overall plus five aspects): the label and its top probability.
- `review-hand-labels.json`: the person's hand labels, keyed by review and field, edited by hand. It is a separate file so re-running the Jev job can never overwrite a hand label. A test fails if a hand label sits on a field that is not under the cut.
- `review-summaries.json`: the chosen method's surviving summaries only, written by `choose.js`.

**Offline folder (`intent-search/review-sentiment/`, like `bge-m3-vs-jev/`).** Scripts run with `node` (Node 22.18 or later); the extractive floor is Python.

- `label.js` writes the labels file and `label-runs.json` (runs 2 and 3 and each run's macro-F1, for the report page only). It labels all reviews and, per [Which method labels reviews in the mock-up?](08-labeller.md), saves nothing if any call fails.
- A script derives `main-points.json` from the answer key; it is frozen once a summary has been seen.
- `extractive.py` (its own `pyproject.toml`, run through `uv`) reads `seed/reviews.jsonl`, calls PyThaiNLP `summarize` per restaurant and writes `extractive.json`. No Python runs at page view.
- `summarise.js` writes `summaries.json`: 8 methods × 20 restaurants, with bullets, total ms, input tokens, output tokens and model version. It merges `extractive.json` and throws if that file is missing or stale. The template floor is built from the labels the page would show (Jev's label, or the hand label where one exists), not from the answer key. The model prompts get review text only.
- The scoring page writes `scores.json` through a local `POST`: bullet labels, main-point ticks, fluency, the shuffle order and trial flags.
- `choose.js` reads `scores.json`, applies the rules in [How does the person check and score the summaries?](12-checking-summaries.md) (under 5 reviews, an unsupported bullet, broken fluency, more than 3 of 20 failing) and writes `seed/review-summaries.json`. The page never decides what passes.
- The timing script and its raw JSON for the 500 ms measurement also live here, as set in [What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md).

**Tables in `intent.db`.** `rebuildDb` adds five, dropped and recreated like the others:

- `reviewer(id, name)`.
- `review(id, restaurant_id, reviewer_id, stars, text, posted_on)`, with foreign keys.
- `review_label(review_id, field, label, probability)`: one row per review and field, six fields, Jev's saved label only.
- `review_hand_label(review_id, field, label)`.
- `review_summary(restaurant_id, method, bullets, generated_on)`: `bullets` is JSON text, and the rows are only the chosen method's surviving summaries.

The API returns the hand label when one exists and sets `byHand: true`. Jev's label is never overwritten.

**Missing or wrong files.** `reviews.jsonl` and `reviewers.jsonl` are required. The labels, hand labels and summaries files are optional, so the app runs before any job has run: without labels the page shows reviews with no chips, and without a summary it shows no summary box. A file that exists must be whole. A labels file that misses any review or any of the six fields makes `rebuildDb` throw, with no partial labels. The same goes for a hand label or summary naming a review, field or restaurant that does not exist.

**Reviewer flag.** Computed when the page asks, in the reviews API, from the `review` table. A reviewer's line (review count, average stars) and the flag (5 or more reviews, all the same star of 1 or 5) are derived across all of their reviews at every restaurant. Nothing is stored.

**API.**

- `GET /api/reviews?restaurant=<id>`: the review list with the reviewer line, the flag, the labels and `byHand`, plus the average, the count and the count per star. The page does the 1 to 5 star filter in the browser.
- `GET /api/review-summary?restaurant=<id>`: the saved summary or `null`. This is the timed call: one table read and no other work.
- `GET /api/search`: each entry of `restaurants[]` gains `averageStars` and `reviewCount`, from one grouped query. The search card needs no extra request. The result comment in `src/lib/search.ts` and the types are updated with it.
- A local `POST /api/review-scores` for the scoring page.

**Report pages.** Server components over saved JSON, as `bge-m3-vs-jev` is, with code in `src/review-report/`, all localhost-only:

- `/review-sentiment/labels`: the labeller check, with the baseline test, the 3 runs and the list of reviews under the cut.
- `/review-sentiment/summaries`: the summary report, with the 8 methods, timings and scores; method names are revealed only after all scores are saved.
- `/review-sentiment/scoring`: the scoring page, a client page that saves through `POST /api/review-scores`.

**Stale saved files.** Each job writes a hash of its inputs into its output file: `label.js` the review texts; the main-points script the review texts and the key; `summarise.js` the review texts and the saved labels (with hand labels). A Vitest test fails when a hash no longer matches `reviews.jsonl` and names the step to re-run. Stars, dates and reviewer ids are not hashed, because no labeller or summary reads them.

**Tests (Vitest, in the style of `src/server/seed.test.ts`).** 155 reviews, 32 reviewers, 7 case types × 6, at least 3 reviews for each of 20 restaurants; every review has exactly one key row; each aspect mentioned in at least 30 reviews with positive and negative at least 10 times each; all nine planted patterns hold; the flag fires for the serial 1-star and 5-star reviewers and not for the boosted-restaurant reviewers or the mildly harsh one; API shapes on an in-memory `intent.db`; the hash checks; the hand-label check.

**Rebuild note (the spec carries this).**

- Review text edited or added: `label.js` (all reviews, 3 runs), then hand-label the new low-confidence fields, then `summarise.js`, then re-score the changed restaurants, then `choose.js`, then restart.
- Pinned labeller model changed: the same chain from `label.js` on, because the template floor reads the labels.
- Answer key changed: re-derive the main points, then re-score, then `choose.js`. Nothing is re-summarised, since summaries read text, not the key.
- Stars, dates or reviewer ids changed: restart only. If a pattern moves, update `patterns.json` and the tests.
- Adding a restaurant: treat as a new build. It needs at least 3 new reviews written and labelled first.

**For the spec to carry.** All of the above, plus the summary prompt text and the timing run of the six models. After the build, update `intent-search/PIPELINE.md` §8 with the new tables and files.
