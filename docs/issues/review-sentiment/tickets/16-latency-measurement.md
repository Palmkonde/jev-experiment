# 16: Latency measurement

Status: ready-for-agent
Blocked by: 15
Type: AFK

Spec: [spec.md](../spec.md), section 10.1. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The 500 ms target is measured. A script times the summary route on the production build at 1 and at 8 requests at once, and also the whole restaurant page load as the page does it. Results are saved as raw times and shown on the summary report page.

## Acceptance criteria

- [ ] Production build and start, never the dev server; 50 warm-up requests thrown away; the first cold request reported apart
- [ ] At least 1,000 measured requests at each of 1 and 8 at once, rotating over all 20 restaurants; nearest-rank p95 over all pooled samples; repeated on a second day and both runs reported; never an average of p95s
- [ ] Reported: p50, p95, p99, max, n, errors and timeouts counted; the gate is p95 of the summary route under 500 ms
- [ ] Page load (menu, reviews, summary and the page document, without top-ups) measured and reported beside it, not gated, with the report saying what is in it
- [ ] Raw times saved to JSON; machine (Apple M2, 16 GB) and date noted
