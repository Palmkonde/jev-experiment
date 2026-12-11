# Spec: Reviews, sentiment analysis and a review summary

Status: ready to cut into implementation tickets. Written from the closed tickets of the [map](map.md); each section names the ticket that holds the reasoning. Terms follow `intent-search/GLOSSARY.md` (Review, Reviewer, Aspect, Polarity, Reviewer flag, Review summary, Main point, Labeller, Hand label, Baseline, Answer key, Planted case). Paths are inside `intent-search/` unless they start with `docs/` or `research/`.

This is a mock-up of sentiment analysis for a presentation to the supervisor. The reviews are invented. Nothing here is a production design.

## 1. What gets built

1. **Invented review data**: 155 reviews, 32 reviewers, planted cases, and a hand-written answer key.
2. **A baseline** of sentiment analysis and a scoring rule that says when a labeller beats it.
3. **A labeller**: Jev gives each review an overall polarity and one polarity per aspect, once, offline, saved to a file.
4. **A review section on the restaurant page**: average, count, star graph, review summary, review cards with chips, a star filter.
5. **A review summary** per restaurant, written offline by the best of six small models (or by none, if none beats two no-model floors), checked by the person, saved to a file.
6. **A latency measure**: p95 under 500 ms for the API call that returns a saved summary, plus the model times and the whole page load as reported numbers.
7. **Three report pages** under `/review-sentiment/`: labeller check, summary report, scoring page.

Search ordering does not change. A search result card gains only the average stars and the review count.

## 2. Out of scope and undecided

- **Out of scope:** ordering search results by sentiment; real customer reviews (they need a separate privacy decision); a queue or screen for hand labels; a trigger that re-runs the offline jobs when a review arrives (a real product needs one, this mock-up re-runs them by hand); cost of labelling (not reported).
- **Undecided, the person's call:** whether one larger hosted model (suggested: OpenThai 2.0 27B on the iApp API, 12.5 / 25 THB per million input / output tokens) joins the summary report page as a labelled "not small" quality ceiling, outside the six candidates. The spec builds without it. If the person says yes: an iApp API key is needed first (a small task), the model gets the same prompt (section 8.3) and the same scoring (section 8.5) but is never the chosen method, and its cost is reported in THB from list price.
- **Not answered by the supervisor** ([Ask the supervisor](issues/07-ask-supervisor.md)): how old a saved summary may be (answered by "re-run when seed reviews or labels change"), the hardware and budget, and whether "8B total, 4B effective" counts as small (the working definition is in section 8.1).

## 3. The data ([ticket](issues/04-review-data.md))

### 3.1 Files in `seed/`

| File | Holds | Read by the app? |
|---|---|---|
| `reviews.jsonl` | one review per line: `id`, `restaurant_id`, `reviewer_id`, `stars` (1 to 5), `text` (Thai), `posted_on` (date) | yes, required |
| `reviewers.jsonl` | `id` and an invented Thai display name | yes, required |
| `answer-key.jsonl` | per review: `review_id`, `overall`, `taste`, `delivery_speed`, `packaging`, `price`, `rider`, `case_type` | never (tests and report scripts only) |
| `patterns.json` | which reviewers are "habit" and which restaurants are "really bad", across the nine patterns | never |

Polarity values: `positive`, `neutral`, `negative`, `mixed`. An aspect also takes `not_mentioned`. `case_type` is one of `negation`, `sarcasm`, `slang`, `thai_english`, `stars_disagree`, `opposite_aspects`, `no_opinion`, `none`. There is no owner reply, photo or order data. `seed/generate.js` is unchanged: reviews are written by hand.

### 3.2 Size and shape

- 155 reviews from 32 reviewers. 19 restaurants have 8 reviews, one has 3 (the sparse restaurant). Each reviewer is on 3 to 12 restaurants, so every reviewer id spans several restaurants.
- **Planted text cases:** 7 types × 6 reviews = 42, one type per review; the other 113 are ordinary text.
- **Planted patterns**, each on its own reviewer or restaurant:
  1. Serial 1-star reviewer: 1 star on 10 restaurants, including the really bad one.
  2. Serial 5-star reviewer: 5 stars on 10 restaurants.
  3. Really bad restaurant: 8 of 8 reviews at 1 or 2 stars, from 8 different reviewers who rate ordinarily elsewhere.
  4. Good restaurant with one angry 1-star reviewer (not the serial one); the other 7 reviews are 4 or 5 stars.
  5. Split restaurant: 4 reviews at 5 stars, 4 at 1 star.
  6. Boosted restaurant: 3 reviewers each give 5 stars and review only this restaurant. *Known limit:* cross-restaurant history cannot flag them.
  7. Restaurant that improved: the oldest 4 reviews (by `posted_on`) are 1 to 2 stars, the newest 4 are 4 to 5 stars.
  8. Mildly harsh reviewer: 2 stars on 10 restaurants. *Known limit:* not an extreme star, so not flagged.
  9. Sparse restaurant: 3 reviews, to test the "too few reviews" state.
