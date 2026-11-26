# 03 Jev parser

Status: ready-for-agent
Blocked by: 02

Spec: `docs/issues/intent-search/spec.md` (Parsers › Jev parser, API contract, Testing Decisions, Further Notes). Chart 2 and A2, A8: `intent-search/PIPELINE.md`. Jev HTTP request and response shape: the exploration notes named in your prompt.

## What to build

Replace the `jev` branch of the search module (ticket 02) with a real Jev parser.

- One request per search to TypeSafe's system-one endpoint, with built-in `fetch`, `state = { query }`, the model pinned to `jev-1.13.0` (A8), and the key from the options object as a Bearer token.
- Three Thai questions with Thai criteria (A2): `type` as `choice` over the 15 food types plus `ไม่ระบุ`, `budget` and `urgency` as `score` over their 4 levels in order. The lowest level is described as "the query does not talk about price / speed". Choice keys stay English.
- Map Jev's response into the same answers shape the Regex parser returns, so the same scoring runs. The price number override (A9) applies the same way.
- The raw request and response in the result are the exact JSON sent and received.
- No key, auth error, network error or timeout: throw an Error with a message the page can show.

## Acceptance criteria

- [ ] Jev test cases call the live API through the search seam, no mocks. They are skipped when `TYPESAFE_API_KEY` is not set. They assert loosely (for example "the planted 65 บาท ไก่ทอด is shown; the 95 บาท one is not").
- [ ] An offline test: Jev mode with no key gives a clear error; regex mode still works.
- [ ] `npm test` passes offline (Jev cases skipped). Do not run the live cases: they spend the user's credits.
