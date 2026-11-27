# Unwanted food types: search queries that say what the person does not want

Status: ready-for-agent

Terms follow `intent-search/GLOSSARY.md`. The pipeline charts and the list of adjust points (A1 to A10) are in `intent-search/PIPELINE.md`.

## Problem Statement

People often say what they do not want instead of what they do: "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" or "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า". The search cannot read that today.

The Regex parser finds the keywords ไก่ทอด, พิซซ่า and เครื่องดื่ม and treats them as the food types wanted. For "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" it shows 36 menu items, and they are exactly the three food types the person ruled out.

The Jev parser asks one `choice` question about the food type wanted. A `choice` picks one option, so it cannot say "anything but these three". Its ไม่ระบุ option also does not cover a query that names only unwanted food types, so Jev may pick one of them as the food type wanted.

The developer wants the Jev parser to understand unwanted food types and to see on the page how sure Jev is. The Regex parser stays the baseline that shows the gap.

## Solution

The Jev parser asks Jev one more general question in the same request: which food type the person does not want, with ไม่มี as an option. The wording of the food type question changes so that a query naming only unwanted food types reads as ไม่ระบุ.

Match confidence gets a fourth factor, the exclusion factor. A menu item with an unwanted food type gets a low exclusion factor, falls below the 0.5 match confidence cut and is hidden. When a query names several unwanted food types, Jev splits its probability across them. The exclusion factor reads every food type near the top of that split as unwanted, so all of them are hidden.

The page shows a fourth question card with the probability for every option. Every menu item card shows the exclusion factor in its match confidence. The Regex parser answers the new question with ไม่มี at 100%, so its results do not change.

## User Stories

1. As a person searching, I want "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" to show every menu item except ไก่ทอด ones, so that I can find something other than what I am tired of.
2. As a person searching, I want "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" to hide ไก่ทอด, เบอร์เกอร์/พิซซ่า and เครื่องดื่ม together, so that I can rule out several food types in one query.
3. As a person searching, I want "ข้าว" in "ข้าวอะไรก็ได้" read as "a meal", not "rice dishes", so that ก๋วยเตี๋ยว and ส้มตำ still show.
4. As a person searching, I want "ไม่เอาไก่ทอด เอาข้าวผัด" to show only ข้าวผัด menu items, so that one query can say both what I want and what I don't.
5. As a person searching, I want a menu item hidden when any of its food types is unwanted, so that ข้าวมันไก่ทอด does not show when I said no ไก่ทอด.
6. As a person searching, I want a food type that is only close to an unwanted one to stay, so that ข้าวมันไก่ต้ม still shows when I said no ไก่ทอด.
7. As a person searching, I want a query that names only what I don't want to read as "any food type wanted", so that the other food types are not hidden by the food type question.
8. As a person searching, I want a query with no unwanted food type, such as "ไก่ทอด", to give the same menu items as today, so that the new question does not change ordinary searches.
9. As a person searching, I want a price number to still apply together with an unwanted food type, as in "อะไรก็ได้ที่ไม่ใช่ไก่ทอด ไม่เกิน 60 บาท", so that I can combine the two.
10. As a person searching, I want budget words and urgency words to still apply together with an unwanted food type, so that "อะไรก็ได้ที่ไม่ใช่ไก่ทอด เร็วๆ" hides ไก่ทอด and far restaurants.
11. As a person searching, I want recommended restaurants to follow from the menu items shown, so that a restaurant is ranked by its best menu item that is not unwanted.
12. As a person searching, I want a restaurant that sells both an unwanted food type and a wanted one to stay recommendable through the wanted menu item, so that ไก่ทอดหาดใหญ่ป้าแดง can still appear through its ส้มตำไทย.
13. As the developer, I want a fourth question card for the unwanted food type, so that I can see what the parser understood.
14. As the developer, I want the collapsed unwanted card to show the chosen option and, for Jev, the question confidence, the same way the other cards do, so that the four cards read alike.
15. As the developer, I want the expanded unwanted card to show the probability of every option, including ไม่มี, so that I can see how Jev split its probability across several unwanted food types.
16. As the developer, I want each menu item card to show the exclusion factor in its match confidence formula, so that I can see why a menu item was hidden or kept.
17. As the developer, I want the raw request and response panel to show the four questions sent and the four answers received, so that I can check exactly what Jev saw.
18. As the developer, I want the Regex parser's unwanted card to show ไม่มี at 100%, so that it is clear the Regex parser does not read unwanted food types.
19. As the developer, I want the Regex parser to keep showing ไก่ทอด for "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", so that switching parsers on the same query shows the gap Jev closes.
20. As the developer, I want switching parsers to re-run only the submitted query, as today, so that a parser switch never spends a Jev call on unsubmitted text.
21. As the developer, I want the new question in the same single Jev request as the other three, so that each search still costs one call.
22. As the developer, I want the Thai wording of all four Jev questions in the one place that holds the A2 adjust point, so that I can tune the wording without touching the matching.
23. As the developer, I want a Jev response that lacks the unwanted answer to fail with the same clear error as a missing answer to any other question, so that a malformed response never gives silent results.
24. As the developer, I want live planted tests for the exclusion queries, so that a model or wording change that breaks them shows up in `npm test`.
25. As the developer, I want the existing Regex tests to pass unchanged, so that I know queries without exclusions behave as before.
26. As the developer, I want `PIPELINE.md` to show the new question and the exclusion factor, so that the charts keep matching the code.

