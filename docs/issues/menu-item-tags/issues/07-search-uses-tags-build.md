# 07: Make the search use tags

Type: task
Status: open
Blocked by: 02

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Build what [How does the search use tags?](03-search-uses-tags.md) settled, on the kept tags from [Keep or drop the suggested tags for every seed menu item](02-keep-seed-tags.md), so the planted queries can be run with tags. Done when:

- The kept tags are in the seed and in `intent.db`, and the search reads them.
- The split makes ไม่ before a tag word a one-word negation scope ([ADR 0004](../../../../intent-search/docs/adr/0004-mai-before-a-tag.md)).
- The Regex parser reads wanted and unwanted tags after taking out food type keywords, with the tag factor and the exclusion factor as settled; ไข่มุก is a เครื่องดื่ม keyword.
- The Jev parser's relatedness and unwanted questions, and the unwanted question in the goes-with call, carry the kept tags beside the name.
- The card lists tags, the answers panel shows wanted and unwanted tags, and the restaurant page rejects menu items with an unwanted tag.
- The existing tests pass, or each failure is recorded as a change tags made.

Record the extra input tokens per relatedness and unwanted question, and anything the build showed that the decision missed.
