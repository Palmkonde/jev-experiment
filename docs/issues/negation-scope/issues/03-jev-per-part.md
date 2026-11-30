# 03: The Jev parser asks about each part

Status: resolved

**What to build:** "ของหวานไม่เอาเครื่องดื่ม", with the Jev parser, shows dessert menu items and no drinks, and "ไม่เอาของหวาน" shows no dessert menu items.

To make that work, the Jev parser asks its 15 wanted nouls about the text outside negation and its 15 unwanted nouls about the text inside, as two requests sent in parallel. A part that is empty is not sent, so a query with no negation word makes one parser request. Both requests share one wording template (A2), which asks only whether the text names a food of that food type. The raw request and response panel labels each pair. The shared wording is accepted only when every live planted case passes 5 runs out of 5.

Spec: `docs/issues/negation-scope/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 02 (Negation scopes, with the Regex parser).

- [ ] The wanted request has state `{ query: <outside part> }` and only the 15 `type_<food type key>` nouls. The unwanted request has state `{ query: <inside part> }` and only the 15 `unwanted_<food type key>` nouls. Both use the pinned model and are sent in parallel.
- [ ] A part that is empty or only spaces is not sent. Its answer is ไม่ระบุ or ไม่มี at P 1, with every food type at P 0.
- [ ] The question keys, the A13 cut, the answer shape and the error naming a missing or non-numeric noul are unchanged. The relatedness question is still asked about the whole query.
- [ ] After the Jev parser, the result's raw value is `{ wanted, unwanted }`, each `{ request, response }` or null when not sent. The page's raw panel labels each pair wanted, unwanted or relatedness.
- [ ] A2 is one wording template shared by both requests. It names the food type's Thai label, asks only whether the text names a food of that food type, and has no negation hints and no whole-name sentence.
- [ ] Canned Jev response tests, through the search function with only Jev's URL stubbed, check:
  - each request's nouls and state;
  - a query with no negation word sends one parser request and answers ไม่มี at P 1;
  - a query that is only a negation scope sends no wanted request and answers ไม่ระบุ at P 1;
  - today's A13 cases still hold.
- [ ] Two new live planted cases: "ของหวานไม่เอาเครื่องดื่ม" shows dessert menu items and no drinks; "ไม่เอาของหวาน" shows no dessert menu items. The live question-key check expects the two requests.
- [ ] With the key exported, the whole live suite passes 5 runs out of 5, including the two new cases and "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า", which must still show ก๋วยเตี๋ยว and ส้มตำ.
- [ ] `intent-search/PIPELINE.md` matches the code:
  - chart 2 shows the two requests, one per part;
  - the A2 row describes the shared template;
  - the worked example and the Known issues give the noul probability ranges from the 5 runs;
  - the cost note gives the input tokens of a one-part and a two-part search, measured from those runs.
- [ ] ADR 0002's Status line says both halves are built. ADR 0001's Status line says its one-request decision is replaced by ADR 0002.

## Answer

Done in b2969c1. The live suite passed 5 runs out of 5 (75 of 75 each). The raw panel labels were not viewed in a browser, and the edited charts were not rendered. After review: AttaCut can glue ขอ to a neighbouring word, so the negation scope does not end; recorded in PIPELINE.md Known issues.