- **Balance of the key:** overall about 45% positive, 25% negative, 15% neutral, 15% mixed. Each of the five aspects is mentioned in at least 30 reviews, with positive and negative each at least 10 times per aspect. Neutral and mixed per aspect may fall under 10 and carry the "fewer than about 10" note in reports.

### 3.3 Who writes what, and the answer key

1. Claude drafts the stars and text and a separate file `review-sentiment/planted-cases.json` (review id to case type). It records no polarity.
2. A one-page labelling guide, `review-sentiment/labelling-guide.md`, is fixed before labelling starts: "mixed" overall means one clearly positive and one clearly negative point; a plain "okay" is neutral; when stars disagree with the text, the text decides; sarcasm is labelled by what it means; an aspect is "mentioned" only when the text says something about it.
3. The person labels every review from stars and text only, blind to the case type, before any model sees the text. The labelling uses a CSV sheet made by `review-sentiment/sheet.js`, in the pattern of `bge-m3-vs-jev/sheet.js` (writes a blank sheet and never overwrites a filled one; a `check` step validates the filled sheet and writes `seed/answer-key.jsonl`, adding `case_type` from `planted-cases.json`). The sheet shows review id, stars and text, never the case type. Saved as CSV UTF-8. No model fills it in.
4. `patterns.json` is a separate list for checking the page's behaviour. It is not a sentiment label and no labeller sees it.
5. **Who checks the key:** a second person labels 40 reviews, drawn so every overall class and every planted case type is present. The report page gives raw agreement and kappa per field, with counts. If nobody is free, the person relabels the same 40 after at least 3 days, and the report says plainly this is the weaker self-consistency check. The result is saved in `review-sentiment/key-check.json`.
6. **What a score means:** one person writes the key, so every score against it says "agrees with this person". The report pages say so.

## 4. The baseline and how it is judged ([ticket](issues/03-baseline.md))

### 4.1 The floor

Three methods, all run on the whole set of 155 reviews:

