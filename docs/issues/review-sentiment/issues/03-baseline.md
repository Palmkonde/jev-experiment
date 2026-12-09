# 03: What is the baseline of sentiment analysis, and how is it judged?

Type: grilling
Status: open
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

The map covers at least a baseline of sentiment analysis. Decide what it is.

- **Which methods are the baseline.** Candidates from `research/delivery-sentiment-analysis.md` sections 2.1 and 4.2: the stars alone (for overall polarity only), a Thai word list with negation rules, a published fine-tuned Thai classifier such as WangchanBERTa, or a mix. Which of these is "the floor" and which is "the thing compared"?
- **How it is judged.** Precision, recall and F1 per polarity and per aspect, then macro-F1, with counts shown because the set is small (section 2.3). What does "the baseline is beaten" mean in numbers, if anything? Planted cases reported on their own.
- **Where the numbers are measured.** Inside this map, as a task that unblocks later decisions, or only described in the spec and measured during the build?
- **A second check.** Whether a public Thai set (wisesight, with overall labels only) is also run.

Settle this with the person before the labeller is chosen in [Which method labels reviews in the mock-up?](08-labeller.md).
