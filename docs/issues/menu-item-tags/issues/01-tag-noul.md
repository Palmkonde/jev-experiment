# 01: What does Jev ask to give a tag probability?

Type: prototype
Status: open
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which Jev request gives every seed menu item name a tag probability for every starter tag, good enough to list suggested tags highest first? Settle:

- The Thai wording of the tag noul and its criteria, given the menu item name only, and whether one wording fits all four kinds of tag (cooking, main ingredient, taste, temperature) or each kind needs its own.
- How the nouls are grouped into requests: one request per name with 15 nouls, one per tag with 85 nouls, or larger batches. 85 names × 15 tags is 1,275 nouls; `PIPELINE.md` Known issues gives about 130 input tokens per question and a 64k token cap per request. Give the measured input tokens and time for the chosen grouping, and the cost of asking one new tag about every name.
- What the result looks like for a person to review: suggested tags per name, highest first, with their tag probabilities.

Probe on a handful of names with an obvious answer and a few hard ones (หมูกรอบ for ทอด, ส้มตำไทย for กุ้ง, ต้มยำ for เผ็ด). Link the probe script and its output from the answer; don't paste them in.
