# 07: Ask the supervisor

Type: task
Status: open
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

This is human work: the person asks their supervisor and writes the answers in the answer section. These questions come from `research/small-model-review-summary.md` section 7, cut to the ones the map needs.

1. What does "sentiment analysis" mean here: one label per review, a label per aspect, a score, or something else? Is there an output format in mind?
2. What does the 500 ms p95 measure: the whole page, the summary API call, model inference, or the first token? Measured at the server, or on a phone?
3. Must the summary be written at page view, or can it be written when reviews change? If earlier, how old may it be?
4. What does "really small model" limit: parameters, memory, cost, or "runs on our own machine"? Does "8B total, 4B effective" count?
5. What hardware and budget: this laptop, a cloud GPU, CPU only?
6. May review text leave our servers? Is a hosted API allowed?
7. Does "OpenThai" name a model we must use, or an example?
8. How long is the summary, and must it be a free paragraph, or are counts and fixed sentences enough?
9. What quality is good enough, and who checks it?

The answer records what the supervisor said, and which questions they did not answer.
