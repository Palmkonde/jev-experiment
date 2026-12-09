# 01: Draft the invented reviews

Status: ready-for-agent
Blocked by: none
Type: AFK

Spec: [spec.md](../spec.md), section 3. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

Claude drafts the invented review data the rest of the build stands on: 155 Thai reviews from 32 reviewers over the 20 restaurants (19 restaurants with 8 reviews, the sparse one with 3), with stars, text and a date. 42 of them are planted text cases (7 types, 6 each) and nine planted reviewer and restaurant patterns are placed as the spec lists them. A separate file maps each review to its planted case type, and a pattern list says which reviewers are “habit” and which restaurants are “really bad”. No polarity is recorded anywhere: the person writes the Answer key in a later ticket, blind to the case types.

Seed checks run in Vitest and fail on any drift from the spec.

## Acceptance criteria

- [ ] 155 reviews, 32 reviewers; 19 restaurants with 8 reviews and one with 3; every reviewer is on 3 to 12 restaurants
- [ ] 7 planted case types × 6 reviews = 42, one type per review, the rest ordinary; the case file covers every review exactly once
- [ ] All nine planted patterns hold and are listed in the pattern file (checked by tests, including the two known limits: boosted restaurant, mildly harsh reviewer)
- [ ] Every review has stars 1 to 5, Thai text and a posted_on date; reviewers have an invented Thai display name
- [ ] The reviews carry no polarity and no case type; the generator for menu data is unchanged
- [ ] The page shows nothing new yet: this ticket changes seed files and tests only
