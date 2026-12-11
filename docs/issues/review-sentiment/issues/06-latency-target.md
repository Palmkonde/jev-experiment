# 06: What does the 500 ms p95 measure, and where is the summary written?

Type: grilling
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

The person wants a quick **Review summary** from a really small model, with p95 under 500 ms. `research/reviews/small-model-review-summary.md` assumed 200 ms and recommends writing the summary ahead of time. Decide what the target is about.

- **What is timed.** The API call that returns a restaurant's summary at the server; the whole page load; the model's own inference; or the first token?
- **When the summary is written.** When a restaurant's reviews change, and saved (page view only reads it), or live at page view? If both are tried, which one carries the target?
- **How it is measured.** Production build (`next build`, `next start`), warm, 1 and 8 requests at once, at least 1,000 requests, nearest-rank p95, raw times saved (section 6 of the note).
- **Which machine.** This Mac (Apple M2, 16 GB) or a hosted service.
- **500 ms against the note.** What the note's table of what fits in the budget gives at 500 ms, for the options still alive.

Anything the person cannot decide goes to [Ask the supervisor](07-ask-supervisor.md).

## Answer

Settled with the person on 2026-12-09. The supervisor has since answered ([Ask the supervisor](07-ask-supervisor.md)). Question 3 (written earlier) confirms this ticket. Question 2 said "whole page if possible"; the person chose to keep the gate on the summary API call and also measure and report the whole restaurant page load as a second number, not gated. This ticket stays resolved.

**What is timed.** The server time of the one API call that returns a restaurant's saved **Review summary** (a route such as `GET /api/review-summary`, measured at the server). Not the page load, not the first token. The model's own inference time is recorded separately per summary (total time, input tokens, output tokens) and reported as a p95. It is a reported number, not the gate.

**When and where the summary is written.** Ahead of time, offline, and saved. Page view only reads it. Live generation at page view is timed once as a side experiment with the same script. It is labelled "pipeline check, not proof of a server latency" and does not carry the target. The reviews are a fixed seed, so no job runs at runtime: the offline step is re-run after the seed reviews or labels change. A rebuild trigger on a new review arriving belongs to a real product, not this mock-up; the spec notes it.

**Where the output lives.** Like `intent-search/bge-m3-vs-jev/`: the offline step saves its results to JSON in its own folder, and a separate report page (the pattern of `src/app/bge-m3-vs-jev/` and `src/comparison/`) shows each candidate's summary text next to the template summary, with token counts and times, so a person can check each one. The restaurant page still shows the one chosen summary, read from the saved file at page view. The look of that box is ticket [What should the review section of the restaurant page look like?](05-review-section-look.md).

**How it is measured.** Section 6 of `research/reviews/small-model-review-summary.md`, with these values:

- `npm run build`, then `npm run start`. Never `next dev`.
- 50 warm-up requests thrown away. The first cold request is reported separately.
- At least 1,000 measured requests, at 1 and at 8 at once, rotating over all 20 restaurants.
- Nearest-rank p95 (`ceil(0.95 × n)`), all samples pooled, repeated on a second day. Never average the p95 of several runs.
- Raw times saved to JSON. Errors and timeouts are counted, not dropped.
- Reported: p50, p95, p99, max, n.
- One small Node script with `fetch` and `performance.now()`, in its own folder, no new package.

**Which machine.** This Mac (Apple M2, 16 GB, macOS) first, for the read-path p95, the offline writing and the live side experiment. A hosted service or GPU run is a later, separate step. The supervisor allowed review text to leave our servers for this mock-up (question 6 of ticket 07), so a hosted service is allowed later.

**500 ms against the note.** Worked out from section 2.2 of the note (`max tokens ≈ (0.5 - TTFT) × tokens/s`, zero network and app time, averages not p95). A summary needs about 26 to 63 output tokens.

| Hardware and model | Max output tokens at 500 ms | Fits 26 to 63? |
|---|---|---|
| H200, SEA-LION E2B FP8 / BF16 | about 165 / 142 | yes |
| H200, SEA-LION E4B BF16 | about 99 | yes |
| RTX PRO 6000, Bolt E4B with drafter | at most 151 | yes |
| RTX PRO 6000, Bolt E4B no drafter | at most 63 | borderline |
| M4 Max GPU, Gemma 4 E2B | about 64 | borderline |
| RTX 4090, Gemma 4 E2B | about 57 | borderline |
| M4 Max GPU, Gemma 4 E4B | about 10 | no |
| RTX 5070, Bolt E4B, 3K-token prompt | 0 (TTFT 548 ms) | no |
| Apple M2, LLaMA 7B Q4, 512-token prompt | 0 (reading takes 2.85 s) | no |

Live generation at 500 ms fits only on a data-centre GPU, and borderline on a top laptop. No number was found for a 2B to 4B model on this M2, so the live side experiment on this Mac is the first measurement. With the summary saved, the read path is one database read and one render, and is expected to meet 500 ms by a wide margin (to be measured, not assumed).
