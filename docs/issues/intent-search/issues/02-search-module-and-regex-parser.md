# 02 Search module and Regex parser

Status: ready-for-agent
Blocked by: 01

Spec: `docs/issues/intent-search/spec.md` (Domain rules, Parsers › Regex parser, Scoring, Testing Decisions). Charts 1, 3, 4 and the adjust-point table: `intent-search/PIPELINE.md`.

## What to build

The search module, the single deep module of the app, with the Regex parser behind it.

- One function the page and tests call: a DB handle, a query, a parser name (`regex` or `jev`), and an options object (`{ apiKey }`, used by ticket 03). It returns the answers, the raw request and response (for regex, the answers themselves), the price number cap if any, the shown menu items (with restaurant, distance, delivery time, three factors, match confidence) and the recommended restaurants.
- For `jev`, throw an Error saying the Jev parser is not built yet. Ticket 03 replaces that branch.
- Answers use one shape for both parsers: for each of `type`, `budget`, `urgency`, the chosen option(s), the question confidence, and a probability for every option. Option keys are English (Jev's choice keys must be English); Thai labels live in the shared constants module. Write the result shape as a short comment at the top of the module: tickets 03 and 04 build on it.
- Regex parser, price number override (A9), delivery time (A5), the three factors, filtering at A6 and sorting, and recommended restaurants (A7), all as the spec says. Each adjust point is one named value in the shared constants module.

## Acceptance criteria

- [ ] Tests call the search with a query and `regex`, against the real seed file in a fresh `:memory:` DB, and assert what a person would see. Cover every planted case in the spec's Testing Decisions, plus spec user stories 14, 17, 18 and 21.
- [ ] No test checks regex internals, SQL or how answers are built.
- [ ] `npm test` passes offline.
