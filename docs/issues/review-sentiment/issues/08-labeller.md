# 08: Which method labels reviews in the mock-up?

Type: grilling
Status: resolved
Blocked by: 03

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

Once the baseline is fixed ([What is the baseline of sentiment analysis, and how is it judged?](03-baseline.md)), which method gives the review labels that the page shows?

- Jev (one `choice` for the overall polarity and one per aspect, as the research note sketches), a small classifier, OpenThai-SystemOne, a general LLM, or a mix.
- When reviews are labelled: once when a review arrives, with the labels saved, or at page view. The note recommends once.
- Whether the Regex and Jev parser switch carries over to reviews, or whether the baseline and the model are shown another way. The glossary says a **Parser** turns a **Query** into an **Intent**, and a review is not a query, so reusing that word would stretch it.
- Run-to-run variation, the model version pinned for the check, and what a low-confidence label shows.
- Cost of labelling, and whether review text may leave our servers (see [Ask the supervisor](07-ask-supervisor.md)).

## Answer

Settled with the person on 2026-12-09. Builds on [What is the baseline of sentiment analysis, and how is it judged?](03-baseline.md). Glossary: **Labeller** added to `intent-search/GLOSSARY.md`.

**Page labeller.** Jev. Per review, one request with six `choice` questions: overall (positive, neutral, negative, mixed) and one per aspect (the same four plus "not mentioned"). The state is the review text only; stars are not sent. The instructions copy the four rules of the labelling guide in [What reviews and reviewers does the seed hold, and what does the answer key say?](04-review-data.md): the text decides when stars disagree, "mixed" needs one clearly positive and one clearly negative point, a plain "okay" is neutral, sarcasm is labelled by what it means. The wording (Thai or English) is chosen in the build and frozen before the scored run.

- A `score` was considered and not used: a score is one line with up to 10 levels, and "mixed" is not a point on it (a half very good, half very bad review averages like a plain "okay"). A `noul` plus `score` variant for aspects was dropped, not run.
- The floor methods, a general LLM, OpenThai-SystemOne and WangchanBERTa run only in the offline comparison on the report page. The page shows no Parser switch and no word-list labels. A review is not a query, so a labeller is not a **Parser**.

**When labelled.** Once, offline, with the labels saved next to the review. The page never calls Jev for labels. The labelling job stops with an error and saves nothing partial if any review gets no answer, then is re-run. Labels are re-run only when a review's text or the pinned model changes.

**Pinned version and runs.** The check pins `jev-1.14.0`, not `jev-latest` (re-checked when the build starts; `JEV_MODEL` in `src/lib/constants.ts` is `jev-latest` today). The whole set runs 3 times. The report shows every run's macro-F1 and the spread, and the first run's labels are saved for the page.

**Low confidence.** A label whose top probability is under a cut is sent to a person (**Send to a person**, as the Jev evaluation glossary defines it), and is cut out of the aspect counts.

- The cut is a new adjust point, starting at 0.6, fixed before the scored run.
- In this mock-up the person reviews each such label by hand. The person's label is stored in a separate field and the page uses it, marked "ตรวจโดยคน" and listed apart in the aspect counts. Jev's saved label is never overwritten. No queue or review screen is built.
- The report page lists those reviews with Jev's top label and its probability.
- The scored comparison against the baseline uses Jev's top label for every review, so the cut does not change the baseline test.
- Where the chip sits is decided in [What should the review section of the restaurant page look like?](05-review-section-look.md).

**If Jev does not beat the baseline.** Its labels still show on the page, and the report page says plainly that the baseline was not beaten. The labeller is not swapped silently.

**Review text leaving our servers.** Allowed for this mock-up (confirmed by the supervisor, question 6 of [Ask the supervisor](07-ask-supervisor.md)): the reviews are invented and the page says so, and Jev already receives queries and menu names. Real customer reviews need a separate privacy decision and are out of scope. The supervisor said yes, so the local-method fallback is not needed.

**Cost.** Not reported.

**For the spec to carry.** The labeller, its question shape, the pinned version, the 3 runs, the cut and the person-review field. After the build, add the label tables to `intent-search/PIPELINE.md` §8.