1. **Majority class:** always the most common label (per field: the overall polarity, and each aspect's most common label).
2. **Stars only:** 1 to 2 stars negative, 3 neutral, 4 to 5 positive. Overall polarity only, never mixed, no aspects.
3. **Thai word list with negation rules:** `review-sentiment/word-list.json` and a matcher. It gives an overall polarity and one polarity per aspect, with `not_mentioned` when no aspect word appears. No sarcasm handling, no training; its failures on planted cases are reported, not fixed. The rules: split the text into words with the existing tokenizer server (`tokenizer/`); an aspect is mentioned when one of its words appears; an aspect's polarity comes from the polarity words within 4 words of one of its words (positive only, negative only, both = mixed, none = neutral); a polarity word within 2 words after a negation word is flipped; the overall polarity uses all polarity words in the text the same way. The word lists and the window sizes are written from the labelling guide and general Thai, frozen before the scored run, and never tuned against the key.

### 4.2 Compared, not floor

Jev (the page labeller, section 5), a general LLM, OpenThai-SystemOne, and optionally the published WangchanBERTa sentiment classifier (overall polarity only; it has 4 classes including "question", no aspects, and needs its own text normaliser). Everything except Jev runs only in the offline comparison on the report page. Which models and prompts the comparison uses is chosen in the build and frozen before the scored run.

### 4.3 How a method is scored

- Scores are counted over the whole set, one row per class, never per review. Rows: the 4 overall polarities, and the polarities of each aspect.
- **Macro-F1** is the plain mean of the per-class F1 values (the scikit-learn definition).
- **Aspects follow SemEval:** "is the aspect mentioned" is scored (F1) apart from the polarity, and the polarity is scored only where the key says the aspect is mentioned. One table per aspect plus one pooled table.
- Counts sit beside every number. A class with fewer than about 10 reviews gets a note.
- Planted cases are listed in their own table, one case type at a time.
- Run-to-run variation and a pinned model version apply to the compared models, not to the floor.

### 4.4 When the baseline is beaten

- Every method, floor and model, shows its macro-F1 with a 95% bootstrap interval: 2,000 re-draws of the reviews (not of the aspect cells), random seed 1.
- The **strongest floor** is, per table, the floor method with the highest macro-F1 in that table.
- A method beats the baseline when the 95% paired-bootstrap interval of its macro-F1 difference from the strongest floor is above zero **and** it is not clearly worse than that floor on the recall of any single class ("clearly worse" = the 95% interval of the recall difference is below zero).
- If the interval includes zero, the report says "no clear difference at this size". At 140 reviews expect about plus or minus 0.08 (the research note's own simulation, an inference).
- The rule, the class list and the seed are fixed before any model runs.
- **Where it is measured:** in the build, not in this map (the key does not exist yet). Build order: reviews, key, key check, then UI.

### 4.5 Second check on public data

After the main check, run **wisesight** (`pythainlp/wisesight_sentiment` on the Hugging Face hub, test split, 2,671 rows) for the overall polarity only. Drop the "question" messages and keep three classes. The floor (majority and word list; stars only cannot run) and every compared model get the same three-way choice. It is a sanity check, not a gate: it cannot decide whether a method beats the baseline. The report records that wisesight's "neutral" includes news and ads and may differ from the neutral in the person's key. `wongnai_reviews` (its labels are the writers' own stars) and the translated M-ABSA set (licence conflict) are not used.

## 5. The labeller ([ticket](issues/08-labeller.md))

- **Method:** Jev labels the page. One request per review with six `choice` questions: `overall` (positive, neutral, negative, mixed) and one per aspect (`taste`, `delivery_speed`, `packaging`, `price`, `rider`; the same four plus `not_mentioned`). The state is the review text only; stars are not sent. `score` was rejected because "mixed" is not a point on a line.
- **Instructions:** copy the four rules of the labelling guide (text decides when stars disagree; "mixed" needs one clearly positive and one clearly negative point; a plain "okay" is neutral; sarcasm by what it means). The wording (Thai or English) is chosen in the build and frozen before the scored run.
- **When:** once, offline, with `review-sentiment/label.js`. The page never calls Jev for labels. If any review gets no answer the job stops with an error and saves nothing; it is then re-run. Labels re-run only when a review's text or the pinned model changes.
- **Pinned version and runs:** the check pins `jev-1.14.0`, not `jev-latest` (`JEV_MODEL` in `src/lib/constants.ts` stays `jev-latest` for search; re-check the pin when the build starts). The whole set runs 3 times. The report shows each run's macro-F1 and the spread, and the **first run's labels** are the ones saved for the page.
- **Low confidence:** a field whose top-label probability is under the cut is sent to the person (**Send to a person**, as the Jev evaluation glossary defines it). The cut is a new adjust point **A21**, start 0.6, fixed before the scored run. The person labels each such field by hand in `seed/review-hand-labels.json`. The page uses the hand label in place of Jev's, marked "ตรวจโดยคน", and the report counts hand-labelled fields apart. Jev's own label is never overwritten. The report page lists these fields with Jev's top label and its probability.
- **The baseline test uses Jev's top label for every review**, so the cut does not change the test.
- **If Jev does not beat the baseline:** its labels still show on the page, and the report page says plainly that the baseline was not beaten. The labeller is not swapped silently.
- **Review text leaving our servers:** allowed for this mock-up (the supervisor confirmed; the reviews are invented and the page says so). Real customer reviews are out of scope.

## 6. The restaurant page and the search card ([ticket](issues/05-review-section-look.md))

The prototype (local branch `prototype/review-section-look`, never merged, variant C) is a reference for the look only. Rebuild the winner properly in `src/components/restaurantPage.tsx` and a new review component. Do not copy the prototype code. Drop its folder (`src/components/prototype-reviews/`) and its `?variant` / `?reviews` switcher. The real page reads the saved labels and summary, not fixed strings and fake data.

**Layout.** A strip across the top of the restaurant page, under the name and above the menu and basket. The review list sits below the menu in the main column. The basket stays on the right and is not touched.

**The strip.**
- The average (one decimal), five stars, the review count.
- The review summary box (below).
- A graph of the review count for each star, 5 down to 1: a bar plus the number.
- A note: "รีวิวทั้งหมดเป็นข้อมูลสมมติสำหรับต้นแบบนี้".

**The review summary box.** A purple box headed "✦ สรุปรีวิว" with "สรุปโดย AI จาก N รีวิว · อาจคลาดเคลื่อน" and the 1 to 5 bullets. It shows only when the restaurant has 5 or more reviews (adjust point **A22**, start 5) **and** a saved summary exists. With 5 or more reviews and no saved summary (the check hid it), the box is simply absent, with no fallback to another method.

**One review card** (long, as on Wongnai):
- Top line: reviewer name, their review count, their average stars (across all their reviews at every restaurant), and the date.
- Second line: the stars, the overall polarity chip, then any of three marks.
- Then the text.
- Then one chip per aspect the review mentions, such as "รสชาติ ＋". Aspect names: รสชาติ, ความเร็วในการส่ง, บรรจุภัณฑ์, ราคา, ไรเดอร์. An aspect the review does not mention has no chip.
- Every polarity chip carries a sign and a word so colour is never the only cue: ＋ ดี, － แย่, ○ กลางๆ, ± ผสม.

The three marks:
- **Reviewer flag**: a dashed amber chip "⚑ ให้ 1 ดาวทุกร้าน (11 ร้าน)" on every card of that reviewer; the wording follows the star (a 5-star reviewer reads "ให้ 5 ดาวทุกร้าน"); the number is how many restaurants they reviewed. Rule: 5 or more reviews (adjust point **A23**, start 5), all with the same star of 1 or 5.
- **Label by hand**: a blue chip "ตรวจโดยคน" on a review where any field uses a hand label.
- **Stars and text disagree**: a yellow chip "ดาวกับข้อความไม่ตรงกัน" when the stars are 4 or 5 and the shown overall polarity is negative, or the stars are 1 or 2 and it is positive.

**Filter and order.** A button group "ทั้งหมด, 5 ★, 4 ★, 3 ★, 2 ★, 1 ★", each with its count; pressing the active star clears it. The filter runs in the browser. Reviews are always newest first (ties by id); there is no sort.

**Few or no reviews.** No reviews: "ยังไม่มีรีวิว" in the strip and no list. Fewer than 5: the strip shows the average, the count and the star graph, no summary box, and a short note "รีวิวน้อยเกินไปที่จะสรุป".

**No counts per aspect.** There is no "รสชาติ: 12 ดี / 2 แย่" table or bars (cut by the person). Aspects show only as chips on cards. Labels are still saved per aspect, so the report page and the baseline test can count them.

**The search result card** shows only the average stars and the review count (from `averageStars` and `reviewCount`, section 7.4). A restaurant with no reviews shows neither.

**Average.** Every review stays in the plain average. No review is dropped silently and no shrunk average is shown.

## 7. Storage and API ([ticket](issues/13-storage-and-api.md))

### 7.1 Why files

`rebuildDb` (`src/server/db.ts`) drops and recreates every table on each server start and loads only seed files. So everything the page reads from `intent.db` comes from a file in git, and the offline jobs write files, never the database.

### 7.2 More seed files (written by the jobs or by hand)

| File | Holds | Written by |
|---|---|---|
| `review-labels.json` | Jev's labels from run 1: per review and field (overall plus five aspects), the label and its top probability | `label.js` |
| `review-hand-labels.json` | the person's hand labels, keyed by review and field | the person, by hand |
| `review-summaries.json` | the chosen method's surviving summaries only | `choose.js` |

The hand labels are a separate file so re-running `label.js` can never overwrite one. Each job writes a hash of its inputs into its output (section 9.3).

### 7.3 Tables in `intent.db`

`rebuildDb` adds five, dropped and recreated like the others:

- `reviewer(id, name)`
- `review(id, restaurant_id, reviewer_id, stars, text, posted_on)`, with foreign keys
- `review_label(review_id, field, label, probability)`: one row per review and field, six fields, Jev's saved label only
- `review_hand_label(review_id, field, label)`
- `review_summary(restaurant_id, method, bullets, generated_on)`: `bullets` is JSON text; rows are only the chosen method's surviving summaries

**Missing or wrong files.** `reviews.jsonl` and `reviewers.jsonl` are required. The labels, hand labels and summaries files are optional, so the app runs before any job has run: without labels the page shows reviews with no chips; without a summary it shows no summary box. A file that exists must be whole. A labels file that misses any review or any of the six fields makes `rebuildDb` throw, with no partial labels. The same goes for a hand label or summary that names a review, field or restaurant that does not exist.

### 7.4 Routes

- `GET /api/reviews?restaurant=<id>`: the review list. Each review carries its reviewer (name, review count and average stars across all their reviews, and the flag as `null`, `1` or `5`), `stars`, `text`, `posted_on`, `overall` and per-aspect labels (each `{ label, byHand }`; an aspect that is not mentioned is omitted). It also returns the average, the count and the count per star. Where a hand label exists the API returns it with `byHand: true`; Jev's label is never overwritten.
- `GET /api/review-summary?restaurant=<id>`: the saved summary or `null`. **This is the timed call:** one table read and no other work.
- `GET /api/search`: each entry of `restaurants[]` gains `averageStars` and `reviewCount`, from one grouped query. The search card needs no extra request. Update the result comment in `src/lib/search.ts` and the types with it.
- `POST /api/review-scores`: local only, for the scoring page (section 8.5).

**Reviewer flag.** Computed when the page asks, in the reviews API, from the `review` table; nothing is stored. The reviewer's line and the flag derive from all of that reviewer's reviews at every restaurant.

### 7.5 Report pages

Server components over saved JSON, like `bge-m3-vs-jev` (`src/app/bge-m3-vs-jev/page.tsx` re-exports a component from `src/comparison/`). Code in `src/review-report/`. All localhost only.

- `/review-sentiment/labels`: the labeller check. The baseline test (section 4), the 3 runs, the reviews under the cut, the key check.
- `/review-sentiment/summaries`: the summary report. Eight methods, each summary's text, tokens, times, scores, and the timing runs of section 10. Method names are revealed only after all scores are saved.
- `/review-sentiment/scoring`: the scoring page, a client page that saves through `POST /api/review-scores`.

## 8. The review summary

### 8.1 What "really small" means and which candidates are tried ([ticket](issues/09-small-model.md))

The supervisor gave no size ([Ask the supervisor](issues/07-ask-supervisor.md): "fast, cost efficient somehow"). The person's working definition: a model that runs **on this Mac (Apple M2, 16 GB) at 4-bit, about 8B total parameters or fewer, with a file of about 6 GB or less (Q4_K_M)**. Cost is reported as input and output tokens per summary; a local run costs 0 THB, and a hosted run (if one is added) is also reported in THB from list price. A model that only labels (OpenThai-SystemOne) is out because it writes no text. A model that does not fit or does not run on this Mac is reported as "did not fit", never dropped silently.

**Six models:**
1. OpenThai 2.1 Bolt E4B (Q4_K_M, 5.3 GB)
2. Nemotron-SEA-LION-v5-E4B
3. Gemma-SEA-LION-v5-E2B (Q4, 3.4 GB)
4. Typhoon 2.5 4B
5. Qwen3.5-4B
6. Chinda 4B (OpenThai, 2.5 GB, older; added because the supervisor wants many models compared)

Left out: the Gemma 4 and Nemotron base models (untuned versions of ones listed), and the mT5 summarisers (news data, no licence tag). The model lists were last read on 2026-12-08; the build re-reads them first and swaps a model only if it was replaced.

**Two floors (no model), shown beside every model summary:**
- **Template**, built from the aspect labels the page would show (Jev's label, or the hand label where one exists; never the answer key). For each aspect with 3 or more mentions, one bullet "<aspect name>: <wording>", with wording "รีวิวส่วนใหญ่ชม" (two thirds positive), "รีวิวส่วนใหญ่ติ" (two thirds negative), "รีวิวส่วนใหญ่เฉยๆ" (two thirds neutral), "มีทั้งชมและติ" (two thirds mixed), or "ความเห็นแบ่งกัน" (no polarity reaches two thirds); at most 5 bullets, ordered by mention count, ties in the aspect order of section 6. With no such aspect: one bullet "ยังไม่มีประเด็นที่รีวิวพูดตรงกัน".
- **Extractive**: PyThaiNLP `summarize` (engine `frequency`), 3 sentences per restaurant, each one bullet, run by `review-sentiment/extractive.py`.

A model is worth using only if it reads better than the floors without adding claims that are not in the reviews.

### 8.2 One setup for every model

- Runtime: `llama-server` (llama.cpp) with the model's GGUF at Q4_K_M, called through its OpenAI-compatible chat endpoint. The runtime version, model file hash and the date are saved with every result. A model with no usable GGUF is "did not run" with the reason.
- **Thinking off** (SEA-LION v5 turns it on by default; Bolt needs `--reasoning off`; set the equivalent for the others), **temperature 0**, so a re-run gives the same summary. Output cap 400 tokens; the finish reason is saved, and a summary cut at the cap is shown to the scorer as it is.
- The input is the restaurant's **review texts only** (no stars, labels or counts), newest first, ties by id, each on its own line as `[n] text` (line breaks inside a review become spaces). Only the template floor uses counts.

### 8.3 The Thai prompt

One fixed prompt for all six models, as the user message. `{reviews}` is the lines above.

```
คุณเป็นผู้ช่วยสรุปรีวิวร้านอาหาร ด้านล่างคือรีวิวทั้งหมดของร้านหนึ่ง รีวิวละหนึ่งบรรทัด

สรุปว่ารีวิวส่วนใหญ่พูดถึงอะไร เป็นภาษาไทย แบ่งเป็นข้อสั้นๆ 1 ถึง 5 ข้อ ขึ้นต้นแต่ละข้อด้วย "- "

กติกา:
- เขียนเฉพาะสิ่งที่มีอยู่ในรีวิว ห้ามเดาหรือเพิ่มข้อมูลที่รีวิวไม่ได้พูดถึง
- สรุปสิ่งที่รีวิวหลายคนพูดตรงกัน ทั้งข้อดีและข้อเสีย ถ้าความเห็นแบ่งกัน ให้บอกว่าแบ่งกัน
- ไม่ต้องยกชื่อผู้รีวิว
- ตอบเฉพาะข้อสรุป ไม่ต้องมีคำนำหรือคำลงท้าย

รีวิว:
{reviews}

สรุป:
```

(English gloss: you summarise restaurant reviews; below are all reviews of one restaurant, one per line; say what most reviews talk about, in Thai, 1 to 5 short bullets starting with "- "; write only what is in the reviews, no guessing; cover what several reviewers agree on, good and bad, and say so when opinions split; no reviewer names; answer with the summary only.)

The text is frozen before the first scored run. Output parsing: each line starting with "- " (or "•", "*", or a number and a dot) is one bullet, with that marker removed. The bullet count is recorded as it comes out; a summary with 0 bullets, or more than 5, is recorded as it is, shown to the scorer, and treated as failed by `choose.js` (the page never shows it).

### 8.4 Main points ([ticket](issues/12-checking-summaries.md))

A script (`review-sentiment/main-points.js`) derives them from the answer key before any summary exists, into `review-sentiment/main-points.json`. An aspect needs at least 3 mentions. Its direction is the polarity that at least two thirds of the mentions share, otherwise "opinions split". The list is frozen once a summary has been seen. The method is the researcher's idea, not a published one, and the report says so.

### 8.5 How the person scores ([ticket](issues/12-checking-summaries.md), worked example in [assets/12-scoring-explained.md](assets/12-scoring-explained.md), research in `research/reviews/review-summary-scoring.md`)

**Rubric.** Each **bullet** gets one label: supported, partly supported, or not supported by the reviews. Each **summary** gets a tick for every Main point (present or absent) and one fluency score (natural, odd, broken). The bullet count is recorded automatically. There is no separate sentiment criterion: a bullet with the wrong direction is "not supported", and a Main point counts as present only if the direction matches (for "opinions split": the summary shows the split).

**Procedure.** One restaurant per sitting. The person sees the reviews and the summaries as letters, method names hidden, a new shuffle for each restaurant, and the restaurant order shuffled too. A written guide gives one good and one bad example per label (`review-sentiment/scoring-guide.md`). Two trial restaurants are scored first to write the guide, then re-scored under the final guide; trial scores are not reported. The scoring page keeps the letter-to-method map out of sight until all scores are saved.

**Scope.**
- **Stage 1:** all 8 methods (6 models, 2 floors) on 8 restaurants (64 summaries). The 8 are the six restaurants that carry a planted pattern (really bad, good with one angry reviewer, split, boosted, improved, sparse) plus two restaurants without a pattern, chosen by the script so that all seven planted text case types appear among the eight (take the two that add the most missing case types; ties go to the earlier restaurant in `restaurants.jsonl`). The two pattern-free ones are the trial restaurants.
- **Stage 2:** only the chosen method, on the other 12 restaurants, done before the page may show summaries, so every summary the page shows has been scored.
- The generation script writes all 160 summaries (8 methods × 20 restaurants); the person scores about 92 (16 trial, 64, 12).

**What one person's score claims.** The report says plainly that a score is one person's reading of these invented reviews. No self re-score. A friend's check is optional and nothing waits for it: a friend who reads Thai scores the same random 20% of stage 1 (about 13 summaries; seed 1), same guide, names hidden, and the report gives percent agreement on bullet labels and on Main point ticks. With no friend, the report gives no agreement number and says the check was not run.

**Choosing the method** (`review-sentiment/choose.js`):
1. A method with more than 1 "not supported" bullet across the 8 stage-1 restaurants is out.
2. Among the rest, the most Main points present (summed over the 8) wins. A gap under 2 Main points is a tie; ties go by fluency (more "natural"), then by the faster p95 from the model timing run (section 10.2).
3. If no model has more Main points present than the better floor, the report says no model beat the floors.
4. The chosen method then runs stage 2.

**Which summaries the page may show.** None under 5 reviews. None with a "not supported" bullet or "broken" fluency, or with 0 or more than 5 bullets (section 8.3), with no fallback to another method. "Partly supported" is allowed. The chosen method is **rejected** if more than 3 of its 20 scored summaries fail (the 3-review restaurant's scored summary counts among the 20; it is never shown). Then the page shows no summaries at all. `choose.js` applies these rules and writes `seed/review-summaries.json`; the page never decides what passes.

**Where scores live.** The scoring page writes `review-sentiment/scores.json` (bullet labels, Main point ticks, fluency, the shuffle order, trial flags) through `POST /api/review-scores`. The summary report page reads it, reveals method names after all scores are saved, and shows each summary's bullet labels, ticks and fluency, with one table per method including both floors.

## 9. The offline jobs

### 9.1 Folder `review-sentiment/` (like `bge-m3-vs-jev/`)

Scripts run with `node` (Node 22.18 or later). The extractive floor is Python (its own `pyproject.toml`, run through `uv`); no Python runs at page view.

| Script | Reads | Writes |
|---|---|---|
| `sheet.js` | `seed/reviews.jsonl`, `planted-cases.json` | the labelling sheet; then `seed/answer-key.jsonl` |
| `word-list` matcher (in the baseline script) | reviews, key | floor results for the labels page |
| `label.js` | `seed/reviews.jsonl` | `seed/review-labels.json` (run 1) and `review-sentiment/label-runs.json` (runs 2 and 3, each run's macro-F1; report page only) |
| `main-points.js` | `seed/answer-key.jsonl` | `main-points.json` |
| `extractive.py` | `seed/reviews.jsonl` | `extractive.json` |
| `summarise.js` | reviews, labels, hand labels, `extractive.json` | `summaries.json`: 8 methods × 20 restaurants, with bullets, total ms, input tokens, output tokens, model version. Throws if `extractive.json` is missing or stale. |
| `time-models.js` | reviews | `model-times.json` (section 10.2) |
| `time-read.js` | a running production server | `read-times.json` and `page-times.json` (section 10.1) |
| `choose.js` | `scores.json`, `summaries.json` | `seed/review-summaries.json` |

`summarise.js` generates every summary offline. The model prompts get review text only (section 8.2).

### 9.2 Order for a build

Reviews, then the answer key and its check, then the baseline and the labeller check, then the page (reading labels), then summaries, then scoring, then `choose.js`, then the timing.

### 9.3 Stale saved files

Each job writes a hash of its inputs into its output: `label.js` the review texts; `main-points.js` the review texts and the key; `summarise.js` the review texts and the saved labels (with hand labels). A Vitest test fails when a hash no longer matches `seed/reviews.jsonl` and names the step to re-run. Stars, dates and reviewer ids are not hashed, because no labeller or summary reads them.

## 10. Latency ([ticket](issues/06-latency-target.md))

### 10.1 The target and how it is measured

**The gate:** p95 of the **server time** of the one API call that returns a restaurant's saved summary, `GET /api/review-summary`, is **under 500 ms**. Not the page load, not the first token. The summary is written ahead of time and saved; page view only reads it. (The supervisor answered "whole page if possible" and "written earlier"; the person kept the gate on the API call and added the page load as a reported number below.)

**Method** (section 6 of `research/reviews/small-model-review-summary.md`):
- `npm run build`, then `npm run start`. Never `next dev`.
- 50 warm-up requests thrown away. The first cold request is reported separately.
- At least 1,000 measured requests, at 1 and at 8 at once, rotating over all 20 restaurants (the ones with no saved summary return `null` and are timed too).
- Nearest-rank p95 (`ceil(0.95 × n)`), all samples pooled; repeated on a second day, both runs reported; never an average of p95s.
- Raw times saved to JSON; errors and timeouts counted, not dropped.
- Reported: p50, p95, p99, max, n.
- One small Node script with `fetch` and `performance.now()` in `review-sentiment/time-read.js`, no new package.
- **Machine:** this Mac (Apple M2, 16 GB, macOS) first. A hosted or GPU run is a later, separate step.

**The whole restaurant page load** is measured and reported beside the gate, not gated. It is the time, per restaurant, until the last of the requests the page makes when it opens has returned: `GET /api/menu`, `GET /api/reviews`, `GET /api/review-summary`, fired together as the page does, plus the page document. `GET /api/top-ups` is left out, because it calls Jev over the network and is not ours to time. Same run counts and percentile rule as above; written to `page-times.json`. The report says what is and is not in it.

**Expectation, to be measured not assumed:** with the summary saved, the read path is one table read and one render, so 500 ms should hold by a wide margin.

### 10.2 The timing run of the six models

Not a server latency, and not the gate. Its label on the report page: **"pipeline check, not proof of a server latency"**. It answers how long each model takes to write a summary on this Mac, and feeds the tie-break in section 8.5.

- `review-sentiment/time-models.js`, all six models and both floors, one model server up at a time, one request at a time, the prompt and settings of section 8.2 and 8.3, streaming on.
- Per model: a warm-up of 3 requests thrown away, then **5 timed passes over the 20 restaurants = 100 requests**. Temperature 0 gives the same text each pass; the passes exist to time it.
- Per request: total ms, time to first token ms, input tokens, output tokens, finish reason. Also saved: the runtime and model file versions, quantisation, thinking off, the date, and that the Mac was on power with no other heavy job.
- Reported per model: p50, p95, p99, max, n (nearest rank), mean tokens per summary, tokens per second, and "fits 500 ms: yes/no" by that p95, **labelled as the live-generation side experiment**. Errors are counted. A model that does not fit or run is "did not fit" or "did not run" with the reason.
- The floors are timed the same way (they are fast; it shows what the models cost beyond them).
- Why it is expected to be slow: no published number was found for a 2B to 4B model on this M2, and the research note's table puts live generation at 500 ms on data-centre GPUs only (borderline on a top laptop). The run is the first measurement.
- Written to `model-times.json`, shown on `/review-sentiment/summaries`.

## 11. Tests (Vitest, in the style of `src/server/seed.test.ts`)

- 155 reviews, 32 reviewers, 7 case types × 6, at least 3 reviews for each of the 20 restaurants; every review has exactly one key row; each aspect mentioned in at least 30 reviews with positive and negative at least 10 times each.
- All nine planted patterns hold (against `patterns.json`).
- The flag fires for the serial 1-star and 5-star reviewers and not for the boosted-restaurant reviewers or the mildly harsh reviewer.
- API shapes, on an in-memory `intent.db`: `GET /api/reviews`, `GET /api/review-summary` (a summary and `null`), `averageStars` and `reviewCount` on search.
- The three hash checks of section 9.3.
- The hand-label check: a hand label on a field that is not under the cut fails; **every** field under the cut has a hand label, or the test fails and names the field.
- `rebuildDb` throws on a labels file that misses a review or field, and on a hand label or summary that names something that does not exist.
- `choose.js` rules on canned scores: the method rules, the under-5-review rule, the failure rule, the more-than-3-of-20 rejection.

## 12. Rebuild note

What to re-run when something changes:

- **Review text edited or added:** `label.js` (all reviews, 3 runs), then hand-label the new low-confidence fields, then `summarise.js`, then re-score the changed restaurants, then `choose.js`, then restart.
- **Pinned labeller model changed:** the same chain from `label.js` on, because the template floor reads the labels.
- **Answer key changed:** re-derive the main points, then re-score, then `choose.js`. Nothing is re-summarised, since summaries read text, not the key.
- **Stars, dates or reviewer ids changed:** restart only. If a pattern moves, update `patterns.json` and the tests.
- **Adding a restaurant:** treat as a new build. It needs at least 3 new reviews, written, keyed and labelled first.

## 13. Docs to update after the build

- `intent-search/PIPELINE.md` §8 "Data" and "Data rules": the review tables, the seed files, the planted review cases and patterns, and the adjust points A21 to A23 in its table.
- `intent-search/GLOSSARY.md` already holds the new terms; check them against the built code.
- Move anything worth keeping into durable docs first, then delete `docs/issues/review-sentiment/` (see `docs/agents/issue-tracker.md`); the research notes in `research/` stay.

## 14. Details fixed while writing this spec

These are small points that no ticket settled. They were fixed here so the spec has no open decision, and each can be reopened as a ticket.

1. **Word-list floor rules:** windows of 4 and 2 words, how polarity words combine (section 4.1).
2. **Bootstrap:** 2,000 re-draws, seed 1; "strongest floor" is chosen per table by macro-F1; "clearly worse on recall" means the 95% interval of the recall difference is below zero (section 4.4).
3. **Wisesight:** the Hub test split (section 4.5).
4. **Adjust points:** A21 (labeller cut 0.6), A22 (reviews needed for a summary, 5), A23 (reviews needed for the Reviewer flag, 5), so these numbers follow the repo's habit of named adjust points.
5. **Every field under the cut must have a hand label** (a test), so the page never shows an unreviewed low-confidence label (section 11).
6. **Template floor wording, and the extractive floor's 3 sentences** (section 8.1).
7. **The Thai prompt, output parsing, and the rule that 0 or more than 5 bullets fails** (section 8.3). The supervisor asked for 1 to 5 bullets; the failure rule is mine.
8. **Which 8 restaurants make stage 1, and that the two trial restaurants are two of them** (section 8.5).
9. **The sparse restaurant's scored summary counts among the 20 for the more-than-3-fail rule** (section 8.5).
10. **Runtime `llama-server`, output cap 400, and the timing run's shape** (3 warm-up, 5 passes × 20 = 100 requests per model) (sections 8.2, 10.2).
11. **What "whole page load" includes** (section 10.1).
12. **Names of the files, scripts, the aspect Thai names, and the Thai wording of the "too few reviews" note.**
