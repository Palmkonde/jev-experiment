# 07: Which planted cases and tests prove the top-ups?

Type: grilling
Status: resolved
Blocked by: 02, 03

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which planted cases and tests show that top-ups work, given [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md) and [How is a top-up ranked from Jev's probabilities against overspend?](03-top-up-ranking.md)? Settle:

- Which seed baskets have known expected top-ups, and whether the seed needs new menu items for them.
- What a live Jev case asserts, since probabilities move between runs and with `jev-latest`. Live cases are skipped without `TYPESAFE_API_KEY`.
- Which rules canned-response cases cover, as the search tests have: minimal sets, the score, tie-breaks, unwanted food types, no set reaching the minimum spend, the Regex baseline.

## Answer

**Planted cases.** Four baskets from the current seed. No new menu items.

| Basket | Expected top-ups | What it shows |
|---|---|---|
| ไก่ทอดหาดใหญ่ (เล็ก), `near-fried-chicken` | ส้มตำไทย first | goes-with beats the same food |
| ไอศกรีมกะทิ, `shabu-ari` | ชาเขียวเย็น first | overspend counts against a set |
| บัวลอยไข่หวาน, `bua-loy` | น้ำมะพร้าวปั่น first, ทับทิมกรอบ + ลอดช่องสิงคโปร์ second | a top-up of two menu items |
| ส้มตำไทย, `near-fried-chicken`, ไก่ทอด unwanted | none, with the line saying none can reach the minimum spend | unwanted food types leave nothing |

**Live cases.** The first three baskets assert which top-up comes first, and for `bua-loy` also which comes second. They also assert the request shape from [What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md), with model `jev-latest`. They never assert probability values, scores or the version that answers. Skipped without `TYPESAFE_API_KEY`. The fourth case needs no Jev probabilities.

**Ranking rules.** The tests call the top-up picker directly with a hand-written menu, basket, probabilities and unwanted food types. So the spec requires the picker to be callable on its own, wherever it runs. The rules:

1. Only minimal sets.
2. A set reaching exactly the minimum spend counts, and a basket exactly at it gets no top-ups.
3. Score = mean goes-with probability × minimum spend ÷ basket total after the top-up.
4. Ties: lower total, then fewer menu items, then menu order.
5. At most 3, with no probability cut.
6. Menu items in the basket or of an unwanted food type are never used.
7. No set reaches the minimum spend: no top-ups.
8. Regex baseline: lower total, then fewer menu items, then menu order.

**Jev side.** Stubbed `fetch`, as in the search tests: the request, a missing or non-number noul, a Jev error, no call with the Regex parser or an empty basket, and a call for a basket at or above the minimum spend. The last two need the choice to call Jev to sit where a test can reach it without the page: see [What does the restaurant page send to `/api`, and what comes back?](08-api-contract.md).

**Not tested.** Dropping a stale reply: the repo has no page tests.

### Measured

Live `jev-latest`, 2026-12-01: every seed basket of one menu item under 80 บาท, 59 baskets, 5 runs each. The script was not kept.

- The first top-up changed between runs in 8 baskets. None of them is a planted case.
- ไก่ทอดหาดใหญ่ (เล็ก): ส้มตำไทย .56, next ไก่ทอดกับข้าวสวย .42 (scores of one run; smallest margin over 5 runs .125).
- ไอศกรีมกะทิ: ชาเขียวเย็น .68, next สุกี้ชุดเล็ก .26 (smallest margin .407). All five candidates had probabilities of .60 to .73, so the order comes from overspend.
- บัวลอยไข่หวาน: น้ำมะพร้าวปั่น .63, then the pair .38 (smallest margin .25).
- No seed basket has two top-ups of equal total and different size, so "fewer menu items" can only be tested with a hand-written menu.