## Implementation Decisions

- **Question shape.** The new question is one general `choice` over the 15 food types plus ไม่มี. It is not one question per food type. A throwaway prototype compared it with one `score` per food type (17 questions per call) on six live queries, and the general shape won. See Further Notes.
- **Jev request.** The Jev parser sends four questions in its one request: the food type question (key unchanged), the new unwanted food type question, budget and urgency. Budget and urgency do not change. This wording came from the prototype and was the wording that was measured:

  ```jsonc
  "type": {
    "type": "choice",
    "instructions": "ผู้ค้นหาอยากกินอาหารประเภทใด?",
    "criteria": { /* the 15 food type labels */,
      "unspecified": "ไม่ระบุ: ไม่ได้บอกว่าอยากกินประเภทใด กินอะไรก็ได้ หรือบอกแค่สิ่งที่ไม่ต้องการ" }
  },
  "unwanted": {
    "type": "choice",
    "instructions": "ผู้ค้นหาบอกว่าไม่ต้องการอาหารประเภทใด?",
    "criteria": { /* the 15 food type labels */,
      "none": "ไม่มี: ไม่ได้บอกว่าไม่ต้องการอาหารประเภทใด" }
  }
  ```

- **Answer options.** The unwanted food type answer's options are the 15 food types plus `none` (Thai label ไม่มี). Like every other choice key, the option keys stay English.
- **Search result.** The result's `answers` gains `unwanted`, in the same answer shape as the other three: the chosen option or options, the question confidence, and a probability for every option. The chosen option is Jev's pick.
- **Factors.** Each menu item's `factors` gains `exclusion`. Match confidence is type × exclusion × budget × urgency. The type, budget and urgency factors do not change.
- **Exclusion factor.** Let U be the unwanted answer's probabilities, and let top be the highest U over the 15 food types, leaving out `none`.
  - For each food type t, its unwanted share is (1 − U(none)) × U(t) / top, or 0 when top is 0.
  - A menu item's exclusion factor is 1 minus the largest unwanted share among its food types.
  - Dividing by top reads every food type near the top of Jev's split as unwanted. A `choice` spreads one probability over its options, so naming three food types split it .39 / .36 / .20 in the prototype.
  - The factor (1 − U(none)) keeps the result soft when Jev is not sure that anything is unwanted. For "ไก่ทอด", U(none) was .93 and U(ไก่ทอด) .07, so ไก่ทอด menu items keep an exclusion factor of .93.
- **Regex parser.** It answers the unwanted question with `none` at P 1, chosen `none` and confidence 1, so every exclusion factor is 1. It gets no negation words. Its food type answer does not change, so it still reads unwanted keywords as wanted. That gap is intended.
- **Unchanged parts.** The price number (A9), the budget caps, the urgency caps, the 0.5 cut (A6) and how recommended restaurants are ranked all stay as they are.
- **Missing answer.** A Jev response with no `unwanted` answer throws the same "no answer for" error as the other questions.
- **Page, question cards.** The unwanted card has the label ไม่เอา and sits between the food type card and the budget card. Its text is the unwanted question's instructions. Collapsed, it shows the chosen option and, for Jev, the question confidence. Expanded, it shows P for every option, including ไม่มี.
- **Page, menu item cards.** The match confidence line reads มั่นใจ = ประเภท × ไม่เอา × งบ × ความเร็ว.
- **Adjust points.** A2 now covers the Thai wording of four Jev questions. The exclusion factor has no tunable value, so it adds no adjust point.
- **`PIPELINE.md`.** Update it in the same change:
  - chart 1: four answers
  - chart 2: four questions
  - chart 3: the Regex parser answers ไม่มี
  - chart 4: the exclusion factor and the four-factor product
  - the A2 row

## Testing Decisions

- **Seam.** There is one seam, the existing `search(db, query, parser, { apiKey })`, the function the page and the tests already call. Tests check external behavior: which planted menu items are shown or hidden, and the answer keys. They do not check the formula's intermediate values.
- **Regex tests** always run and need no key:
  - The `unwanted` answer's keys are the 15 food types plus `none`, `none` has P 1, and chosen is `none`.
  - Every menu item's exclusion factor is 1.
  - "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" still shows ไก่ทอด menu items. This pins the decision that the Regex parser gets no negation.
  - Every existing Regex test passes unchanged.
