# 01: How do TypeSafe's docs and cookbooks ask Jev whether items go together?

Type: research
Status: open
Blocked by: None

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What do TypeSafe's primary sources say about asking Jev whether a candidate item goes with a set of items already chosen? Primary sources are docs.typesafe.ai (primitives, models, cookbooks such as the shopping cart, line-by-line search and parallel questions), the OpenAPI spec and the SDKs.

Find out:

- How to put a basket in the request's `state`: as text, as a list of names, or as structured fields. Say what each shape changes, if the docs say.
- Whether a documented pattern exists for pairing, complementing or recommending items. Compare it with one `noul` per candidate item, all in one request.
- Whether the original query can sit beside the basket in `state` without steering a "goes with" question.
- The limits that apply to a few `noul`s with a basket in `state`, about 6 per restaurant in the seed: the per-request and per-question context limits, and the documented input-token cost and latency.

`research/jev-multi-answer.md` already covers the question types and the one-noul-per-thing pattern: link it, don't repeat it. Save the findings as one Markdown file under `research/`, with a source for every claim. Leave the choice of wording to [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md).
