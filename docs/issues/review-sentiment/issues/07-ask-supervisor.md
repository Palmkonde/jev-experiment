# 07: Ask the supervisor

Type: task
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

This is human work: the person asks their supervisor and writes the answers in the answer section. These questions come from `research/reviews/small-model-review-summary.md` section 7, cut to the ones the map needs.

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

## Answer

The person relayed the supervisor's answers on 2026-12-09. Every question got a reply, some only in part. Wording is the person's relay, with two points the person clarified in this session.

1. **Meaning of sentiment analysis.** "In general like what people comment or say about each restaurant." No output format given. The map's settled shape stands (overall polarity plus five aspect polarities, counted per restaurant, plus the review summary).
2. **What the 500 ms p95 measures.** "Whole page if possible." Clarified with the person: the gate stays on the server time of the summary API call, and the whole restaurant page load is measured and reported as a second number, not gated. [What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md) stays resolved, with a note added.
3. **When the summary is written.** "Can be written earlier, but it's a review summary." Read as: written ahead of time and saved, from the reviews. This confirms ticket 06. How old it may be was not answered; the offline step is re-run when the seed reviews or labels change.
4. **What "really small model" limits.** "It should be fast, cost efficient somehow." No parameter or memory limit given, and "8B total, 4B effective" was not ruled on. Speed and cost are the limits, not a size.
5. **Hardware and budget.** Not specific yet; "treat it as an idea to present". No hardware or budget is fixed. This Mac first, as in ticket 06.
6. **Review text leaving our servers.** "For this mockup let it leave in our server." Clarified with the person: for this mock-up the invented review text **may** be sent to a hosted API. [Which method labels reviews in the mock-up?](08-labeller.md) stands, and a hosted summary model is allowed. Real customer reviews stay out of scope.
7. **"OpenThai".** An example, not a model that must be used. The person wants to compare many models.
8. **Summary length and form.** 1 to 5 bullet points.
9. **Quality and who checks it.** "I will": the person checks the summaries.

**Not answered:** how old a saved summary may be (question 3), the budget and hardware (question 5), and whether "8B total, 4B effective" counts (question 4).
