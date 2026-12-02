# Unwanted per menu item: the Jev parser rejects foods by name, not by food type

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`, which already has unwanted question, unwanted probability, and the Regex-only match confidence and factor. The pipeline charts and adjust points are in `intent-search/PIPELINE.md`. This spec replaces the "Two parser requests" section of `intent-search/docs/adr/0002-negation-scope-split.md`; the split into text outside and inside negation stays.

## Problem Statement

A person who types "ของหวานไม่เอาบิงซู" wants desserts, just not บิงซู. The search reads what the person does not want as food types, and บิงซู is a ของหวาน, so the Jev parser answers wanted ของหวาน and unwanted ของหวาน. Every dessert is then hidden, and the person sees nothing. No parser can fix this while the intent only speaks in food types: the intent has no way to say "this food type, except this one food".

The same gap reaches the restaurant page: top-ups drop menu items by unwanted food type, so they share the bug, and once the search stops giving unwanted food types they would drop nothing at all.

When a menu item disappears, the person running the proof of concept also cannot see why: a filter, the wanted food types, or the unwanted foods.

## Solution

After the Jev parser, what the person does not want stays as the text inside negation. The search asks Jev one unwanted question per menu item name, "is this menu item a food the text inside negation names?", in the same request as the relatedness questions, and hides a menu item whose unwanted probability is over a new cut (A19). So "ของหวานไม่เอาบิงซู" shows every dessert except บิงซูมะม่วง. In a live probe on `jev-latest`, บิงซูมะม่วง scored .95 and every other dessert .03 to .09.

The Jev parser's own request then asks only about wanted food types. After the Jev parser there is no match confidence, no factors and no gate: a menu item is shown when it has a wanted food type (or nothing is wanted), passes the price and delivery time filters, and its unwanted probability is not over A19. Menu items are sorted by relatedness, then cheapest, then fastest.

On the restaurant page, after the Jev parser, the goes-with call also asks the unwanted question about each candidate, and a candidate over A19 cannot be part of a top-up.

The Regex parser does not change: it still reads unwanted food types and keeps match confidence and both factors. It stays the baseline the parser toggle compares against.

A "แสดงที่ซ่อน" switch, off by default, shows every hidden menu item in the search results and every dropped top-up candidate on the restaurant page, each with the same values a shown card has, such as its unwanted probability: no reason label, the values say why.

## User Stories

1. As a person searching, I want "ของหวานไม่เอาบิงซู" to show desserts other than บิงซู, so that rejecting one food does not reject its whole food type.
2. As a person searching, I want "ของหวานไม่เอาบิงซู" to hide บิงซูมะม่วง, so that the food I rejected does not appear.
3. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ของทอด" to hide fried menu items, including ones like ไก่ป๊อป whose name does not say ทอด, so that a general word for what I do not want still works.
4. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to keep working as before, so that rejecting a whole food type is not worse than today.
5. As a person searching, I want "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" to hide every drink, ไก่ทอด and พิซซ่า and keep the rest, so that several rejected foods in one negation scope all count.
6. As a person searching, I want a query with no negation word to give the same menu items as before, so that the change only touches what I reject.
7. As a person searching, I want menu items after the Jev parser sorted by relatedness, then cheapest, then fastest, so that the most fitting cheap and quick menu items come first.
8. As a person searching, I want the price and delivery time filters to keep hiding menu items over them, so that the filters still mean what they say.
9. As a person searching with the Jev parser, I want each menu item card to show its relatedness and, when it was asked, its unwanted probability, so that I can see why it ranks where it does.
10. As a person searching with the Jev parser, I want no match confidence line on the card, so that I am not shown a number that is always 100%.
11. As a person searching with the Regex parser, I want the cards, match confidence and factors to stay as they are, so that the parser toggle still compares against the same baseline.
12. As a person searching with the Regex parser, I want "ของหวานไม่เอาบิงซู" to behave as today, so that the baseline shows the gap the Jev parser closes.
13. As a person looking at recommended restaurants after the Jev parser, I want them to follow the order of their best menu items, so that the first one still sells the first menu item.
14. As a person on the restaurant page after a Jev search for "ของหวานไม่เอาเครื่องดื่ม", I want no drink in any top-up, so that the restaurant page respects what I rejected in the search.
15. As a person on the restaurant page after a Jev search for "ของหวานไม่เอาบิงซู", I want top-ups that can still include other desserts, so that rejecting บิงซู does not empty the top-ups.
16. As a person on the restaurant page, I want no ไม่แนะนำ line, so that the page does not repeat a list of food types the Jev parser no longer gives.
17. As a person on the restaurant page after a Regex search, I want top-ups to keep dropping unwanted food types as today, so that the baseline is unchanged.
18. As a person on the restaurant page after a search with no negation word, I want top-ups exactly as today, so that the extra questions are only asked when there is something to reject.
19. As the person running the proof of concept, I want a "แสดงที่ซ่อน" switch next to the parser switch, so that I can turn debugging on without changing the normal view.
20. As the person running the proof of concept, I want the switch off by default, so that the page looks as it does now until I ask for more.
21. As the person running the proof of concept, I want hidden menu items listed below the shown ones and greyed out, so that I can tell them apart at a glance.
22. As the person running the proof of concept, I want each hidden menu item to show the same values as a shown card (price, delivery time, food types, and Jev's relatedness and unwanted probability when they were asked; match confidence and factors after the Regex parser), so that I can read why it was hidden from Jev's own output.
23. As the person running the proof of concept, I want the switch to work with both parsers, so that I can compare why each parser hides what it hides.
24. As the person running the proof of concept, I want the same switch to list the menu items that could not be in any top-up, with their goes-with probability and unwanted probability after the Jev parser and their food types after the Regex parser, so that I can see why a menu item never appears in a top-up.
25. As the person running the proof of concept, I want one switch shared by both pages, so that I do not have to turn it on twice.
26. As the person running the proof of concept, I want the raw request and response panel to show the one relatedness-and-unwanted request, so that I can read exactly what Jev was asked.
27. As the person running the proof of concept, I want the raw panel after the Jev parser to show one parser request (wanted) instead of two, so that the panel matches what was sent.
28. As the person tuning the search, I want the unwanted cut to be its own adjust point (A19), separate from A13, so that I can move it without changing how wanted food types are chosen.
29. As the person tuning the search, I want the unwanted question's wording to be an adjust point, so that I can change it in one place.
30. As the person tuning the search, I want the gate (A11) retired and its number not reused, so that the adjust point table stays readable.
31. As the person paying for Jev, I want a search with a negation word to send one parser request instead of two, so that a typical negated search costs less (about 8.4k input tokens for "ของหวานไม่เอาบิงซู" instead of about 12k).
32. As the person paying for Jev, I want no unwanted questions sent when the query has no text inside negation, so that searches without negation cost what they cost today.
33. As the person paying for Jev, I want the worst case (a negation-only query, every menu item name asked twice) written down with its measured cost, so that I know what the design costs as the menu grows.
34. As a future reader, I want ADR 0003 to explain why rejection moved from food types to menu names and why a ranking call now hides menu items, so that the design does not look accidental.
35. As a future reader, I want PIPELINE.md's Known issues to say that the unwanted question sees the name only, and to note tags on menu items as a possible fix, so that the limitation and its way out are on record.
36. As a developer, I want a failed or incomplete Jev answer for an unwanted question to make the search throw, as a missing relatedness answer does, so that a menu item is never shown on a missing answer.

## Implementation Decisions

- **Jev parser request.** The Jev parser sends only the wanted request (15 wanted nouls about the text outside negation). The unwanted request and its 15 unwanted nouls go away. The Jev parser's answers have a type answer only; the unwanted answer exists only after the Regex parser.
- **Relatedness-and-unwanted request.** After the filters, the search sends one Jev request about the unique names of the menu items left. The state is `{ query, unwanted: <text inside negation> }`; `unwanted` is left out when the text inside negation is empty. Each unique name gets a relatedness noul (unchanged, keys `m<i>`) and, when there is text inside negation, an unwanted noul (keys `u<i>`). The wording below came from the live probe and is the starting value of the new wording adjust point:

  ```json
  "u0": { "type": "noul",
          "instructions": { "candidate": "บิงซูมะม่วง", "question": "เมนู `candidate` เป็นอาหารที่ `unwanted` เอ่ยถึงไหม" },
          "criteria": { "true": "ใช่ `candidate` คืออาหารที่ระบุใน `unwanted` หรือเป็นอาหารชนิดนั้น",
                        "false": "ไม่ใช่ `candidate` ไม่ใช่อาหารที่ระบุใน `unwanted` และไม่ใช่อาหารชนิดนั้น" } }
  ```

  The unwanted noul sees the menu item's name only, like relatedness. The probe tried adding food type labels; they moved few answers and cost about 1.3k more input tokens, so they are left out.
- **Which menu items are asked.** After the Jev parser, the menu items asked about are those with a wanted food type (every menu item when ไม่ระบุ is chosen) that pass the price and delivery time filters. When none is left, no call is made.
- **Shown or hidden after the Jev parser.** A menu item is shown when it has a wanted food type (or ไม่ระบุ is chosen), passes both filters, and its unwanted probability is not over A19 (strictly greater than hides). The comparison follows A13's: strictly greater than the cut.
- **No match confidence after the Jev parser.** Menu items after the Jev parser carry no match confidence and no factors; the gate (A11, `RELATEDNESS_GATE`) is removed. Each carries its relatedness and, when asked, its unwanted probability. Sort: relatedness highest first, then cheapest, then fastest. Recommended restaurants after the Jev parser keep following the order of their best menu items. After the Regex parser, match confidence, both factors, A6 and the existing sort stay as they are.
- **New adjust points.** A19: the unwanted cut, starting at 0.5, its own constant beside `MIN_NOUL_PROBABILITY`. A20: the Thai wording of the unwanted question and its criteria, with the menu item's name only. A11 is retired, and its number not reused. A2's description changes, since it now serves only the wanted request after the Jev parser and the regex keywords serve unwanted.
- **Hidden menu items in the search result.** The search result gains a list of hidden menu items, each with the same fields as a shown menu item: after the Jev parser its relatedness and unwanted probability when they were asked (a menu item hidden before the call has neither), after the Regex parser its match confidence and factors. No reason field and no precedence between reasons: the values show why. The UI renders this list as cards like the shown ones.
- **Top-ups after the Jev parser.** The top-up request carries the text inside negation alongside the basket, and the goes-with call's state becomes `{ basket, unwanted: <text inside negation> }` with one unwanted noul per candidate next to its goes-with noul, in the same request. A candidate whose unwanted probability is over A19 cannot be in a top-up. With no text inside negation, no unwanted nouls are sent. After the Regex parser, top-ups keep taking unwanted food types and dropping by them, as now. The top-up HTTP endpoint takes the text inside negation as a new query parameter for the Jev parser; the existing `unwanted` food type parameter stays for the Regex parser.
- **Dropped top-up candidates.** The top-up result gains a list of the menu items not in the basket that could not be in any top-up. After the Jev parser the result already carries every candidate's goes-with probability, and gains its unwanted probability when asked; after the Regex parser the restaurant page shows the menu item's food types. No reason field. The restaurant page renders the list under the switch.
- **ไม่แนะนำ line.** Removed from the restaurant page, after both parsers.
- **The "แสดงที่ซ่อน" switch.** One switch next to the parser switch, off by default, shared by the search results and the restaurant page. It changes only what is rendered, never what is asked of Jev.
- **Raw panel.** After the Jev parser it shows two calls: the wanted parser request, and the relatedness-and-unwanted request.
- **Docs.** ADR 0003 records the decision and marks ADR 0002's "Two parser requests" section as replaced. PIPELINE.md charts 1, 2, 4 and 5, the restaurant page chart, the cost paragraph and the adjust point table are updated. Known issues gets the name-only limitation and the idea of tags on menu items (such as ทอด or เผ็ด) as a way past it. GLOSSARY.md is already updated.
- **Measured cost (for ADR 0003 and PIPELINE.md).** Live on `jev-latest`, 6 calls: the worst case, "อะไรก็ได้ที่ไม่ใช่ของทอด" over all 85 names (170 nouls), took 314 to 560 ms and 26,179 input tokens; "ของหวานไม่เอาบิงซู" over the 9 dessert names (18 nouls) took 272 ms and 3,001 input tokens. A search is then the wanted request (about 5.4k) plus this call. The 10 s timeout is far off.

## Testing Decisions

- A good test drives the search or the top-ups from the outside, with a query, a parser, filters and a basket, and checks what is shown, what is hidden and why, and what was sent to Jev. It does not reach into helper functions or the shape of intermediate answers.
- Two seams, both existing: the `search` function and the `topUps` function. No new seam, and no UI test: the switch only renders the hidden and dropped lists, which the two seams return.
- **Canned responses** (prior art: the "Jev parser search (canned responses)" suite in the search tests and "top-up request with the Jev parser (canned responses)" in the top-up tests, both stubbing `fetch`):
  - The Jev parser sends one parser request, about the text outside negation only.
  - The relatedness request carries `unwanted` in its state and one `u` noul per unique name when there is text inside negation, and neither when there is none.
  - A menu item whose unwanted probability is over A19 is in the hidden list with that probability; one at exactly A19 is shown.
  - Menu items after the Jev parser carry no match confidence or factors, and are sorted by relatedness, then cheapest, then fastest.
  - Every menu item is in exactly one of the shown and hidden lists, after both parsers; a menu item hidden before the call carries no relatedness or unwanted probability.
  - A missing unwanted answer makes the search throw.
  - The goes-with request carries `unwanted` and one unwanted noul per candidate when there is text inside negation; a candidate over A19 is never in a top-up and is in the dropped list with its unwanted probability.
  - After the Regex parser, search and top-ups behave as today (the existing Regex suites keep passing).
- **Live API** (prior art: "Jev parser search (live API)" and "planted top-up cases (live API)", skipped without `TYPESAFE_API_KEY`):
  - "ของหวานไม่เอาบิงซู": บิงซูมะม่วง hidden as unwanted, every other dessert shown.
  - "ของหวานไม่เอาเครื่องดื่ม" on a restaurant page whose basket starts with a dessert: no drink in any top-up, and the drinks are in the dropped list.
  - The existing negation planted cases keep passing with the new flow.

## Out of Scope

- Changing the Regex parser, its keywords, or its handling of unwanted food types.
- Tags on menu items, or food types in the unwanted question. Recorded as an idea in Known issues only.
- Scaling past the seed menu: no candidate cap, batching or caching of unwanted answers. The worst case is measured and written down instead.
- Changing the negation split, its words (A14, A15), or the known tokenizer issues.
- Changing the relatedness or goes-with wording.
- A UI test harness.

## Further Notes

- Three tickets, in order: (1) search with the Jev parser, carrying ADR 0003 and the PIPELINE.md updates; (2) top-ups with the Jev parser, blocked by 1; (3) the "แสดงที่ซ่อน" switch on both pages, blocked by 1 and 2. Each ticket updates its own docs and tests.
- The probe that produced the numbers above sent the relatedness and unwanted nouls in one request with state `{ query, unwanted }`, exactly as decided here.
- Borderline in the probe: menu items with หมูกรอบ scored .54 to .63 for "ของทอด", close to A19. This is the name-only limitation, not a separate known issue.
