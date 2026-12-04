# 05: How good must suggested tags be to show an owner?

Type: grilling
Status: resolved
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

What makes suggested tags good enough to show an owner? Set this before [Keep or drop the suggested tags for every seed menu item](02-keep-seed-tags.md) is done, so the kept tags can't shape the bar. Settle:

- The measure that compares the kept tags with Jev's order. For example: the share of kept tags that sit in Jev's top 3 for their name, the share of names whose top suggestion was kept, or how often a person added a tag Jev ranked low.
- The bar for a "yes", and what a "no" would mean for onboarding: owners pick tags with no suggestions, or tags are dropped.
- Whether the bar differs by kind of tag. Taste tags such as เผ็ด may be harder to guess from a name than main ingredient tags.

## Answer

Settled by grilling on 2026-12-04, before [Keep or drop the suggested tags for every seed menu item](02-keep-seed-tags.md) is done, so the kept tags cannot shape the bar.

**Blind review.** In ticket 02 the person sees each name with all 15 starter tags in tag list order, with no tag probabilities and no Jev order, and ticks the tags the name has. Jev's order is joined only afterwards. A person shown Jev's order would anchor on it and inflate the score. "Added" is no longer its own count: every kept tag is just kept.

**Measure: pooled R-precision.** For each name, N is its count of kept tags. A kept tag is a **hit** when Jev ranks it inside the top N for that name. A kept tag tied with the N-th tag's tag probability counts as a hit. The score is all hits divided by all kept tags. This is the count the ticket 01 probe used and the idea [How do we score and chart the planted cases?](08-scoring-research.md) used for rank-only cases. It is scored on the one Jev run saved in ticket 02, the order an owner would see, with its Jev version recorded. There are no repeat runs: in the probe, two runs differed by at most 1 of 35.

**Bar.** "Yes" when pooled R-precision over the starter tags is at least **0.85**, with no floor on how low a single kept tag ranks, since an owner sees every tag with no cut. At 0.85, about 1 kept tag in 7 sits below where an owner looks first; below that, the order misleads more often than it helps.

**Per kind of tag.** Hits are judged per kept tag, so the score is also reported per kind: cooking (ทอด, ผัด, ต้ม, ดิบ), main ingredient (หมู, ไก่, เนื้อ, เป็ด, กุ้ง, ปลา, ปู, ไข่), taste (เผ็ด, หวาน), temperature (เย็น). A kind with 10 or more kept tags that scores under 0.85 gets no suggestions, even on an overall yes: its tags are listed unsorted. A kind with fewer than 10 kept tags is reported but not judged.

**Left out of the score.**

- Names with no kept tag have N = 0 and add nothing. Their count is reported. No extra check is added, since that would need a cut, which the map ruled out.
- ทะเล, from [Add ทะเล as the first new tag](06-add-first-tag.md), is reported on its own as the first new tag, not in the bar.

**What a "no" means.** Suggestions are removed, not tags. If the search question says yes, owners pick from the tag list grouped by kind (cooking, main ingredient, taste, temperature) without suggestions. Tags are dropped only when the search question says no. The two questions on the map stay independent.
