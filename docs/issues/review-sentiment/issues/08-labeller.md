# 08: Which method labels reviews in the mock-up?

Type: grilling
Status: open
Blocked by: 03

Map: [Reviews, sentiment analysis and a review summary](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Once the baseline is fixed ([What is the baseline of sentiment analysis, and how is it judged?](03-baseline.md)), which method gives the review labels that the page shows?

- Jev (one `choice` for the overall polarity and one per aspect, as the research note sketches), a small classifier, OpenThai-SystemOne, a general LLM, or a mix.
- When reviews are labelled: once when a review arrives, with the labels saved, or at page view. The note recommends once.
- Whether the Regex and Jev parser switch carries over to reviews, or whether the baseline and the model are shown another way. The glossary says a **Parser** turns a **Query** into an **Intent**, and a review is not a query, so reusing that word would stretch it.
- Run-to-run variation, the model version pinned for the check, and what a low-confidence label shows.
- Cost of labelling, and whether review text may leave our servers (see [Ask the supervisor](07-ask-supervisor.md)).
