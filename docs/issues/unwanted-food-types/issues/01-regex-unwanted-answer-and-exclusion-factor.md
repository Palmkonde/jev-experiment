# 01: Regex parser answers the unwanted question; the page shows the fourth card and the exclusion factor

Status: ready-for-agent

**What to build:** Every search result carries a fourth answer, the unwanted food type. Every menu item's match confidence has a fourth factor, the exclusion factor. The Regex parser answers ไม่มี at 100%, so its exclusion factor is 1 everywhere and its results do not change. On the page, the ไม่เอา question card sits between ประเภท and งบ, and each menu item card shows the exclusion factor in its match confidence formula. This is the tracer bullet. The Jev parser fills the same answer and factor in ticket 02.

Spec: `docs/issues/unwanted-food-types/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** None (can start immediately).

- [ ] The search result's `answers` has `unwanted`, in the same answer shape as the other three answers. Its options are the 15 food types plus `none` (Thai label ไม่มี).
- [ ] The Regex parser answers `unwanted` with `none` at P 1, chosen `none` and confidence 1. Every other option is at P 0.
- [ ] Each menu item's `factors` has `exclusion`. Match confidence is type × exclusion × budget × urgency.
- [ ] With the Regex parser, every menu item's exclusion factor is 1.
- [ ] With the Regex parser, "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" still shows ไก่ทอด menu items. This pins the decision that the Regex parser gets no negation.
- [ ] The page shows a ไม่เอา card between ประเภท and งบ. Collapsed, it shows the chosen option. Expanded, it shows P for every option, including ไม่มี.
- [ ] Each menu item card reads มั่นใจ = ประเภท × ไม่เอา × งบ × ความเร็ว.
- [ ] Every existing test passes unchanged, and `npm test` is green without `TYPESAFE_API_KEY`.

## Comments
