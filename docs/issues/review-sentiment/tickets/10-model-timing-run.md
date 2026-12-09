# 10: Model timing run

Status: ready-for-agent
Blocked by: 09
Type: AFK

Spec: [spec.md](../spec.md), section 10.2. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

Each of the six models and the two floors is timed writing summaries on this Mac, so the report page can say how long each takes and which is the faster in a tie. This is a pipeline check, not a server latency, and carries that label.

## Acceptance criteria

- [ ] Per model: 3 warm-up requests thrown away, then 5 passes over the 20 restaurants = 100 timed requests, one request at a time, streaming on
- [ ] Saved per request: total ms, time to first token, input tokens, output tokens, finish reason; saved per run: runtime and file versions, quantisation, date, machine state
- [ ] Reported per model: p50, p95, p99, max, n (nearest rank), tokens per second, “fits 500 ms” by p95, labelled “pipeline check, not proof of a server latency”; errors counted
- [ ] A model that did not fit or run is listed with the reason; the floors are timed the same way
- [ ] Shown on the summary report page
