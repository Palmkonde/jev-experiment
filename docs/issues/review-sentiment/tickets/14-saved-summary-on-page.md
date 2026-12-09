# 14: Saved summary on the restaurant page

Status: ready-for-agent
Blocked by: 02
Type: AFK

Spec: [spec.md](../spec.md), section 6 and 7.2 to 7.4. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The restaurant page can show a saved Review summary. A summary table loads from an optional seed file, a summary route returns a restaurant's saved summary or null (this is the timed call: one table read and nothing else), and the purple “✦ สรุปรีวิว” box shows it. The box shows only with 5 or more reviews (adjust point A22) and a saved summary; with 5 or more reviews and no saved summary it is absent, with no fallback.

This ticket works with a hand-made test fixture; real summaries arrive in the publish ticket.

## Acceptance criteria

- [ ] The table loads at rebuild; a summary naming a restaurant that does not exist makes the rebuild throw; no file means no box and no error
- [ ] The summary route returns the saved summary or null and does nothing else
- [ ] Box text: “สรุปโดย AI จาก N รีวิว · อาจคลาดเคลื่อน” with 1 to 5 bullets; under 5 reviews the strip shows the “too few” note instead
- [ ] Vitest: route shapes (a summary and null), the under-5 rule, the absent-box case