- **Live Jev tests** are skipped without `TYPESAFE_API_KEY`, like the existing ones. They assert loosely on planted menu items:
  - "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" hides every menu item with the food type ไก่ทอด, เบอร์เกอร์/พิซซ่า or เครื่องดื่ม. It shows at least one ก๋วยเตี๋ยว menu item and one ส้มตำ menu item.
  - "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" hides every ไก่ทอด menu item, including ข้าวมันไก่ทอด (`khao-man-kai-tod-55`, two food types). It shows ข้าวมันไก่ต้ม (`near-chicken-rice-2`).
  - "ไม่เอาไก่ทอด เอาข้าวผัด" shows only menu items with the food type ข้าวผัด, and none with ไก่ทอด.
  - "ไก่ทอด" still shows all 14 ไก่ทอด menu items.
  - The request carries four questions, and `answers.unwanted.probabilities` has a key for every food type plus `none`.
- **Prior art.** The Regex block and the live `describe.skipIf` Jev block in the search tests, and the planted menu item ids they already use.
- **Seed data.** It already holds every planted case these tests need: ข้าวมันไก่ทอด with two food types, ข้าวมันไก่ต้ม, ข้าวผัด, เบอร์เกอร์/พิซซ่า and เครื่องดื่ม menu items. No seed change is needed.
- **Known thin margin.** In the prototype, the pizza menu items for the case 1 query came out at match confidence 0.48, hidden by only 0.02. If the live test flips, that is a real signal. Tune the A2 wording; do not loosen the test.
- **No offline test for the exclusion factor.** The Regex parser never excludes anything, so the exclusion factor is covered only by the live tests. This is accepted, and it follows the existing live, no-mock pattern.

## Out of Scope

- **Restaurant kind**, as in "อะไรก็ได้ที่อยู่ในร้านส้มตำ". It gets its own grilling and spec. Open there: does "ร้านส้มตำ" mean a category (อาหารอีสาน) or any restaurant that sells a ส้มตำ menu item? Must the food type wanted and the restaurant kind both hold? Does only a query about the restaurant (ร้าน…) set the restaurant kind? And what is the wording of the restaurant-kind question? The prototype showed the exclusion questions do not affect it: both shapes showed all 95 menu items.
- **Negation in the Regex parser**, with words such as ไม่ใช่, ไม่เอา, ยกเว้น and นอกจาก, and the question of where a negation ends.
- **Two or more wanted food types**, as in "ไก่ทอดหรือพิซซ่าก็ได้". This is today's limit. In the prototype the food type question gave ไก่ทอด .76 and พิซซ่า .06, so the pizza menu items stay hidden.
- **"ข้าว" as "rice dishes"**, a concept that spans several food types.
- **Unwanted things that are not food types**: ingredients (ซอส, ผัก), cooking styles (ของทอด), tastes (เผ็ด), categories and restaurants.
- **One question per food type**, either a `score` or a pair of `noul`s. It was measured and rejected; see Further Notes.

## Further Notes

The prototype was run once on 2026-11-27 with `jev-1.13.0`, one call per query and shape. Counts are menu items shown out of 95, with only the food type and exclusion factors applied. "General" is the shape chosen here. "Per food type" is one `score` per food type with the levels ไม่ต้องการ / ไม่ได้พูดถึง / อยากกิน.

| Query | General (4 questions) | Per food type (17 questions) |
|---|---|---|
| ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า | 59. Hides the three food types. Unwanted split ไก่ทอด .39 / เครื่องดื่ม .36 / พิซซ่า .20; food type wanted ไม่ระบุ .97 | 59. Hides the three. P(ไม่ต้องการ) .83 / .94 / .85 |
| อะไรก็ได้ที่อยู่ในร้านส้มตำ | 95. Food type wanted ไม่ระบุ .80, ส้มตำ .20 | 95 |
| ไก่ทอด | 14. Unwanted ไม่มี .93 | 14 |
| อะไรก็ได้ที่ไม่ใช่ไก่ทอด | 81. Hides only ไก่ทอด | 77. Also hides ข้าวมันไก่ (P(ไม่ต้องการ) .72), which is wrong |
| ไม่เอาไก่ทอด เอาข้าวผัด | 4, ข้าวผัด only | 4 |
| ไก่ทอดหรือพิซซ่าก็ได้ | 14. Loses pizza | 19. Keeps both |

Why the general shape won:

- It matched what the developer wanted: general questions, not one per food type.
- It was right on every exclusion query.
- It asks 4 questions instead of 17.
- The per-food-type shape wrongly hid ข้าวมันไก่ for "ไม่ใช่ไก่ทอด". It was also noisy: for "ไก่ทอด" it gave food types the query never named P(ไม่ต้องการ) up to .67 (ของหวาน).

Not measured: how much Jev's split varies between calls, and the latency of a four-question call against today's three.
