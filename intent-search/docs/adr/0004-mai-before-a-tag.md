# ไม่ before a tag word is a one-word negation scope

Date: 2026-12-04

Status: accepted. Decided in [How does the search use tags?](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/menu-item-tags/issues/03-search-uses-tags.md); built in `src/split.js`.

ไม่ on its own is not a negation word, since ไม่รีบ and ไม่ซ่า reject no food (ADR 0002). With tags, that reads "ไก่ทอดไม่เผ็ด" as wanting เผ็ด, the opposite of what was asked: people say ไม่เผ็ด, ไม่หวาน, ไม่ทอด, not ไม่เอาเผ็ด. So the split treats ไม่ directly before a word from the tag list as a negation word whose scope is that one word, and ends there: "ไก่ทอดไม่เผ็ด" gives outside "ไก่ทอด", inside "เผ็ด". Other words after ไม่ still reject nothing. The rule sits in the split, not in the Regex parser, so the Jev parser's unwanted question gets "เผ็ด" too.

## Considered options

- **Make ไม่ a negation word.** Every ไม่รีบ and ไม่ซ่า would open a scope that runs to a scope-ending word and reject the food named after it.
- **Read ไม่ plus a tag in the Regex parser only.** The Jev parser would then see "ไม่เผ็ด" in the text outside negation and could not hide spicy menu items.

## Consequences

- The tag list now changes how queries split: a tag an owner adds makes ไม่ before it a negation.
- ไม่ before a food type keyword that starts with a tag word ("ไม่ไก่ทอด") negates only the tag word, ไก่.
