# Reject foods per menu item name after the Jev parser

Date: 2026-12-02

Status: accepted. Built for the search and for top-ups on the restaurant page, where the goes-with call carries one unwanted noul per candidate. Replaces the "Two parser requests" section of ADR 0002; the split itself stays.

## Context

A person who types "ของหวานไม่เอาบิงซู" wants desserts, just not บิงซู. The intent only spoke in food types, and บิงซู is a ของหวาน, so the Jev parser answered wanted ของหวาน and unwanted ของหวาน, and every dessert was hidden. No parser fixes this while the intent can only say "this food type": it has no way to say "this food type, except this one food".

## Decision

### What the person does not want stays as text

After the Jev parser, the text inside negation is not turned into unwanted food types. The search asks Jev one unwanted question per menu item name: is this menu item a food the text inside negation names? A menu item whose unwanted probability is strictly over a new cut (A19, 0.5) is hidden. In a live probe on `jev-latest`, บิงซูมะม่วง scored .95 for "ของหวานไม่เอาบิงซู" and every other dessert .03 to .09.

The Jev parser's own request asks only about wanted food types, about the text outside negation. Its unwanted request and 15 unwanted nouls are gone, so a negated search sends one parser request instead of two.

### Asked in the relatedness request

The unwanted questions ride in the request that already asks relatedness, one noul per unique name beside its relatedness noul, with state `{ query, unwanted: <text inside negation> }`. Only menu items that have a wanted food type and pass the filters are asked about. When there is no text inside negation, no unwanted question is sent and the request is as before. So a call that only ranked now also hides menu items. One request keeps a search at two Jev calls, and the state carries the text inside negation once for every name.

### Name only

The unwanted question sees the menu item's name, as the relatedness question does. The probe tried adding food type labels: they moved few answers and cost about 1.3k more input tokens.

### No match confidence after the Jev parser

With the unwanted question deciding what is hidden, match confidence after the Jev parser would always be 1. It, both factors and the gate (A11) are removed after the Jev parser. A menu item is shown when it has a wanted food type (or ไม่ระบุ is chosen), passes the filters, and its unwanted probability is not over A19, sorted by relatedness, then cheapest, then fastest. The Regex parser keeps unwanted food types, match confidence and both factors, as the baseline the parser toggle compares against.

## Consequences

- Cost, measured live on `jev-latest` over 6 calls: the worst case, a negation-only query ("อะไรก็ได้ที่ไม่ใช่ของทอด") over all 85 names (170 nouls), took 314 to 560 ms and 26,179 input tokens; "ของหวานไม่เอาบิงซู" over the 9 dessert names (18 nouls) took 272 ms and 3,001 input tokens. A search is then the wanted request (about 5.4k) plus this call: about 8.4k for "ของหวานไม่เอาบิงซู" instead of about 12k. The 10 s timeout is far off. No cap, batching or caching is built; the worst case grows with the menu.
- A missing or non-numeric unwanted answer makes the search throw, as a missing relatedness answer does, so a menu item is never shown on a missing answer.
- Rejection follows names, not food types: "ไม่ใช่พิซซ่า" no longer hides burgers after the Jev parser, and a food whose name does not say what it is depends on what Jev knows of the name (หมูกรอบ names scored .54 to .63 for "ของทอด"). Tags on menu items are recorded in PIPELINE.md Known issues as a way past this.
- Text inside negation that joins several foods with no space ("เครื่องดื่มไก่ทอดพิซซ่า") scores low for every one of them; with spaces it works (PIPELINE.md Known issues).
- New adjust points A19 (the cut) and A20 (the question's wording). A11 is retired and its number not reused; A2 now serves only the wanted request.
