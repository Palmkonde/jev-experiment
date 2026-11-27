# Relatedness: rank menu items by what they are, not only by their food type

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`, which already has the new terms gate, relatedness question and relatedness. The pipeline charts and the list of adjust points (A1 to A8) are in `intent-search/PIPELINE.md`.

## Problem Statement

Food type is the finest thing the search understands. For "เครื่องดื่มซ่าๆ" the Jev parser answers เครื่องดื่ม, so all 17 drink menu items get the same match confidence, and the cheapest-first tie-break puts น้ำเก๊กฮวย (20 บาท) above โคล่า (25 บาท). The word ซ่า changes nothing, because no food type is finer than เครื่องดื่ม. Adding a food type for every word like ซ่า does not scale.

The developer wants to see what happens when Jev judges each menu item against the query directly, a Jev-only version of what a vector search would do, while keeping the intent for what it already does well: the food type wanted and the unwanted food types.

## Solution

After the Jev parser, the menu items whose match confidence reaches the gate (0.8) get a relatedness question: one Jev `noul` per unique menu item name, all in one second Jev call with the query as state. Its answer, relatedness, is shown on each menu item card beside match confidence, and menu items are sorted by it first. Relatedness hides nothing. Recommended restaurants are ranked by the relatedness of their best menu item. The Regex parser does not change.

In a test during design, the chosen wording gave the three fizzy drinks 0.86 to 0.92 and the other drinks 0.09 to 0.21 for "เครื่องดื่มซ่าๆ". For "เครื่องดื่มที่ไม่ซ่า" it gave the fizzy drinks 0.15 to 0.17 and the others 0.80 to 0.89.

## User Stories

1. As a person searching, I want "เครื่องดื่มซ่าๆ" to show โคล่า, น้ำมะนาวโซดา and น้ำแดงโซดา first, so that the fizzy drinks I asked for come before น้ำเก๊กฮวย.
2. As a person searching, I want "เครื่องดื่มที่ไม่ซ่า" to put the fizzy drinks last, so that a negation inside a food type works.
3. As a person searching, I want the non-fizzy drinks still shown lower down for "เครื่องดื่มซ่าๆ", so that I can still pick one if nothing fizzy suits me.
4. As a person searching, I want each menu item card to show its relatedness as its own number, beside match confidence and the two factors, so that I can see why it sits where it does.
5. As a person searching, I want menu items with equal relatedness ordered by match confidence and then by price, so that ties still follow the order I already know.
6. As a person searching, I want menu items with the same name, such as the four น้ำเก๊กฮวย from different restaurants, to get the same relatedness, so that one name never ranks two ways by chance.
7. As a person searching, I want recommended restaurants ranked by the relatedness of their best menu item, so that the recommendations agree with the menu item list.
8. As a person searching, I want recommended restaurants with equal relatedness ordered by the faster delivery time, so that ties still favour speed.
9. As a person searching, I want each recommended restaurant card to show its relatedness, so that I can compare it with the menu item cards.
10. As a person searching, I want menu items below the gate hidden, so that the list holds only menu items the intent already fits.
11. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to keep hiding every ไก่ทอด menu item, so that the relatedness question never brings back a food type I ruled out.
12. As a person searching, I want the price and delivery time filters to keep hiding menu items over them, whatever their relatedness, so that my limits still hold.
13. As a developer, I want the Regex parser unchanged (no key, the 0.5 cut, sorted by match confidence, no relatedness), so that it stays the non-AI baseline.
14. As a developer, I want the raw request and response panel to show the relatedness call next to the parser call, so that I can see exactly what Jev was asked about each menu item.
15. As a developer, I want the relatedness call skipped when no menu item reaches the gate, so that an empty question list is never sent.
16. As a developer, I want a failed relatedness call to show its error and no results, so that I never mistake the old order for the new one.
17. As a developer, I want the gate to be adjust point A11 and the relatedness question wording to be adjust point A12, so that I can tune them without changing the design.
18. As a developer, I want the relatedness call to use the same pinned model (A8), so that results do not move when TypeSafe releases a new model.
19. As a developer, I want the filters applied before the relatedness call, so that Jev is not asked about menu items that will be hidden anyway.
20. As a developer, I want one relatedness call per search, however many menu items reach the gate, so that the query is billed once.
21. As a developer, I want the relatedness question to show the menu item's name only, so that food types, restaurant names and prices cannot sway the answer.
22. As a developer, I want the pipeline doc to show the second call, a relatedness chart and A11 and A12, so that the doc matches the code.
23. As a developer, I want the Known issues to say the food-type tie now remains only with the Regex parser, and to state how many menu item names one relatedness call can hold, so that the limits of this version are written down.
24. As a developer, I want live planted cases for "เครื่องดื่มซ่าๆ" and "เครื่องดื่มที่ไม่ซ่า", so that a change in wording or model that breaks them is caught.

## Implementation Decisions

- **Search module.** On the Jev parser path, after match confidence and the filters, the search keeps only menu items whose match confidence reaches the gate (A11, 0.8). The A6 cut (0.5) still applies but has no effect there, because the gate is higher. It then asks the relatedness call about the unique names of the kept menu items, gives every kept menu item the relatedness of its name, and sorts by relatedness (highest first), then match confidence (highest first), then price (cheapest first). The Regex parser path does not change.
- **Recommended restaurants.** On the Jev parser path, a restaurant's best menu item is its first one in the new order. Restaurants are ranked by that menu item's relatedness, ties by the faster delivery time, at most A7 (5). On the Regex parser path nothing changes.
- **Jev module.** A second function sits next to the Jev parser's: it takes the query, the unique menu item names and the API key, and returns the relatedness for every name together with the exact request and response. It uses the same endpoint, pinned model (A8), timeout and error handling as the Jev parser: no key, network error, timeout, a non-2xx status and a malformed answer each throw an Error the page can show.
- **Relatedness request shape.** One call. State is the query only, the same as the Jev parser's call. One `noul` question per unique menu item name. Question keys are short ASCII keys that the function maps back to names; names never go into keys.
- **Relatedness question (A12).** Instructions: `เมนู "<name>" กับคำค้นหาเกี่ยวข้องกันไหม`, with the menu item's name in place of `<name>`. Criteria: true is `เกี่ยวข้องกันมากที่สุด`, false is `ไม่เกี่ยวข้องกันเลย`. The question shows the name only: no food types, restaurant, price or delivery time. This is the exact wording tested during design.
- **Relatedness value.** Relatedness is the `noul` probability of yes. A `noul` has no confidence field. Relatedness is not a factor: it does not change match confidence and hides nothing.
- **Result contract.** Each shown menu item gets `relatedness`, a number from 0 to 1 after the Jev parser, absent after the Regex parser. Each recommended restaurant gets the `relatedness` of its best menu item, on the same terms. A new top-level `relatednessRaw` holds the relatedness call's exact request and response, or null when no call was made (Regex parser, or no menu item reached the gate). `raw` stays the parser call, unchanged.
- **No menu item reaches the gate.** The relatedness call is skipped, `relatednessRaw` is null, and the result has no menu items and no recommended restaurants.
- **Failure.** A failed relatedness call makes the whole search throw. The search API already turns a thrown error into an error body, and the page already shows it. There is no fallback to the old order.
- **Search API.** No new query parameters. The response body carries the new fields.
- **Page.** After the Jev parser, each menu item card and each recommended restaurant card shows relatedness as its own line, beside match confidence and the factors. The raw panel shows the relatedness call's request and response under the parser call's when `relatednessRaw` is present. The parser toggle stays Regex | Jev, with no new control.
- **Adjust points.** A11 (the gate, 0.8) and A12 (the relatedness question wording) become single named values next to the existing adjust points, and join the adjust point table in the pipeline doc.
- **Pipeline doc.** Chart 1 and the sequence chart show the second Jev call after the gate. A new chart shows the relatedness question and the new sort. The food-type tie bullet in Known issues changes to say it now remains only with the Regex parser. A new Known issues bullet states the per-call limit (see Further Notes).

## Testing Decisions

- **Seam.** All tests go through the search function, the one function the page and the tests already call. There are no tests of the Jev module's new function on its own and no mocks.
- **What a good test checks.** The menu items shown, their order, and the fields of the result contract. A test checks the request only where the request is the behavior: the state is the query, the model is pinned, and there is one `noul` per unique name.
- **Live cases.** They join the existing live Jev block, skipped without `TYPESAFE_API_KEY`. A search now makes two Jev calls in a row, each with a 10 s timeout, so the block's test timeout rises from 20 s to 30 s.
  - "เครื่องดื่มซ่าๆ": the top 3 menu items are โคล่า, น้ำมะนาวโซดา and น้ำแดงโซดา, in any order. All 17 drink menu items are shown.
  - "เครื่องดื่มที่ไม่ซ่า": those three are the last 3 of the 17 drink menu items.
  - The same calls also check: `relatednessRaw` has state `{ query }`, the pinned model and 12 `noul` questions (one per unique drink name); the four น้ำเก๊กฮวย menu items share one relatedness; every shown menu item has match confidence of at least 0.8; the order follows relatedness, then match confidence, then price; and the first recommended restaurant is the restaurant of the first menu item.
- **Regex parser.** The existing Regex parser tests keep passing unchanged. One new case: a Regex parser result has `relatednessRaw` null and no `relatedness` on menu items or recommended restaurants.
- **Existing live cases.**
  - "ไก่ทอด shows all 14 ไก่ทอด menu items" now also needs all 14 to reach the gate. Its `raw.request` assertions still hold, because `raw` stays the parser call.
  - The flaky "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" case should now pass on every call: its เบอร์เกอร์/พิซซ่า menu items sit near 0.48 match confidence, below the gate.
  - The no-key case still holds.
- **Prior art.** The live Jev block and its `ids` and `shownTypes` helpers in the search tests.

## Out of Scope

- Relatedness after the Regex parser. It could fix the misspelling "เครื่องดิ่ม", but the Regex parser stays key-free.
- Relatedness as a factor, and hiding menu items by relatedness.
- A page control to turn relatedness on or off.
- Candidate retrieval for a larger menu catalog (embeddings, vector search), and splitting relatedness questions across several calls.
- Food types, restaurant names, prices or delivery times in the relatedness question.
- New food types, such as a fizzy drink type.
- Tuning the relatedness wording across many queries beyond the two planted cases.
- Asking the relatedness questions in the Jev parser's call to save a round trip.
- Moving A8 to a newer Jev model.

## Further Notes

- **Wording test during design.** It used one call per query per wording, 12 unique drink names, and state `{ query }`. A second wording, "would the person want to order this menu item", separated the groups less sharply: it gave น้ำแดงโซดา 0.45 for "เครื่องดื่มซ่าๆ". The chosen wording also handled the negation in "ไม่ซ่า" correctly.
- **Why two calls.** Jev questions never see each other's answers. Asking every menu item's relatedness question in the parser's call would give the same answers in one round trip, but it would drop the gate. Two calls were chosen because that shape is the one that scales: the intent narrows the candidates, and relatedness ranks them.
- **Per-call limit.** In the test, 12 relatedness questions cost 1,563 input tokens, about 130 tokens each. Jev's default context cap is 64k tokens per call, so one relatedness call holds roughly 490 unique menu item names. All 95 seed menu items fit easily, but a real catalog would need candidate retrieval first. This is the new Known issues bullet.
- **Cost and latency.** At $0.042 per million input tokens, a relatedness call over the whole seed costs about $0.0005. Each search now waits for two Jev calls in a row.
- **Known issue.** If the flaky "…ไก่ทอดพิซซ่า" case passes reliably, remove its bullet from Known issues and say the gate fixed it.
