# 02: Negation scopes, with the Regex parser

Status: resolved

**What to build:** "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", with the Regex parser, hides every ไก่ทอด menu item, and the page shows "อะไรก็ได้ที่" as the text outside negation and "ไก่ทอด" as the text inside.

To make that work, the search splits every query into the text outside its negation scopes and the text inside them, before either parser reads food types. AttaCut, run as a small Python HTTP server, splits the query into words. A negation word (A14) starts a negation scope, and a scope-ending word (A15) or the end of the query ends it, with words matched whole. The dev command and the test run start the server, or reuse one already running. The Regex parser reads its keywords outside as wanted food types and inside as unwanted food types. If the server is down, the page shows an error.

The Jev parser still asks about the whole query in this ticket; the search only adds the split to its result. ADR 0002 is written here, since this ticket is where the decision first lands.

Spec: `docs/issues/negation-scope/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01 (Bun installs and runs the intent search scripts).

- [ ] A Python tokenizer server, built on Python's standard HTTP server, loads AttaCut once and answers `GET /health` and `POST /tokenize` (`{ text }` in, `{ words }` out). It listens on 127.0.0.1 only, on `TOKENIZER_PORT`, default 8765. Its packages are pinned in its own uv lock file, with a Python version that installs without building numpy from source.
- [ ] `bun run dev` starts the tokenizer server, waits up to 60 s for `/health`, and stops the server when the dev server stops. `bun run test` does the same through Vitest's global setup.
- [ ] A tokenizer server whose `/health` already answers on the port is reused and left running. If something else holds the port, or the wait runs out, the start fails with an error naming the port and the setup step.
- [ ] `search` takes the tokenizer server's address as an option, default 127.0.0.1:8765, and its result has `split: { outside, inside }` for both parsers.
- [ ] A14 (ไม่เอา, ไม่ใช่, ไม่อยากกิน, ไม่กิน, ยกเว้น) and A15 (เอา, อยาก, ขอ, แต่) are one named value each. A negation word matches when one or more consecutive words join to exactly it. A scope-ending word matches a whole word only, never part of one.
- [ ] A tokenizer network error, non-2xx status, malformed body or no answer within 10 s makes the search, with either parser, throw an error naming the tokenizer server's address. There is no fallback.
- [ ] The Regex parser chooses keyword food types found in the outside part as wanted and those found in the inside part as unwanted, each at P 1, with ไม่ระบุ or ไม่มี when a part has none.
- [ ] The page shows the outside text and the inside text above the question cards, with an empty part shown as empty.
- [ ] Regex parser tests, through the search function with the real tokenizer server, assert the two parts and the shown and hidden planted menu items for: ของหวานไม่เอาเครื่องดื่ม, ของหวาน ไม่เอาเครื่องดื่ม, ไม่เอาไก่ทอดเอาข้าวผัด, ไม่เอาไก่ทอดขอข้าวผัด, ไม่เอาไก่ทอดพิซซ่า, ไม่เอาของหวาน, อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่, ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า, ไม่อยากกินไก่ทอดอยากกินข้าวผัด, ไก่ทอดไม่รีบ, เครื่องดื่มที่ไม่ซ่า, ขอของหวานแต่ไม่เอาบิงซู.
- [ ] The test that said the Regex parser reads no negation now asserts that "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" hides ไก่ทอด. The Regex parser's other existing results are unchanged.
- [ ] A search given a tokenizer address where nothing listens rejects, with either parser, with an error naming that address.
- [ ] The canned Jev response tests stub only Jev's URL and still pass, with their split going to the real tokenizer server.
- [ ] `intent-search/PIPELINE.md` matches the code:
  - chart 1 shows the split step;
  - chart 3 shows the Regex parser reading negation;
  - chart 6 shows the tokenizer server;
  - the adjust point table has A14 and A15;
  - the Data rules say the tests need Python and uv;
  - the Known issues record "ไม่เอาไก่ทอดข้าวผัดก็ได้" as a known miss and "ขอของหวานแต่ไม่เอาบิงซู" as hiding every dessert.
- [ ] A new ADR, `intent-search/docs/adr/0002-negation-scope-split.md`, records:
  - why the split is done in code, not by Jev;
  - the two parser requests planned in ticket 03, which replace ADR 0001's one request;
  - AttaCut over the tokenizer built into Node, with the reason "try a learned tokenizer first, switch to the built-in one if real queries show no difference";
  - the prototype result that all three tokenizers gave the same split on 12 queries.

  Its Status line says the Jev half follows in ticket 03.

## Answer

Done in 98a8d3c, with review fixes in 8ab9fb9 and b6af13b. Server reuse, a held port, missing uv, the 60 s start timeout and the 10 s tokenizer timeout were checked by hand only.
