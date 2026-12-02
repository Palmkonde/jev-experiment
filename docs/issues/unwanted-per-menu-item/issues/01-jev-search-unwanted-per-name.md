# 01: Jev search rejects foods per menu name

Status: ready-for-agent

Spec: [Unwanted per menu item](../spec.md), "Implementation Decisions" (all but top-ups, hidden menu items and dropped top-up candidates) and "Testing Decisions". Terms follow `intent-search/GLOSSARY.md`.

**What to build:** with the Jev parser, a person who types "ของหวานไม่เอาบิงซู" sees every dessert except บิงซูมะม่วง. What the person does not want stays as the text inside negation; the search asks Jev an unwanted question about each menu item name, in the same request as the relatedness questions, and hides a menu item whose unwanted probability is over the cut. After the Jev parser there is no match confidence, no factors and no gate. The Regex parser does not change.

**Blocked by:** None (can start immediately).

Prefactor first: the shared helper that asks one noul per name takes one question builder; let it take several per name (relatedness and unwanted) in one request, without changing the goes-with and relatedness calls' behaviour.

- [ ] The Jev parser sends only the wanted request, about the text outside negation; its answers have no unwanted answer
- [ ] The relatedness request's state carries `unwanted` (the text inside negation) and one unwanted noul per unique name, with the wording in the spec, only when the text inside negation is not empty; otherwise it is sent as today
- [ ] Menu items asked about are those with a wanted food type (every one when ไม่ระบุ is chosen) that pass the price and delivery time filters; no call when none is left
- [ ] A menu item whose unwanted probability is strictly over A19 (0.5) is hidden; one at exactly A19 is shown
- [ ] A missing unwanted answer makes the search throw, as a missing relatedness answer does
- [ ] After the Jev parser, menu items carry no match confidence or factors, the gate (A11) is gone, and the sort is relatedness, then cheapest, then fastest; recommended restaurants still follow their best menu items
- [ ] Jev cards show relatedness and, when asked, unwanted probability, and no match confidence line; Regex cards are unchanged
- [ ] The raw panel after the Jev parser shows the wanted parser request and the relatedness-and-unwanted request
- [ ] New adjust points A19 (unwanted cut) and A20 (unwanted question wording, name only); A11 retired and its number not reused; A2's description updated
- [ ] ADR 0003 records the decision, with the measured cost from the spec, and ADR 0002's "Two parser requests" section is marked replaced by it
- [ ] PIPELINE.md charts 1, 2, 4 and 5, the cost paragraph and the adjust point table match the new flow; Known issues has the name-only limitation and the idea of tags on menu items
- [ ] Canned-response tests cover the request shape with and without text inside negation, hiding over A19, the A19 boundary, the missing answer, and the Jev sort; the Regex suites keep passing
- [ ] Live planted case: "ของหวานไม่เอาบิงซู" hides บิงซูมะม่วง and shows every other dessert; the existing live negation cases keep passing
