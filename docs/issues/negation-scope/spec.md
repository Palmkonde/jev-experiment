# Negation scope: split the query at negation words before reading food types

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`, which already has the new terms negation word and negation scope. The pipeline charts and the list of adjust points are in `intent-search/PIPELINE.md`. The decision this spec partly replaces is `intent-search/docs/adr/0001-one-noul-per-food-type.md`.

## Problem Statement

A person types "ของหวานไม่เอาเครื่องดื่ม" with the Jev parser and expects dessert menu items and no drinks. The search reads ของหวาน as an unwanted food type too, so it shows every menu item except desserts and drinks: the opposite of what the person asked for desserts.

The cause is that each of the Jev parser's 30 nouls sees the whole query, and nothing tells Jev where a negation word stops. In single test calls, wanted ของหวาน was .50 and unwanted ของหวาน .68 for "ของหวาน ไม่เอาเครื่องดื่ม", and .40 and .80 for "ของหวานไม่เอาเครื่องดื่ม". No planted case puts a wanted food type before the negation word, so the live suite never caught it. People rarely type spaces, so the space cannot be relied on to separate the two.

Moving the cut (A13) does not help: unwanted ของหวาน is over it, and a food type both wanted and unwanted is hidden. Comparing the two probabilities does not help either: .68 beats .50.

The Regex parser reads no negation at all: "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" still shows ไก่ทอด, so the parser toggle compares two parsers that disagree about negation as well as about food names.

## Solution

Before either parser reads food types, the search splits the query into two parts: the text outside every negation scope and the text inside them. The split is done in code, not by Jev. AttaCut, a Thai word tokenizer, splits the query into words. A negation scope starts at a negation word (ไม่เอา, ไม่ใช่, ไม่อยากกิน, ไม่กิน, ยกเว้น) and ends at the next scope-ending word (เอา, อยาก, ขอ, แต่) or at the end of the query. Words are matched whole, so the ขอ at the start of ของหวาน never ends a negation scope.

The Jev parser asks its 15 wanted nouls about the outside part and its 15 unwanted nouls about the inside part, as two requests sent in parallel. A part with no text is not asked. The Regex parser reads its keywords the same way: keywords outside are wanted food types, keywords inside are unwanted food types. Both parsers now handle negation the same way, so the parser toggle compares only how each one recognises food names.

The page shows the two parts above the question cards, so a person can see where the search thinks a negation starts and ends.

AttaCut runs as a small Python HTTP server on the developer's machine. The dev command and the test run start it, or reuse one already running. Bun installs the packages and runs the scripts of the intent search; Node stays the runtime.

## User Stories

1. As a person searching, I want "ของหวานไม่เอาเครื่องดื่ม" to show dessert menu items and no drinks, so that the food type I name before a negation word stays wanted.
2. As a person searching, I want "ของหวาน ไม่เอาเครื่องดื่ม", with a space, to give the same menu items, so that typing a space changes nothing.
3. As a person searching, I want "ไม่เอาของหวาน" to hide every dessert menu item, so that a negation word covers a food name even when the name starts with a scope-ending word (ของ starts with ขอ).
4. As a person searching, I want "ไม่เอาไก่ทอดเอาข้าวผัด" and "ไม่เอาไก่ทอดขอข้าวผัด" to show only ข้าวผัด menu items, none with ไก่ทอด, so that เอา and ขอ end the negation.
5. As a person searching, I want "ไม่อยากกินไก่ทอดอยากกินข้าวผัด" to show ข้าวผัด menu items and no ไก่ทอด, so that อยาก ends the negation too.
6. As a person searching, I want "ไม่เอาไก่ทอดพิซซ่า" to hide both the ไก่ทอด and the เบอร์เกอร์/พิซซ่า menu items, so that one negation word covers every food named after it.
7. As a person searching, I want "ขอของหวานแต่ไม่เอาบิงซู" to read ของหวาน as wanted and บิงซู as unwanted, so that แต่ and a later negation word are read in order.
8. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" to keep hiding เบอร์เกอร์/พิซซ่า and ข้าวมันไก่ and showing ไก่ทอด, so that this change does not break it.
9. As a person searching, I want "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" to keep hiding เครื่องดื่ม, ไก่ทอด and เบอร์เกอร์/พิซซ่า and showing ก๋วยเตี๋ยว and ส้มตำ, so that a wanted part with no food name still wants every food type.
10. As a person searching, I want "ไก่ทอดไม่รีบ", "ไก่ทอดราคาไม่แพง" and "เครื่องดื่มที่ไม่ซ่า" to keep showing all their menu items, so that ไม่ on its own is never a negation word.
11. As a person searching, I want "ไก่ทอด", "ข้าวไก่ทอด" and "เครื่องดื่มซ่าๆ" to show the same menu items as today, so that a query with no negation word is read as before.
12. As a person searching, I want ไม่กิน to count as a negation word like ไม่เอา, ไม่ใช่, ไม่อยากกิน and ยกเว้น, so that the common ways of saying "not this food" all work.
13. As a person searching with the Regex parser, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to hide every ไก่ทอด menu item, so that the Regex parser reads negation too.
14. As a person searching with the Regex parser, I want "ไม่เอาไก่ทอดเอาข้าวผัด" to show only ข้าวผัด menu items, so that a keyword after a scope-ending word is wanted again.
15. As a person searching with the Regex parser, I want its unwanted answer to choose every keyword food type found inside a negation scope, with P 1, and ไม่มี when there is none, so that its answer has the same shape as before.
16. As a person comparing parsers, I want both parsers to use the same split, so that switching the toggle compares only how each one recognises food names.
17. As a person searching, I want the page to show the text outside negation and the text inside negation above the question cards, so that I can see where the search thinks my negation starts and ends.
18. As a person searching, I want an empty part shown as empty, so that a query with no negation word plainly has nothing inside negation.
19. As a person searching, I want the raw request and response panel to label each pair as wanted, unwanted or relatedness, so that I can tell the requests apart.
20. As a person searching, I want a query with no negation word to make one parser request, so that most searches cost about half today's parser tokens.
21. As a person searching, I want the two parser requests sent at the same time, so that a query with a negation word is not much slower than one without.
22. As a person searching, I want the relatedness question still asked about the whole query, so that relatedness ranks menu items against everything I typed.
23. As a person searching, I want the filters, the gate, the sort and the recommended restaurants to work as today, so that only the reading of the query changes.
24. As a person searching, I want an error on the page when the word tokenizer is down or does not answer within 10 s, so that a search never quietly reads the query without negation.
25. As a reader of the docs, I want "ไม่เอาไก่ทอดข้าวผัดก็ได้" recorded as a known miss (ข้าวผัด is read as unwanted), so that nobody mistakes it for a new bug; today's Jev parser misses it too.
26. As a reader of the docs, I want the limit "ขอของหวานแต่ไม่เอาบิงซู hides every dessert" recorded, so that it is clear that food type is still the finest thing the search filters on.
27. As a developer, I want `bun run dev` to start the tokenizer server and the dev server together, and stop the tokenizer server when the dev server stops, so that one command runs the whole app.
28. As a developer, I want `bun run test` to start the tokenizer server for the tests, so that the split is tested on every run.
29. As a developer, I want a running tokenizer server reused when its health check answers, so that I can run the tests while the dev server is open.
30. As a developer, I want a clear error naming the port when something else holds the tokenizer port, so that I know what to free or change.
31. As a developer, I want the start to wait up to 60 s for AttaCut to load, so that a slow first start (31 s measured) does not fail.
32. As a developer, I want the tests to fail with an error naming the setup step when Python, uv or AttaCut is missing, so that a missing setup is never mistaken for passing tests.
33. As a developer, I want the tokenizer server to listen on 127.0.0.1 only, so that nothing outside my machine can reach it.
34. As a developer, I want the tokenizer port read from `TOKENIZER_PORT`, defaulting to 8765, so that I can move it when the port is taken.
35. As a developer, I want the Python packages pinned in a lock file, so that the same AttaCut and PyTorch versions run on every machine.
36. As a developer, I want `bun install` to set up the intent search and `bun.lock` to replace `package-lock.json`, so that the project has one package manager.
37. As a developer, I want Vite, Vitest and the search to keep running on Node, so that the seed data still loads through `node:sqlite`, which Bun's runtime does not have.
38. As a developer, I want the research site left on npm, so that this change touches only the intent search.
39. As a developer tuning the search, I want the negation words (A14) and the scope-ending words (A15) to be one adjust point each, so that I can add a word in one place.
40. As a developer tuning the search, I want one wording template (A2) shared by the wanted and unwanted nouls, asking only whether the text names a food of that food type, so that negation is no longer tuned into the wording.
41. As a developer tuning the search, I want the shared wording accepted only when every live planted case passes 5 runs out of 5, so that a wording that passes only sometimes is caught.
42. As a developer, I want the noul probability ranges from those 5 runs written in PIPELINE.md Known issues, so that the next wording change has numbers to compare against.
43. As a reader of the docs, I want ADR 0002 to say why the split is done in code, why there are two parser requests, and why AttaCut was chosen over the tokenizer built into Node, so that nobody undoes it without knowing the trade-off.
44. As a reader of the docs, I want ADR 0001 marked as partly replaced, so that its "one request" decision is not read as current.
45. As a reader of the docs, I want the pipeline charts and the adjust point table to match the code, so that the docs describe what the search does.

## Implementation Decisions

- **Package manager.** Bun installs the intent search's packages and runs its scripts; `bun.lock` replaces `package-lock.json`; the script names stay `dev` and `test`. Vite, Vitest and the search keep running on Node, because Bun's runtime has no `node:sqlite` (checked: "No such built-in module: node:sqlite"). `bun run test` already passes on the current code. The research site keeps npm.
- **The tokenizer server.** A small Python HTTP server built on Python's standard `http.server`, no web framework. It loads AttaCut once at start. The prototype called AttaCut through PyThaiNLP's word tokenizer with the `attacut` engine (PyThaiNLP 5.4.0, attacut 1.0.6, PyTorch 2.15). It is its own uv project inside the intent search, with a lock file. Its contract:
  - `GET /health` answers 200 once the model has loaded.
  - `POST /tokenize` takes `{ "text": string }` and returns `{ "words": [string] }`.
  - It listens on 127.0.0.1 only, on `TOKENIZER_PORT` from the intent search's `.env`, default 8765.
- **Starting the server.** One start routine, used by the dev server plugin and by Vitest's global setup:
  - If `/health` answers on the port, reuse that server and leave it running afterwards.
  - Otherwise start the server through uv, wait up to 60 s for `/health`, and stop it when the dev server or the test run ends.
  - If the port is held by something that is not the tokenizer server, or the wait runs out, fail with an error that names the port and the setup step.
- **The search's contract.** `search` takes the tokenizer server's address as an option, as it takes the API key, defaulting to 127.0.0.1:8765. Its result gains `split: { outside, inside }`, two strings: the text outside every negation scope and the text inside them. Several scopes on one side are joined with a space. Scope-ending words stay in the outside text.
- **The split rule (A14, A15).** The query goes to the tokenizer server, then:
  - A14, negation words: ไม่เอา, ไม่ใช่, ไม่อยากกิน, ไม่กิน, ยกเว้น.
  - A15, scope-ending words: เอา, อยาก, ขอ, แต่.
  - A word matches only whole. A negation word matches when one or more consecutive words join to exactly it, because tokenizers differ: AttaCut gives ไม่ · ใช่, the tokenizer built into Node gives ไม่ใช่.
  - A negation scope runs from a negation word to the next scope-ending word that is not part of a negation word, or to the end of the query.
  - The core of the rule, trimmed from the prototype:

    ```js
    // words: the tokenizer's words for the query
    for (let i = 0; i < words.length; ) {
      const n = negationWordAt(words, i);      // number of words it joins, or 0
      if (n) { inScope = true; i += n; continue; }
      if (inScope && SCOPE_ENDING_WORDS.includes(words[i])) inScope = false;
      (inScope ? inside : outside).push(words[i]);
      i++;
    }
    ```

- **Tokenizer failure.** A network error, a non-2xx status, a malformed body or no answer within 10 s makes the search throw an error the page shows, naming the tokenizer server's address. This applies to both parsers. There is no quiet fallback to another tokenizer and no search without the split.
- **The Regex parser.** Food type keywords (A1) are matched as today, but separately in each part: keywords in the outside part give the type answer, keywords in the inside part give the unwanted answer, each chosen food type at P 1, ไม่ระบุ or ไม่มี when a part has none.
- **The Jev parser.** Two requests, sent in parallel, each with the pinned model (A8):
  - The wanted request has state `{ query: <outside part> }` and the 15 `type_<food type key>` nouls.
  - The unwanted request has state `{ query: <inside part> }` and the 15 `unwanted_<food type key>` nouls.
  - A part that is empty or only spaces is not sent. Its answer is ไม่ระบุ or ไม่มี at P 1, with every food type at P 0.
  - The question keys, the A13 cut, the answer shape and the error for a missing or non-numeric noul are unchanged.
- **Wording (A2).** One template shared by both requests. It names the food type's Thai label and asks only whether the text names a food of that food type, with no negation hints. It drops today's whole-name sentence, which worked against "ข้าวไก่ทอด" also choosing ข้าวมันไก่. With the split, the unwanted part for "ไม่เอาไก่ทอดเอาข้าวผัด" is just "ไก่ทอด", and on that text the wanted ข้าวมันไก่ noul gives .14 to .17 today, so the old leak may not return. The wording is accepted only when the bar in Testing Decisions passes.
- **Raw request and response.** After the Jev parser, the result's raw value becomes `{ wanted, unwanted }`, each `{ request, response }` or null when that part was not sent. The relatedness pair stays as it is. The Regex parser's raw value is unchanged.
- **The page.** Above the question cards, the page shows the outside text and the inside text, with an empty part shown as empty. The raw panel labels each pair wanted, unwanted or relatedness. The question cards and menu item cards are unchanged.
- **Unchanged.** The A13 cut, the 0-or-1 factors, A6, the gate (A11), the relatedness question (A12), asked about the whole query, the sort, the recommended restaurants and the filters.
- **Cost.** One parser request with 30 nouls measured 15,623 input tokens. A query with no negation word now sends one request of 15 nouls, estimated at about 7.8k input tokens. A query with both parts sends about the same total as today, in two requests sent in parallel.
- **Docs.**
  - In `intent-search/PIPELINE.md`: chart 1 gains the split step; chart 2 shows the two requests per part; chart 3 shows the Regex parser reading negation; chart 6 shows the tokenizer server. The adjust point table gets A14 and A15 rows and an updated A2 row. The Data rules say `bun run test` and that tests need Python. The Known issues get the noul ranges, the known miss and the within-food-type limit.
  - `intent-search/GLOSSARY.md` already has negation word and negation scope.
  - A new ADR 0002 in the intent search context records: the split in code; the two parser requests, which replace ADR 0001's one request; and AttaCut over the tokenizer built into Node. Its reason for AttaCut: try a learned tokenizer first, and switch to the built-in one if real queries show no difference.
  - ADR 0001's status says its one-request decision is replaced by ADR 0002.

## Testing Decisions

- **What a good test is here.** Each test goes through the search function only, and asserts what a person would see: which menu items are shown or hidden, what the two answers chose, and the two parts of the split. No test calls the split, the tokenizer client, the Python server or the start routine directly.
- **One seam: the search function.**
  - **Regex parser tests** use the real tokenizer server, started by Vitest's global setup. They run on every `bun run test` and check the split patterns, asserting the two parts and the shown and hidden planted menu items:
    - ของหวานไม่เอาเครื่องดื่ม, and ของหวาน ไม่เอาเครื่องดื่ม with a space
    - ไม่เอาไก่ทอดเอาข้าวผัด
    - ไม่เอาไก่ทอดขอข้าวผัด
    - ไม่เอาไก่ทอดพิซซ่า
    - ไม่เอาของหวาน
    - อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่
    - ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า
    - ไม่อยากกินไก่ทอดอยากกินข้าวผัด
    - ไก่ทอดไม่รีบ
    - เครื่องดื่มที่ไม่ซ่า
    - ขอของหวานแต่ไม่เอาบิงซู
  - The existing test that says the Regex parser reads no negation flips: "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" now hides ไก่ทอด.
  - **Tokenizer failure** is tested by giving the search an address where nothing listens: it rejects with an error naming that address, for both parsers.
  - **Canned Jev response tests** stub only Jev's URL and let the tokenizer calls reach the real server. They check, besides today's A13 cases:
    - the wanted request holds only the 15 `type_` nouls with the outside part as its state, and the unwanted request only the 15 `unwanted_` nouls with the inside part;
    - a query with no negation word sends one parser request, and its unwanted answer is ไม่มี at P 1;
    - a query that is only a negation scope sends no wanted request, and its type answer is ไม่ระบุ at P 1.
  - **Live Jev tests** keep their style and stay skipped without `TYPESAFE_API_KEY`. The question-key check changes to the two requests. Two new planted cases: "ของหวานไม่เอาเครื่องดื่ม" shows dessert menu items and no drinks; "ไม่เอาของหวาน" shows no dessert menu items.
- **Known misses are not tests.** "ไม่เอาไก่ทอดข้าวผัดก็ได้" is recorded in Known issues, not asserted, so that its wrong outcome is not locked in.
- **The wording bar.** During tuning, the whole live suite runs 5 times, and every live planted case must pass all 5. The noul probability ranges seen go into PIPELINE.md Known issues. The committed suite still runs each live case once.
- **Prior art.** The Regex parser describe block, the canned Jev response describe block (with its stubbed network call) and the live Jev parser describe block in the existing search test file, which assert shown and hidden planted menu items by id and food type.

## Out of Scope

- Running the search on Bun's runtime, which would mean rewriting the seed data loader for `bun:sqlite`. Moving the research site off npm.
- Negation words beyond the five chosen, such as งด and ห้าม.
- Permission phrasings after a food, such as "ไม่เอาไก่ทอดข้าวผัดก็ได้": a known miss.
- Recognising foods in code with a tokenizer and a food word list, for example to make the Regex parser smarter.
- Telling foods inside one food type apart, such as บิงซู from other desserts.
- The A13 cut, the factors, the gate, the relatedness question and the sort.
- Running the tokenizer server anywhere but a developer's machine.
- Comparing tokenizers on real queries, which is the condition in ADR 0002 for switching tokenizer.

## Further Notes

- **The prototype split.** It ran on 12 no-space queries with three tokenizers: AttaCut, PyThaiNLP's newmm, and the one built into Node (`Intl.Segmenter`). All three gave the same two parts on every query; they differed only in how they cut food names. Only "ไม่เอาไก่ทอดข้าวผัดก็ได้" was split wrong, and today's Jev parser gets it wrong too (ข้าวผัด unwanted .60).
- **Matching parts of words fails.** A version that matched words as parts of the text turned "ไม่เอาของหวาน" into a wanted dessert, because ของ starts with ขอ. Hence whole words only.
- **AttaCut's cost.** About 2 to 6 s to start warm and 31 s on the first run, then about 1 ms per query. When the prototype environment was built, uv built numpy 1.26.4 from source; pin a Python version that has a ready-built numpy for AttaCut's needs.
- **Not yet measured.** No Jev request has yet been sent the outside or inside part alone, so the shared wording is untested live.
- **One risk to watch while tuning.** On its own, the outside part "ข้าวอะไรก็ได้ที่" might push a rice food type over 0.5 as wanted, which would hide ก๋วยเตี๋ยว and ส้มตำ. Today, seeing the whole query, no wanted noul goes over .07.
- **Single calls.** The numbers in the Problem Statement and above are from one call each, not ranges.
