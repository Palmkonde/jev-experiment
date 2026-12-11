# 01: How do TypeSafe's docs and cookbooks ask Jev whether items go together?

Type: research
Status: resolved
Blocked by: None

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What do TypeSafe's primary sources say about asking Jev whether a candidate item goes with a set of items already chosen? Primary sources are docs.typesafe.ai (primitives, models, cookbooks such as the shopping cart, line-by-line search and parallel questions), the OpenAPI spec and the SDKs.

Find out:

- How to put a basket in the request's `state`: as text, as a list of names, or as structured fields. Say what each shape changes, if the docs say.
- Whether a documented pattern exists for pairing, complementing or recommending items. Compare it with one `noul` per candidate item, all in one request.
- Whether the original query can sit beside the basket in `state` without steering a "goes with" question.
- The limits that apply to a few `noul`s with a basket in `state`, about 6 per restaurant in the seed: the per-request and per-question context limits, and the documented input-token cost and latency.

`research/jev/jev-multi-answer.md` already covers the question types and the one-noul-per-thing pattern: link it, don't repeat it. Save the findings as one Markdown file under `research/`, with a source for every claim. Leave the choice of wording to [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md).

## Answer

Findings: [Asking Jev whether a menu item goes with the basket](../../../../research/jev/jev-goes-with.md).

- **Basket in `state`.** A string, an object or an array is allowed. TypeSafe recommends an object for most requests, so a question can point at `` `basket` ``. Send only the fields the question needs and keep arithmetic in code. No source compares shapes for accuracy or tokens.
- **Pairing pattern.** None is documented. The closest shape is one `noul` per candidate menu item in one request, with the candidate in that question's `instructions`. A `choice` ranks something first even when nothing fits. A `noul` is a yes-probability, not a degree, though the re-ranking cookbook sorts by it.
- **Query beside the basket.** The docs do not promise that an unreferenced `state` field is ignored, and say unrelated content lowers accuracy. Inference: leave the query out.
- **Limits.** 64k tokens per request, 32k per question, no question-count limit, $0.042 per million input tokens, output free. Published latency is about 100 to 150 ms with no guarantee; this repo's calls took 239 to 546 ms. Estimate, not measured: 800 to 1,000 input tokens per request.

Not covered by any source: Thai or food-pairing quality, judging a set as one top-up, and a probability cut for this judgment. The repo pins `jev-1.13.0`; the newest is `jev-1.14.0`, whose changelog lists better multilingual support.
