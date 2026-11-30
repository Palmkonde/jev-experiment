# One noul per food type: several wanted and unwanted food types from the Jev parser

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`, which already has the updated terms intent, wanted food type, unwanted food type, food type and answer. The pipeline charts and the list of adjust points are in `intent-search/PIPELINE.md`. The research behind this spec, with the test calls and the options compared, is `research/jev-multi-answer.md`.

## Problem Statement

A person types "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" with the Jev parser and expects neither พิซซ่า nor ข้าวมันไก่ menu items. The unwanted food type answer has one chosen option, so the card shows only one of the two, and the search may still show the other.

The cause is the shape of the question. The Jev parser asks each of the two questions (wanted food types, unwanted food types) as one Jev `choice`. A `choice` selects one option and spreads one probability over all its options. When a query names two unwanted food types, Jev splits that probability between them: in a test call, ข้าวมันไก่ .75 and เบอร์เกอร์/พิซซ่า .21. The search cannot tell "two unwanted food types" from "one unwanted food type and one unsure guess". The workaround in the exclusion factor (dividing by the top food type) still left the เบอร์เกอร์/พิซซ่า menu items at match confidence .73. Which food type Jev picks also moves between calls.

The wanted food types question has the same limit: "ข้าวไก่ทอด" splits .59 / .41 between ข้าวมันไก่ and ไก่ทอด, so the live tests avoid that query.

The probabilities also hurt in the other direction. A small leak of unwanted probability onto a food type the query names lowers that food type's exclusion factor, and the gate (0.8) then hides menu items that should be shown. Keeping those leaks low took 31 wordings of the unwanted question, each fix caught only by example (ไม่รีบ, ไม่ซ่า).

## Solution

The Jev parser asks each of the two questions as one yes/no question (`noul`) per food type: 15 for wanted food types and 15 for unwanted food types, all 30 in the one request the Jev parser already makes. Each food type gets its own probability, so food types no longer compete for one probability.

A food type whose probability is over 0.5 (a new adjust point, A13) is chosen: wanted, or unwanted. Several food types can be chosen. When none is over 0.5, the answer is ไม่ระบุ (wanted) or ไม่มี (unwanted).

The search reads the chosen food types, as it already does in effect for the Regex parser. A menu item matches when it has a wanted food type, or no food type is wanted, and it has no unwanted food type. Its two factors and its match confidence are 0 or 1, for both parsers. A leak below 0.5 no longer hides anything.

The two question cards show every chosen food type and the probability of each food type. They no longer show a question confidence, because Jev gives none for a `noul`.

## User Stories

1. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" to hide both the เบอร์เกอร์/พิซซ่า and the ข้าวมันไก่ menu items, so that I see none of the food I ruled out.
2. As a person searching, I want "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" to hide the เครื่องดื่ม, ไก่ทอด and เบอร์เกอร์/พิซซ่า menu items and still show ก๋วยเตี๋ยว and ส้มตำ, so that three food types written together with no spaces all count as unwanted.
3. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to hide every ไก่ทอด menu item, so that a food type I ruled out is gone.
4. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to hide ข้าวมันไก่ทอด too, so that a menu item with an unwanted food type is hidden even when its other food types are wanted.
5. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to still show ข้าวมันไก่ต้ม, so that ruling out one food type does not hide food that only shares a word with it.
6. As a person searching, I want the ไก่ทอด menu items to stay shown when I rule out only ข้าวมันไก่, so that the ไก่ inside ข้าวมันไก่ does not count as ไก่ทอด.
7. As a person searching, I want "ไม่เอาไก่ทอด เอาข้าวผัด" to show only ข้าวผัด menu items, none with ไก่ทอด, so that one query can say both what I want and what I don't.
8. As a person searching, I want "ไก่ทอดไม่รีบ" and "ไก่ทอดราคาไม่แพง" to show all 14 ไก่ทอด menu items, so that a ไม่ about speed or price does not count as an unwanted food type.
9. As a person searching, I want "เครื่องดื่มที่ไม่ซ่า" to show all 17 drink menu items, so that a ไม่ about a property of a wanted food does not count as an unwanted food type.
10. As a person searching, I want "ไก่ทอด" to show all 14 ไก่ทอด menu items, so that naming a food type never makes it unwanted.
11. As a person searching, I want "ข้าวไก่ทอด" to show both the ข้าวมันไก่ and the ไก่ทอด menu items, so that a query that fits two food types gets both.
12. As a person searching, I want the menu items for "ข้าวไก่ทอด" ordered by relatedness, so that the closest matches come first even though they all match.
13. As a person searching, I want "อยากกินอะไรก็ได้" to show every menu item within the filters, so that a query that names no food type wants every food type.
14. As a person searching, I want "ไม่ใช่พิซซ่า" to hide burgers too, so that the food type stays the finest thing the search filters on and a food type that holds two foods counts as one.
15. As a person searching, I want "อยากกินพิซซ่า" to show burgers as well, ranked below the pizzas by relatedness, for the same reason.
16. As a person searching, I want the unwanted card (ไม่เอา) to list every food type the search read as unwanted, so that I can check it understood all of my query.
17. As a person searching, I want the type card (ประเภท) to list every wanted food type, so that I can check the same for what I asked for.
18. As a person searching, I want each card, expanded, to show the probability of every food type, so that I can see how close a food type came to being chosen.
19. As a person searching, I want the ไม่ระบุ and ไม่มี rows to show 100% when chosen and 0% otherwise, so that the card says plainly when nothing was found.
20. As a person searching, I want the cards to show no question confidence, so that the page shows no number Jev did not give.
21. As a person searching, I want each menu item card to keep its line "มั่นใจ … = ประเภท … × ไม่เอา …", now with 1 or 0 for each factor, so that I can still see why a menu item is shown.
22. As a person searching, I want a Jev parser search to make one Jev call for the intent, as it does today, so that a search is no slower.
23. As a person searching with the Regex parser, I want the same menu items in the same order as today, so that switching the parser toggle compares like with like.
24. As a person searching, I want the filters (ราคาไม่เกิน, ส่งภายใน) to work as they do today, so that the new answers change only what the query is understood to mean.
25. As a developer tuning the search, I want the 0.5 cut to be one adjust point (A13) shared by both questions, so that I can move it in one place.
26. As a developer tuning the search, I want the 30 nouls built from the food type list, so that adding a food type adds both of its nouls.
27. As a developer tuning the search, I want each noul's wording to name the food type's Thai label, so that Jev knows which food type is meant, since question keys are not sent to the model.
28. As a developer tuning the search, I want the question keys to read `type_<food type key>` and `unwanted_<food type key>`, so that the raw request and response panel is easy to scan.
29. As a developer tuning the search, I want the raw request and response panel to show all 30 nouls and their answers, so that I can see each food type's probability as Jev sent it.
30. As a developer, I want the search to throw an error that names the missing question when Jev's response lacks a noul, so that a malformed response is never read as "not chosen".
31. As a developer, I want the gate (A11) left as it is, so that it still works if a factor with a probability ever comes back.
32. As a developer running `npm test`, I want tests of the 0.5 rule that run without the API key, so that the rule is checked on every test run, not only when the key is exported.
33. As a developer running the live tests, I want every live planted case to pass 5 of 5 runs before the wording is accepted, so that a wording that only passes sometimes is caught.
34. As a developer, I want the probability ranges from those runs written in the Known issues section of PIPELINE.md, so that the next wording change has numbers to compare against.
35. As a reader of the docs, I want an ADR that says why the Jev parser asks 30 nouls instead of 2 choices and why the search reads the chosen food types instead of their probabilities, so that nobody undoes the decision without knowing its trade-off.
36. As a reader of the docs, I want the pipeline charts, the worked example and the adjust point table to match the new questions and the 0-or-1 factors, so that the docs describe what the code does.
37. As a reader of the docs, I want the gate's row in the adjust point table to say it hides nothing beyond A6 now, so that its value of 0.8 does not mislead.

## Implementation Decisions

- **The Jev request.** One request, as today: state `{ query }`, the pinned model (A8). It holds 30 `noul` questions and no `choice`. The keys are `type_<food type key>` and `unwanted_<food type key>`, generated from the food type list. Each noul names the food type by its Thai label in its instructions and criteria.
- **Wording (A2).** The unwanted nouls start from the research's wording 2, which asks about "at least one food in the food type" (`research/jev-multi-answer.md`, section 3). They carry over the hints that today's unwanted wording was tuned with: the food type is rejected with a negation word such as ไม่ใช่, ไม่เอา or ยกเว้น before its name; the name of a wanted food does not count; a ไม่ about something else (ไม่รีบ, ไม่แพง, ไม่เผ็ด, ไม่ซ่า) does not count; food names may be written together with no spaces. The wanted nouls follow the same pattern, and say that a food named after a negation word is not wanted. The wording is accepted only when the bar in Testing Decisions passes.
- **A13.** A new adjust point, 0.5, shared by both questions. A food type is chosen when its noul probability is strictly greater than A13.
- **The answer contract.** Each of the two answers is `{ chosen: [key], probabilities: { key: P } }`, for both parsers.
  - The keys stay as today: the 15 food types plus ไม่ระบุ (`unspecified`) for the type answer, and plus ไม่มี (`none`) for the unwanted answer.
  - For the Jev parser, a food type's P is its noul probability. ไม่ระบุ or ไม่มี is chosen when no food type is chosen. Its P is 1 when chosen and 0 otherwise: it is worked out in code, not asked of Jev.
  - The `confidence` field leaves both answers and both parsers. After ticket 01 only the unwanted answer has lost it; ticket 02 removes it from the type answer.
  - A noul that is missing, or whose probability is not a number, makes the Jev parser throw an error that names the question, as the relatedness call already does for a missing name.
- **Matching.** Both factors read `chosen`, for both parsers; the search no longer reads `probabilities`.
  - Type factor: 1 when the menu item has a chosen wanted food type, or ไม่ระบุ is chosen; otherwise 0.
  - Exclusion factor: 0 when the menu item has a chosen unwanted food type; otherwise 1.
  - Match confidence is still type × exclusion, now 0 or 1. The workaround that divides by the top unwanted food type and uses P(ไม่มี) is removed.
  - Between ticket 01 and ticket 02 the type factor still sums the type choice's probabilities, so match confidence can still fall between 0 and 1 in that window.
- **A6, A11 and the sort.** A6 (0.5) is unchanged and hides every menu item whose match confidence is 0. The gate (A11, 0.8) stays in the code unchanged; once match confidence is 0 or 1 it hides nothing beyond A6. Relatedness then gets every shown menu item. The worst case, a query that matches all 95 seed menu items, sends 85 unique names, about 11k input tokens, under Jev's 64k per-request limit. The sort (relatedness, then match confidence, then cheapest, then fastest) and the recommended restaurants do not change.
- **The Regex parser.** Unchanged, except that its answers lose `confidence`. Its results and their order do not change.
- **The page.** Still two question cards, ประเภท and ไม่เอา. The card text no longer comes from a Jev question's instructions, since each question is now 15 nouls; each card gets a fixed Thai text for its question. The collapsed card lists every chosen food type and shows no confidence. The expanded card shows P for every option, the chosen ones marked. The match confidence line on menu item cards is unchanged.
- **Cost.** One Jev parser call of about 9k input tokens (estimated from the research's 15-noul calls, not measured), roughly $0.0004 per search at TypeSafe's listed price. Latency should stay about the same; the research's 15-noul calls took 366 to 415 ms.
- **Docs.** In `intent-search/PIPELINE.md`: chart 2 (two choices become 30 nouls), chart 4 (the 0-or-1 factors for both parsers), the worked example (replace the split-probability table), the adjust point table (new A13 row, updated A2 row, A11 row says it hides nothing beyond A6), and the Known issues bullet on leaks (rewritten with the noul probability ranges). In `intent-search/GLOSSARY.md`: match confidence and factor become 0 or 1. A new ADR in the intent-search context records the decision.

## Testing Decisions

- **What a good test is here.** Each test goes through the search function only, the one function the page and the tests already call, and asserts what a person would see: which menu items are shown or hidden, and what the two answers chose. No test calls the answer mapping or the matching directly.
- **One seam: the search function.** Three kinds of test go through it:
  - **Regex parser tests.** Existing. Unchanged, except that the check on the unwanted answer no longer expects `confidence: 1`.
  - **Canned Jev response tests.** New. The network call is stubbed to return a fixed Jev response, then a Jev parser search runs with a dummy API key. The stub must also answer the relatedness call, which follows whenever a menu item is shown. These run on every `npm test`, without the key or credits. They break the file's current "no mocks" rule, so its comment changes to say the live tests use no mocks and the canned tests check only the 0.5 rule. The cases:
    - a P of exactly 0.5 is not chosen, and 0.51 is;
    - several food types over 0.5 are all chosen;
    - when none is over 0.5, ไม่มี (or ไม่ระบุ) is chosen with P 1 and every other option has its noul P;
    - a menu item with two food types, one of them unwanted, is hidden;
    - a food type both wanted and unwanted is hidden;
    - with no wanted food type, every menu item without an unwanted food type is shown;
    - a missing noul makes the search throw an error that names it;
    - the request holds the expected noul keys, 15 unwanted ones after ticket 01 and all 30 after ticket 02.
  - **Live Jev tests.** Existing style, skipped without `TYPESAFE_API_KEY`. The question-key check changes to the new keys. Two new planted cases: "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" (no เบอร์เกอร์/พิซซ่า and no ข้าวมันไก่ menu items, ไก่ทอด menu items still shown) and "ข้าวไก่ทอด" (both ข้าวมันไก่ and ไก่ทอด menu items shown). The comments that justify a wording by the gate are updated.
- **The wording bar.** During tuning, the whole live suite runs 5 times, and every live planted case must pass all 5. The cases are: ไก่ทอด, ไก่ทอดไม่รีบ, ไก่ทอดราคาไม่แพง, เครื่องดื่มซ่าๆ, เครื่องดื่มที่ไม่ซ่า, ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า, อะไรก็ได้ที่ไม่ใช่ไก่ทอด, ไม่เอาไก่ทอด เอาข้าวผัด, and the two new ones. The noul probability ranges seen go into PIPELINE.md's Known issues. The committed suite still runs each live case once.
- **Prior art.** The Regex parser describe block and the live Jev parser describe block in the existing search test file, which assert shown and hidden planted menu items by id and food type, and the relatedness tests, which check the raw request's shape.

## Out of Scope

- Replacing match confidence with a plain yes/no match, and removing the factors, A6 or A11 (option (iii) and option (i) in the design discussion). A11 stays, with no effect.
- The other options the research compared: thresholding the existing `choice` probabilities, one request per food type, the shrinking-options loop, combined options, a `score` for the count, and splitting the query into clauses first.
- Telling the two foods inside one food type apart, such as burgers from pizzas.
- Reading price or speed words from the query, and negation in the Regex parser.
- A newer Jev model than the pinned `jev-1.13.0`.
- The relatedness question and its wording (A12).
- Candidate retrieval for a catalog bigger than one relatedness call holds.
- Updating the research note's line numbers, which point at an older commit.

## Further Notes

- The research's "current" test call used the unwanted wording from before it was retuned for the gate, so its .75 / .21 split came from the older wording. The wording 1 and wording 2 noul results (เบอร์เกอร์/พิซซ่า .41 against .90, ข้าวมันไก่ .96 against .78, ไก่ทอด leaking to .26 under wording 2) are single calls, not measured accuracy.
- Under the new rule, a P near 0.5 flips a food type between chosen and not chosen. That is the price of no longer hiding menu items on small leaks, and the reason for the 5-of-5 bar and the recorded ranges.
- One risk to watch while tuning: if wanted ไก่ทอด goes over 0.5 for "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", ไก่ทอด is the only wanted food type and it is unwanted too, so nothing is shown. The ข้าวมันไก่ต้ม check in that live case catches it.
- The glossary terms intent, wanted food type, unwanted food type, food type and answer were updated during design; question confidence was removed.
