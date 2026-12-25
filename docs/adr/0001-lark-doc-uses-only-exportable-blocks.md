# The Lark doc uses only blocks the Markdown export can hold

The report to the manager lives in a Lark doc, because that is where the manager and colleagues read it, adjust it and comment on it. The doc is the source of truth, and `lark-docs/` keeps a Markdown mirror made by `export-lark-doc.js`. So the doc is styled only with blocks the export turns into Markdown: headings, bold and inline code, bullets, callouts, tables, images, videos (as a link to the file), dividers and mermaid charts. Anything else exports as an "unsupported block" comment and breaks the "mirror differs only in the first line" check, so it is not used.

The one exception is the whiteboard. It exports as a placeholder, so it is edited in Lark only and nothing in the mirror depends on its content.

## Considered options

- **Markdown as the source, published to Lark:** the mirror would be exact by construction, but reviewers would comment on a copy and not on the file they were sent, and a colleague's edit in Lark would be overwritten on the next publish.
- **Lark-native styling with no mirror:** any block is allowed, but the report can no longer be diffed, reviewed in the repo or checked against the scorer.

## Consequences

- A reader who wants a new kind of block (a column layout, a status badge, an embedded sheet) must first check that the export holds it, or give it up.
- Figures are images and videos saved under `lark-docs/images/`; numbers go in tables so they stay in the mirror as text.
- Comments live only in Lark and do not export, so they are checked in the Lark comment panel at every re-sync.
- The recommendation callout comes first, and a result with an interval that includes 0 is worded "no clear difference", never "tie".
