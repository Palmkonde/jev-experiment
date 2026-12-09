# 09: The six models write summaries

Status: ready-for-agent
Blocked by: 08
Type: AFK

Spec: [spec.md](../spec.md), section 8.1 to 8.3 and 9.1. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

Six small models write a Thai summary for each of the 20 restaurants on this Mac, with the one fixed prompt, and the report page shows all eight methods (six models, two floors) for each restaurant, with input and output tokens and time per summary. A model that does not fit or run is shown as “did not fit” or “did not run” with the reason.

The model lists are re-read first (they were last read on 2026-12-08) and a model is swapped only if it was replaced.

## Acceptance criteria

- [ ] Runtime llama-server with Q4_K_M files, thinking off, temperature 0, output cap 400; versions, file hashes and the date saved with the results
- [ ] The Thai prompt from spec 8.3, frozen before the first run; bullets parsed as in the spec; the bullet count recorded as it comes out
- [ ] Review text only goes to the models (no stars, labels or counts); reviews newest first
- [ ] The summaries file carries 8 methods × 20 restaurants, with bullets, total ms, tokens and model version; it carries a hash of the review texts and the saved labels (with hand labels); the build fails if the extractive output is missing or stale
- [ ] The report page shows each method's summary beside the floors; method names are revealed only by the scoring page after scoring
