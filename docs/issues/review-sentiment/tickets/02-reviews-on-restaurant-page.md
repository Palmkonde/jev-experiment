# 02: Reviews on the restaurant page

Status: ready-for-agent
Blocked by: 01
Type: AFK

Spec: [spec.md](../spec.md), section 6 and 7.1 to 7.4. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

A person opens a restaurant and sees its reviews, built properly (not from the prototype branch, which is a look reference only). The seed loads into new reviewer and review tables on every rebuild. The reviews route returns the list with each reviewer's line (review count and average stars across all their restaurants), the Reviewer flag, the average, the count and the count per star. The search route gains the average stars and review count for each restaurant, and the search card shows them.

The restaurant page gets the top strip (average, five stars, count, star graph, the invented-data note), the review cards under the menu (reviewer line, stars, text, date, flag chip) and the star filter with counts, newest first. Fewer than 5 reviews and no reviews have their states. There are no polarity chips, hand-label chip or summary box yet: those come with their own tickets.

## Acceptance criteria

- [ ] Reviewer and review tables load from the seed files on every start; a missing required file stops the rebuild with a clear error
- [ ] The reviews route returns the shape in spec 7.4; the flag is 1, 5 or null and is computed at request time (5 or more reviews, all the same extreme star, adjust point A23)
- [ ] Search results carry average stars and review count from one grouped query; the search card shows them and shows neither for a restaurant with no reviews
- [ ] Strip, cards, filter, few-review note “รีวิวน้อยเกินไปที่จะสรุป”, no-review state “ยังไม่มีรีวิว” and the invented-data note match spec section 6; every review stays in the plain average
- [ ] Vitest: API shapes on an in-memory database; the flag fires for the serial 1-star and 5-star reviewers and not for the boosted-restaurant reviewers or the mildly harsh reviewer; search carries the new fields
- [ ] Demo: open the really bad restaurant, the split restaurant, the sparse restaurant and a restaurant the serial 1-star reviewer rated
