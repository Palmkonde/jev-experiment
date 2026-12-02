# 02: Jev top-ups skip rejected foods

Status: ready-for-agent

Spec: [Unwanted per menu item](../spec.md), "Top-ups after the Jev parser" and "ไม่แนะนำ line" in "Implementation Decisions", and "Testing Decisions". Terms follow `intent-search/GLOSSARY.md`.

**What to build:** after a Jev search for "ของหวานไม่เอาเครื่องดื่ม", the restaurant page never offers a drink in a top-up, while a search for "ของหวานไม่เอาบิงซู" can still offer other desserts. The goes-with call asks the unwanted question about each candidate in the same request, and a candidate over A19 cannot be in a top-up. The ไม่แนะนำ line goes away. After the Regex parser, top-ups drop by unwanted food type as today.

**Blocked by:** 01.

- [ ] The restaurant page passes the search's text inside negation to the top-up request; the endpoint takes it as a new query parameter, and the existing `unwanted` food type parameter stays for the Regex parser
- [ ] After the Jev parser, the goes-with request's state is `{ basket, unwanted }` with one unwanted noul per candidate beside its goes-with noul, only when the text inside negation is not empty; otherwise it is sent as today
- [ ] A candidate whose unwanted probability is strictly over A19 is in no top-up; a missing unwanted answer makes the request fail
- [ ] After the Regex parser, top-ups keep dropping by unwanted food type, unchanged
- [ ] The ไม่แนะนำ line is gone from the restaurant page, after both parsers
- [ ] PIPELINE.md's restaurant page chart shows the unwanted nouls in the goes-with call
- [ ] Canned-response tests cover the request shape with and without text inside negation, and a candidate over A19 left out of every top-up; the Regex top-up suites keep passing
- [ ] Live planted case: "ของหวานไม่เอาเครื่องดื่ม" with a dessert in the basket gives no top-up with a drink
