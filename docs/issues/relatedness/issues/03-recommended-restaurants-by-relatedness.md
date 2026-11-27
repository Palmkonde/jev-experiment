# 03: Recommended restaurants ranked by relatedness

Status: ready-for-agent

**What to build:** After the Jev parser, recommended restaurants are ranked by the relatedness of their best menu item, so they agree with the menu item list. For "เครื่องดื่มซ่าๆ", the first recommended restaurant sells a fizzy drink, not the cheapest น้ำเก๊กฮวย. Each recommended restaurant card shows its relatedness. The Regex parser's recommended restaurants do not change. `PIPELINE.md` matches the new behavior.

Spec: `docs/issues/relatedness/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 02 (Relatedness sorts menu items after the Jev parser).

- [ ] On the Jev parser path, a restaurant's best menu item is its first one in the menu item order from 02.
- [ ] Restaurants are ranked by that menu item's relatedness (highest first), ties by the faster delivery time, at most A7 (5).
- [ ] Each recommended restaurant gets `relatedness`, that of its best menu item. After the Regex parser it has none, and the ranking is unchanged.
- [ ] Page: after the Jev parser, each recommended restaurant card shows a relatedness line.
- [ ] Live test: for "เครื่องดื่มซ่าๆ", the first recommended restaurant is the restaurant of the first menu item, and its `relatedness` equals that menu item's.
- [ ] Test: Regex parser recommended restaurants have no `relatedness`, and the existing recommended restaurant tests pass unchanged.
- [ ] `PIPELINE.md`: the recommended restaurants box in chart 1 says that after the Jev parser they are ranked by the relatedness of their best menu item.
