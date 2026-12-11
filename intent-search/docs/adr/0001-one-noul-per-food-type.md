# One noul per food type

Date: 2026-11-30

Status: accepted, partly replaced. The one-request decision is replaced by [ADR 0002](./0002-negation-scope-split.md): the Jev parser now sends the wanted and the unwanted nouls as two requests. The rest stands.

## Context

The Jev parser asked each of its two questions, wanted food types and unwanted food types, as one Jev `choice`. A `choice` selects one option and spreads one probability over all of them. "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" split it ข้าวมันไก่ .75, เบอร์เกอร์/พิซซ่า .21, so the search could not tell two unwanted food types from one unwanted food type and an unsure guess. Jev has no multi-select. The options and test calls are in [research/jev/jev-multi-answer.md](../../../research/jev/jev-multi-answer.md).

## Decision

### 30 nouls in one request, not 2 choices

Each question is one yes/no question (`noul`) per food type: 15 wanted and 15 unwanted, all in the one request the Jev parser already makes. Each food type gets its own probability, so food types do not compete for one. Jev evaluates the questions of a request independently, and one request keeps one parser call per search at about the same latency. The 8.9k input tokens measured were for 15 unwanted nouls plus the type `choice`; the shipped 30-noul request has not been measured.

### The search reads the chosen food types, not their probabilities

Option (a) kept probabilities in the factors (exclusion = 1 − the largest unwanted noul probability of the menu item's food types). Option (b), taken here, reads only which food types are chosen: a factor is 0 or 1, for both parsers. Under (a) a small leak still lowers match confidence, and the gate (0.8) then hides menu items that should be shown; keeping leaks that low took 31 wordings of the unwanted choice. Under (b) a leak below the cut hides nothing.

The trade-off: a probability near the cut flips a food type between chosen and not chosen, and match confidence no longer says how sure the search is. Hence the bar for the wording: every live planted case passes 5 of 5 runs, and the ranges seen are written in the Known issues of [PIPELINE.md](../../PIPELINE.md).

### The cut (A13) is 0.5

A food type is chosen when its noul probability is strictly greater than 0.5: Jev says yes more likely than no. One adjust point serves both questions. A stricter cut, such as 0.7, would have missed unwanted ไก่ทอด (.61 to .68) in "…เครื่องดื่มไก่ทอดพิซซ่า".

### The gate stays

Once both factors are 0 or 1, the gate (A11) hides nothing beyond the 0.5 match confidence cut (A6). It stays in the code unchanged, so that it still works if a factor with a probability comes back. Removing the factors, A6 and A11 is a separate change that this decision does not need.

## Consequences

- Several food types can be chosen, wanted or unwanted, and the divide-by-top workaround in the exclusion factor is gone.
- Jev gives no confidence for a noul, only its probability, so neither answer nor card shows a confidence.
- Each question's wording is one template for 15 food types. A fix for one food type changes the question for all of them, so every change needs the whole live suite again.
