# 01: Unwanted food types: one noul per food type

Status: resolved

**What to build:** "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่", with the Jev parser, hides both the เบอร์เกอร์/พิซซ่า and the ข้าวมันไก่ menu items, and the ไม่เอา card lists both. To make that work, the Jev parser asks the unwanted food types question as one noul per food type (15 nouls) instead of one `choice`. The 15 nouls go in the same single request as the type `choice`, which does not change in this ticket. A food type with a noul probability over A13 (0.5, a new adjust point) is chosen as unwanted. Several food types can be chosen, and ไม่มี is chosen when none is. The exclusion factor becomes 0 or 1, read from the chosen unwanted food types for both parsers. The workaround that divides by the top food type goes. The ไม่เอา card shows every chosen food type and no question confidence. The unwanted wording is tuned until every unwanted live case passes 5 of 5 runs. The ADR for the whole decision is written here, since this ticket is where it first lands.

Spec: `docs/issues/noul-per-food-type/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** None (can start immediately).

- [x] The Jev parser's one request holds the type `choice`, unchanged, and 15 unwanted nouls keyed `unwanted_<food type key>`, generated from the food type list. Each noul names the food type's Thai label.
- [x] A13 is one named value, 0.5. An unwanted food type is chosen when its noul probability is strictly greater than A13.
- [x] The unwanted answer is `{ chosen, probabilities }` for both parsers: P for each food type (the noul probability for the Jev parser), plus ไม่มี with P 1 when no food type is chosen and 0 otherwise. It has no `confidence`. The type answer keeps its `confidence` until ticket 02.
- [x] A missing or non-numeric unwanted noul makes the search throw an error that names the question.
- [x] The exclusion factor is 0 when the menu item has a chosen unwanted food type and 1 otherwise, for both parsers. The divide-by-top workaround and its comment are gone. The Regex parser's results do not change.
- [x] The ไม่เอา card has a fixed Thai card text, lists every chosen unwanted food type, and shows no question confidence. The ประเภท card does not change.
- [x] New canned Jev response tests go through the search function with the network call stubbed and a dummy key, the relatedness call answered too. They run on every `npm test` without `TYPESAFE_API_KEY`, and check:
  - an unwanted P of exactly 0.5 is not chosen and 0.51 is;
  - several unwanted food types over 0.5 are all chosen and their menu items hidden;
  - with none over 0.5, ไม่มี is chosen with P 1;
  - a menu item with two food types, one of them unwanted, is hidden;
  - a missing unwanted noul throws an error naming it;
  - the request holds the 15 unwanted noul keys beside the type question.
- [ ] The test file's "no mocks" comment says the live tests use no mocks and the canned tests check only the 0.5 rule.
- [x] A new live planted case: "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" shows no เบอร์เกอร์/พิซซ่า and no ข้าวมันไก่ menu items, and still shows ไก่ทอด menu items.
- [x] The live question-key check expects `type` plus the 15 unwanted keys.
- [x] The unwanted wording (A2) starts from the research's wording 2 and carries over today's tuned hints: a negation word before the name, a wanted food's name does not count, a ไม่ about something else does not count, names may be written with no spaces.
- [x] With the key exported, the whole live suite passes 5 runs out of 5, including the new case.
- [x] `intent-search/PIPELINE.md` matches the code. Chart 2 shows the unwanted question as 15 nouls. Chart 4 and the worked example show the 0-or-1 exclusion factor. The adjust point table has an A13 row and an updated A2 row. The Known issues bullet on leaks gives the unwanted noul probability ranges from the 5 runs.
- [x] A new ADR, `intent-search/docs/adr/0001-one-noul-per-food-type.md`, records: why 30 nouls in one request instead of 2 choices; why the search reads the chosen food types instead of their probabilities (the design's option (b) over option (a)); the A13 cut; and why the gate stays. It links to `research/jev-multi-answer.md`.

## Answer

Built in 14abff3; review fixes in 41b8b4c. The live suite's 5-of-5 runs were done by the ticket's implementer. Boxes about the type `choice` and the 15 unwanted keys were checked at 14abff3: ticket 02 has since replaced them with 30 nouls.

Left unticked: the "no mocks" comment box. The comment says the live tests use no mocks, but 41b8b4c removed the claim that the canned tests check only the 0.5 rule, since they also check the missing-noul error and the request's keys.
