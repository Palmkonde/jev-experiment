# 01: Jev search rejects foods per menu name

Status: resolved

Spec: [Unwanted per menu item](../spec.md), "Implementation Decisions" (all but top-ups, hidden menu items and dropped top-up candidates) and "Testing Decisions". Terms follow `intent-search/GLOSSARY.md`.

**What to build:** with the Jev parser, a person who types "ของหวานไม่เอาบิงซู" sees every dessert except บิงซูมะม่วง. What the person does not want stays as the text inside negation; the search asks Jev an unwanted question about each menu item name, in the same request as the relatedness questions, and hides a menu item whose unwanted probability is over the cut. After the Jev parser there is no match confidence, no factors and no gate. The Regex parser does not change.

**Blocked by:** None (can start immediately).

Prefactor first: the shared helper that asks one noul per name takes one question builder; let it take several per name (relatedness and unwanted) in one request, without changing the goes-with and relatedness calls' behaviour.

- [x] The Jev parser sends only the wanted request, about the text outside negation; its answers have no unwanted answer
- [x] The relatedness request's state carries `unwanted` (the text inside negation) and one unwanted noul per unique name, with the wording in the spec, only when the text inside negation is not empty; otherwise it is sent as today
- [x] Menu items asked about are those with a wanted food type (every one when ไม่ระบุ is chosen) that pass the price and delivery time filters; no call when none is left
- [x] A menu item whose unwanted probability is strictly over A19 (0.5) is hidden; one at exactly A19 is shown
- [x] A missing unwanted answer makes the search throw, as a missing relatedness answer does
- [x] After the Jev parser, menu items carry no match confidence or factors, the gate (A11) is gone, and the sort is relatedness, then cheapest, then fastest; recommended restaurants still follow their best menu items
- [x] Jev cards show relatedness and, when asked, unwanted probability, and no match confidence line; Regex cards are unchanged
- [x] The raw panel after the Jev parser shows the wanted parser request and the relatedness-and-unwanted request
- [x] New adjust points A19 (unwanted cut) and A20 (unwanted question wording, name only); A11 retired and its number not reused; A2's description updated
- [x] ADR 0003 records the decision, with the measured cost from the spec, and ADR 0002's "Two parser requests" section is marked replaced by it
- [x] PIPELINE.md charts 1, 2, 4 and 5, the cost paragraph and the adjust point table match the new flow; Known issues has the name-only limitation and the idea of tags on menu items
- [x] Canned-response tests cover the request shape with and without text inside negation, hiding over A19, the A19 boundary, the missing answer, and the Jev sort; the Regex suites keep passing
- [x] Live planted case: "ของหวานไม่เอาบิงซู" hides บิงซูมะม่วง and shows every other dessert; the existing live negation cases keep passing, except "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า", marked as an expected failure and a known issue (PIPELINE.md Known issues)

## Comments

Left open: the live planted case "ของหวานไม่เอาบิงซู" passes, but one existing live negation case fails. For "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" the text inside negation is "เครื่องดื่มไก่ทอดพิซซ่า", written without spaces, and the unwanted question scores every ไก่ทอด name .08 to .17, the pizzas .21 to .28 and the drinks .03 to .07 (two calls on `jev-latest`, 2026-12-02). Sent as "เครื่องดื่ม ไก่ทอด พิซซ่า", one call gave .94, .95 and .71 to .75. Joining the tokenizer's words inside negation with spaces would fix it, but the spec puts changes to the split out of scope, so it needs a decision. This is recorded in PIPELINE.md Known issues. The "ไม่ใช่พิซซ่ากับข้าวมันไก่" live case was changed: rejecting by name, burgers are now shown.

Decision (user): send the text inside negation to Jev as the tokenizer's words joined by spaces, without changing where the split happens or the tokenizer. Done: the split now also gives `insideWords`, which the relatedness-and-unwanted request carries as `unwanted`; the Regex parser and the split panel still use `inside`. Still open: AttaCut cuts finer than the probe assumed, so the text sent is "เครื่อง ดื่ม ไก่ ทอด พิซซ่า", not "เครื่องดื่ม ไก่ทอด พิซซ่า". One live call with it gave the pizzas .39 to .46, ไก่ทอด names .11 to .23 and drinks .09 to .25 (`jev-latest`, 2026-12-02), so nothing is hidden and the live case still fails. The last box stays open; the next step would be a tokenizer change, which needs a new decision. PIPELINE.md Known issues is updated.

Outcome (user decision): `insideWords` is undone, since spacing AttaCut's words did not fix the live case. The text inside negation goes to Jev as typed again, in the search and in the restaurant page's `inside` top-up parameter; the Regex split tests are back to exact matches. "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" is marked `it.fails` in the live suite and stays in PIPELINE.md Known issues with all three measurements (no spaces .03 to .28, AttaCut-spaced .09 to .46, hand-spaced "เครื่องดื่ม ไก่ทอด พิซซ่า" .71 to .95). A tokenizer that keeps เครื่องดื่ม and ไก่ทอด whole is future work. Resolved with that known issue.
