# 03: What is the baseline of sentiment analysis, and how is it judged?

Type: grilling
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

The map covers at least a baseline of sentiment analysis. Decide what it is.

- **Which methods are the baseline.** Candidates from `research/reviews/delivery-sentiment-analysis.md` sections 2.1 and 4.2: the stars alone (for overall polarity only), a Thai word list with negation rules, a published fine-tuned Thai classifier such as WangchanBERTa, or a mix. Which of these is "the floor" and which is "the thing compared"?
- **How it is judged.** Precision, recall and F1 per polarity and per aspect, then macro-F1, with counts shown because the set is small (section 2.3). What does "the baseline is beaten" mean in numbers, if anything? Planted cases reported on their own.
- **Where the numbers are measured.** Inside this map, as a task that unblocks later decisions, or only described in the spec and measured during the build?
- **A second check.** Whether a public Thai set (wisesight, with overall labels only) is also run.

Settle this with the person before the labeller is chosen in [Which method labels reviews in the mock-up?](08-labeller.md).

## Answer

Settled with the person on 2026-12-09. Research behind it: `research/reviews/baseline-scoring-and-public-thai-sets.md` on branch `research/baseline-scoring-and-public-thai-sets` (local, not pushed).

**Floor (the baseline).** Three methods, all run on the whole invented set:

1. Majority class: always answer the most common polarity.
2. Stars only: 1 to 2 stars negative, 3 neutral, 4 to 5 positive. Overall polarity only, never mixed, no aspects.
3. Thai word list with negation rules: a plain keyword and polarity-word matcher. It gives an overall polarity and a polarity for each aspect, and "not mentioned" when no aspect word appears. No sarcasm handling and no training. Its failures on planted cases are reported, not fixed.

**Compared, not floor.** Jev, a general LLM, OpenThai-SystemOne and the published WangchanBERTa sentiment classifier (optional, overall polarity only: it has 4 classes including "question", no aspects and needs its own text normaliser). Which one labels the page is decided in [Which method labels reviews in the mock-up?](08-labeller.md).

**How it is judged.**

- Scores are counted over the whole set, one row per class, never per review. Rows: the 4 overall polarities, and the polarities of each aspect.
- Macro-F1 is the plain mean of the per-class F1 values (the scikit-learn definition; say so in the spec).
- Aspects follow SemEval: score "is the aspect mentioned" (F1) apart from the polarity, which is scored only where the key says the aspect is mentioned. One table per aspect plus one pooled table.
- Counts are shown beside every number. A class with fewer than about 10 reviews gets a note.
- Planted cases are listed in their own table, one by one.
- Run-to-run variation and a pinned model version apply to the compared models, not to the floor.

**What "the baseline is beaten" means.**

- Every method, floor and model, shows its macro-F1 with a 95% bootstrap interval (1,000 to 2,000 re-draws of the reviews, not of the aspect cells).
- A method beats the baseline when the 95% paired-bootstrap interval of its macro-F1 difference from the strongest floor method is above zero, and it is not clearly worse than that floor on the recall of any single class.
- If the interval includes zero, the spec says "no clear difference at this size". At 140 reviews expect about plus or minus 0.08 (the note's own simulation, an inference).
- The rule, the class list and the random seed are fixed before any model runs.

**Where the numbers are measured.** Nowhere inside this map: the answer key does not exist yet. The spec describes the baseline and the scoring, and the build measures it. Build order: reviews, answer key, check, then UI.

**Second check on public data.** Wisesight is run after the main check, for the overall polarity only. Drop the "question" messages and keep three classes. The floor (majority and word list; stars only cannot run) and every model get the same three-way choice. It is a sanity check, not a gate: it cannot decide whether a method beats the baseline. The spec records that Wisesight's "neutral" includes news and ads and may differ from the neutral in the person's key. wongnai_reviews (labels are the writers' own stars) and the translated M-ABSA set (licence conflict) are not used.

**One person writes the key.** The spec says plainly that scores mean "agrees with this person". Who checks the key (a second person on 30 to 50 reviews, or the same person relabelling after a gap) is decided in [What reviews and reviewers does the seed hold, and what does the answer key say?](04-review-data.md).

**Glossary.** Planted case and Answer key widened to cover reviews, and Baseline added, in `intent-search/GLOSSARY.md`.
