# 04 Search API and page

Status: ready-for-agent
Blocked by: 02

Spec: `docs/issues/intent-search/spec.md` (API contract, Page, user stories 1 to 9, 24 to 34, 39 to 44). Chart 5: `intent-search/PIPELINE.md`.

## What to build

The dev-server API and the React page, on top of the search module from ticket 02. Ticket 03 builds the Jev parser in parallel; do not touch the search module's `jev` branch.

- A Vite plugin middleware: at dev server start, rebuild `intent.db` from the seed file; serve one GET endpoint with the query text and parser name, returning the search result as JSON. Read `TYPESAFE_API_KEY` from `intent-search/.env` on the server and pass it in the search options. When the search throws, return the error message as JSON so the page can show it.
- The page, as the spec's Page section says: header with "BTS อารีย์ (จำลอง)", parser toggle, search on Enter only, intent chips (question confidence only in Jev mode, `≤ N บาท จากตัวเลข` when a price number set the cap), menu item cards with the `มั่นใจ X% = ประเภท a × งบ b × ความเร็ว c` line, recommended restaurant panel (right column on wide screens), raw request / response panel closed by default, the "ไม่พบเมนูที่ตรง" empty state, and the error in place of results.
- Thai labels come from the shared constants module.

## Acceptance criteria

- [ ] `npm run dev` starts everything; a regex search for "ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท" shows the planted results in the browser.
- [ ] Jev mode with no key shows the error on the page; switching back to regex works.
- [ ] The key never reaches the browser.
- [ ] `npm test` still passes. The page and middleware need no tests (spec: one seam).
