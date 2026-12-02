# Split the query at negation words in code

Date: 2026-11-30

Status: accepted. The split is built, with the Regex parser's reading of it. The "Two parser requests" section is replaced by [ADR 0003](./0003-unwanted-per-menu-item.md).

## Context

Each of the Jev parser's 30 nouls (ADR 0001) saw the whole query, and nothing told Jev where a negation word stops. "ของหวานไม่เอาเครื่องดื่ม" wants dessert and no drinks, but in single test calls wanted ของหวาน was .40 and unwanted ของหวาน .80 (.50 and .68 with a space), so the search hid the very food type the person asked for. People rarely type spaces, so the space cannot separate the two. Moving the cut (A13) does not help, since unwanted ของหวาน is over it, and neither does comparing the two probabilities: .68 beats .50. The Regex parser read no negation at all.

## Decision

### The split is done in code, not by Jev

Before either parser reads food types, the search splits the query into the text outside every negation scope and the text inside them. A negation scope runs from a negation word (A14) to the next scope-ending word (A15) or the end of the query. Where a scope stops is then a rule anyone can read and change in one place, the page can show the two parts, and both parsers handle negation the same way, so the parser toggle compares only how each recognises food names.

### Two parser requests

Replaced by [ADR 0003](./0003-unwanted-per-menu-item.md): the Jev parser now sends only the wanted request, and the text inside negation goes to an unwanted question per menu item name.

The Jev parser asks its 15 wanted nouls about the outside part and its 15 unwanted nouls about the inside part, as two requests sent in parallel, not sending a part that is empty. Jev takes one state per request, so each part needs its own. This replaces ADR 0001's decision to keep all 30 nouls in one request.

### AttaCut, not the tokenizer built into Node

Words are matched whole, so the query has to be cut into words: matching parts of the text turned "ไม่เอาของหวาน" into a wanted dessert, because ของ starts with ขอ. Node has a tokenizer built in (`Intl.Segmenter`), which would need no extra process. A prototype split 12 no-space queries with AttaCut, PyThaiNLP's newmm and `Intl.Segmenter`: all three gave the same two parts on every query and differed only in how they cut food names. AttaCut is chosen anyway: try a learned tokenizer first, and switch to the built-in one if real queries show no difference.

## Consequences

- AttaCut is Python, so the search needs a second process: a small HTTP server in `intent-search/tokenizer`, with its own uv lock file, on 127.0.0.1 only. The dev server and the test run start it. Running the app and the tests now needs Python and uv, and a PyTorch download (the environment is about 700 MB).
- AttaCut takes a few seconds to load (about half a minute the first time), then about 1 ms per query.
- AttaCut can join a scope-ending word to its neighbour ("ไม่เอาไก่ทอดขอพิซซ่า" gives ทอดขอ, "ไม่เอาบิงซูขอกาแฟ" gives ขอกาแฟ), so the negation scope never ends (PIPELINE.md Known issues). `Intl.Segmenter` cuts ขอ off in both, a difference that counts toward the switch above. Only these queries and "ไม่เอาไก่ทอดขอข้าวผัด", which both cut right, were compared since the prototype.
- When the tokenizer fails, the search fails, with either parser. There is no fallback: a quiet one would read a query without negation.
- The rule only knows its listed words. A negation word not on the list is not seen, and a food after "ก็ได้"-style permission stays inside the scope (PIPELINE.md Known issues).
