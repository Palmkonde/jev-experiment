# 01: Hide rejected menu items in the restaurant page's เมนู list

**What to build:** On the restaurant page, a menu item not in the basket that the query rejects (an unwanted probability over the cut after the Jev parser, an unwanted food type after the Regex parser) is a hidden menu item: it leaves the เมนู list. With "แสดงที่ซ่อน" on, hidden menu items show below the shown ones, greyed, with the same values as a shown card (เข้ากัน, ไม่เอา) and their เพิ่ม button, so the person can still put one in the basket on purpose. The ตัดออก section is deleted: เมนู is the only place hidden menu items show.

Items stay hidden whatever the basket total, including after it reaches the minimum spend. The Jev parser asks the unwanted probability only through the goes-with call, so with an empty basket it hides nothing; no extra Jev call is added. The Regex parser hides as soon as the restaurant page opens, empty basket included. Top-ups are unchanged: they already leave rejected menu items out.

Found when searching "พิซซ่าไม่เอาเครื่องดื่มซ่าๆ" with the Jev parser: with พิซซ่ามาร์เกอริต้า (ถาดเล็ก) in the basket, Jev gave น้ำมะนาวโซดา an unwanted probability of 0.91, yet it still showed in เมนู.

See `intent-search/GLOSSARY.md`: **Hidden menu item** (now covers the restaurant page), **Top-up**. **Dropped top-up candidate** was removed from the glossary.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] With the Jev parser and a non-empty basket, a menu item whose unwanted probability is over the cut is not in the เมนู list with "แสดงที่ซ่อน" off
- [x] With the Regex parser, a menu item with an unwanted food type is not in the เมนู list with "แสดงที่ซ่อน" off, even with an empty basket
- [x] A menu item in the basket is never hidden
- [x] Hidden menu items stay hidden after the basket reaches the minimum spend
- [x] With "แสดงที่ซ่อน" on, hidden menu items show below the shown ones, greyed, with เข้ากัน and ไม่เอา when asked, and a working เพิ่ม button
- [x] The ตัดออก section is gone from the page
- [x] The server's list of rejected menu items no longer depends on whether top-ups are sought; tests updated to match
- [x] `intent-search/PIPELINE.md` describes the new behaviour in place of the ตัดออก list
