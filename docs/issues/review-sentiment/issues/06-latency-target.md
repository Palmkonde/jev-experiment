# 06: What does the 500 ms p95 measure, and where is the summary written?

Type: grilling
Status: open
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

The person wants a quick **Review summary** from a really small model, with p95 under 500 ms. `research/small-model-review-summary.md` assumed 200 ms and recommends writing the summary ahead of time. Decide what the target is about.

- **What is timed.** The API call that returns a restaurant's summary at the server; the whole page load; the model's own inference; or the first token?
- **When the summary is written.** When a restaurant's reviews change, and saved (page view only reads it), or live at page view? If both are tried, which one carries the target?
- **How it is measured.** Production build (`next build`, `next start`), warm, 1 and 8 requests at once, at least 1,000 requests, nearest-rank p95, raw times saved (section 6 of the note).
- **Which machine.** This Mac (Apple M2, 16 GB) or a hosted service.
- **500 ms against the note.** What the note's table of what fits in the budget gives at 500 ms, for the options still alive.

Anything the person cannot decide goes to [Ask the supervisor](07-ask-supervisor.md).
