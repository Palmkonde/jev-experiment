# 14: Rank top-ups with Jev and switch parser on the restaurant page

Status: resolved

Spec: [Restaurant page](../spec.md), all of "Implementation Decisions" and "Testing Decisions". Terms follow `intent-search/GLOSSARY.md`.

**What to build:** with the Jev parser, a person sees how likely each menu item goes with the basket, and top-ups ranked from those probabilities and overspend. Switching parser on the restaurant page compares this with the Regex baseline.

**Blocked by:** 11, 13.

Jev call:

- [x] The goes-with call follows the spec's request shape exactly: one `noul` per menu item not in the basket, one request, state holds basket names only, keys are menu item ids, model `jev-latest`. The wording and criteria are one named value (A17).
- [x] Jev is called on every top-up request with the Jev parser, also at or above the minimum spend. Never with Regex, an empty basket, or every menu item in the basket. No debounce, no cache.
- [x] A missing or non-number `noul` is an error that names the menu item.
- [x] Score = mean goes-with probability × minimum spend ÷ basket total after the top-up. Ties: lower total, fewer menu items, menu order. At most A18, no probability cut.

Page:

- [x] Each menu item not in the basket shows a meter and "เข้ากัน N%". The menu list is not re-sorted.
- [x] On a basket change, old probabilities, top-ups and raw call are cleared at once, and กำลังถาม Jev… shows until the reply. Add and remove stay usable, and replies for an older basket, parser or restaurant are dropped.
- [x] A Jev error or 10 s timeout shows under แนะนำ, with no probabilities, top-ups or raw panel, no retry and no fallback. The next basket change asks again.
- [x] A collapsed Raw request / response panel holds the goes-with call only, and is absent when no call was made.

Parser switch:

- [x] Switching runs the last search again with the new parser and keeps the basket. Going back shows the new results.
- [x] While it runs, probabilities, top-ups and the ไม่แนะนำ line are cleared and กำลังค้นหา… shows under แนะนำ. Add and remove still work.
- [x] The top-up request is sent only after the search succeeds, with the new unwanted food types. If it fails, its error shows under แนะนำ and no top-up request is sent until a search succeeds.
- [x] An empty basket still shows เลือกเมนูใส่ตะกร้าก่อน.
- [x] The lines under แนะนำ follow the order in the spec's "What แนะนำ shows" table.

Tests:

- [x] Picker tests cover the score formula and the Jev ties.
- [x] Server tests with stubbed `fetch` cover: the request, a missing or non-number `noul`, a Jev error, no call with Regex or an empty basket, and a call at or above the minimum spend.
- [x] Live planted cases assert which top-up comes first (and second for `bua-loy`) and the request shape, never probabilities, scores or the answering version. Skipped without `TYPESAFE_API_KEY`.

Docs:

- [x] `PIPELINE.md` gets chart 6, "Top-ups on the restaurant page", with its short reasons. "Where each step runs" gains the menu request and the top-up request, and it and "Data" become charts 7 and 8.
- [x] `PIPELINE.md` gets the A17 row, the goes-with weak spots and failed wordings in Known issues, and the planted top-up cases in Data rules.

## Answer

Done in cf947c0 and a29577b. The page was checked in headless Chrome with Jev replies stubbed, not against real Jev. The new charts in `PIPELINE.md` were not rendered. The figures in Known issues are copied from the spec, not re-measured. Review fixes are in 834fb71. `bun run test` with the key gave 112 passed on 0c5ba9e, in one run.
