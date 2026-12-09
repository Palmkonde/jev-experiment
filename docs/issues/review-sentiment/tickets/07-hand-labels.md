# 07: Hand labels for low-confidence fields

Status: ready-for-human
Blocked by: 05
Type: HITL (you), with an agent building the loading

Spec: [spec.md](../spec.md), section 5, 7.2, 7.3 and 11. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The person labels by hand each field that Jev's label left under the cut. The labels go in their own file so re-running the Jev job can never overwrite one. The page shows a hand label in place of Jev's, marked “ตรวจโดยคน” on the review card, and the report page counts hand-labelled fields apart.

## Acceptance criteria

- [ ] The hand-label file is keyed by review and field; a test fails if a hand label sits on a field that is not under the cut, and fails (naming the field) if an under-cut field has none
- [ ] A hand-label table loads at rebuild; a hand label naming a review or field that does not exist makes the rebuild throw
- [ ] The reviews route returns the hand label with byHand true where one exists; Jev's saved label is never changed
- [ ] The blue “ตรวจโดยคน” chip shows on any review with a hand-labelled field
- [ ] The person has labelled every under-cut field
