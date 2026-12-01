# 13: Show the cheapest top-ups with the Regex parser

Status: resolved

Spec: [Restaurant page](../spec.md), sections "Requests", "Picking top-ups" and "What แนะนำ shows". Terms follow `intent-search/GLOSSARY.md`.

**What to build:** with the Regex parser, a person whose basket is short of the minimum spend sees up to 3 cheapest top-ups under แนะนำ and adds one with a single button.

**Blocked by:** 12.

- [x] A top-up picker, callable on its own, returns only minimal sets that reach the minimum spend, never using a menu item that is in the basket or has an unwanted food type.
- [x] Regex order: lower total, then fewer menu items, then menu order (seed order). At most 3 (A18, one named value, listed in `PIPELINE.md`).
- [x] The top-up request takes restaurant, parser, basket and unwanted food types, as the spec's contract shows. For Regex, `probabilities` and `raw` are `null`. An empty basket, or one at or above the minimum spend, gets no top-ups.
- [x] The server rejects an unknown parser, restaurant or food type, and a basket id that is repeated or from another restaurant. Failure is status 500 with `{ error }`.
- [x] The page sends the request on opening and after each basket change, clears the old top-ups at once, and drops a reply for an older basket, parser or restaurant.
- [x] แนะนำ sits below the basket. Each card shows its menu items with prices, "+65 บาท · รวม 125 บาท · เกิน 45 บาท", and one button, เพิ่ม or เพิ่มทั้ง N เมนู.
- [x] In place of the cards: เลือกเมนูใส่ตะกร้าก่อน for an empty basket, ถึงยอดขั้นต่ำแล้ว at or above the minimum spend, ไม่มีชุดเมนูที่ถึงยอดขั้นต่ำ when there are no top-ups, and the request's error when it fails. No waiting line with Regex.
- [x] "ไม่แนะนำ: <food types> (จากคำค้นหา)" shows below, when the query has unwanted food types. Those menu items stay listed and addable.
- [x] The ราคาไม่เกิน and ส่งภายใน filters do not apply to top-ups.
- [x] Code and docs never call a top-up "recommended".
- [x] Picker tests cover: only minimal sets; exactly the minimum spend, for a set and for a basket; the Regex order, with a hand-written menu for "fewer menu items"; at most 3; excluded menu items; no reachable set.
- [x] Planted case: ส้มตำไทย at `near-fried-chicken` with ไก่ทอด unwanted gets no top-ups.

Jev top-ups come in ticket 14. Until then แนะนำ needs no content with the Jev parser.

## Answer

Done in d43a7e6. The page was checked in headless Chrome only. Review fixes are in 834fb71. `bun run test` with the key gave 112 passed on 0c5ba9e, in one run.
