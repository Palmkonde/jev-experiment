# 01: Bun installs and runs the intent search scripts

Status: resolved

**What to build:** A developer sets up and runs the intent search with Bun: `bun install` from a clean checkout, then `bun run dev` serves the page and the search, and `bun run test` runs the tests. `bun.lock` replaces `package-lock.json`. Bun only installs the packages and starts the scripts: Vite, Vitest and the search keep running on Node, because Bun's runtime has no `node:sqlite`, which the seed data loader uses. The research site stays on npm.

Spec: `docs/issues/negation-scope/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** None (can start immediately).

- [ ] `bun install` in the intent search, from a clean checkout with no installed packages, installs everything the page, the search and the tests need.
- [ ] `bun.lock` is committed and `package-lock.json` is removed from the intent search. The research site's `package-lock.json` is unchanged.
- [ ] `bun run test` gives the same result as `npm test` did before the change: 39 passed, 11 skipped without `TYPESAFE_API_KEY`.
- [ ] `bun run dev` serves the page, and a Regex parser search from the page returns menu items.
- [ ] A production build of the page still compiles.
- [ ] Vite, Vitest and the search still run on Node.
- [ ] No doc in the intent search tells the reader to run an npm command. PIPELINE.md's Data rules say `bun run test`, and `TYPESAFE_API_KEY=… bun run test` for the live cases.

## Answer

Done in fac5029. `bun run test` gave 39 passed, 11 skipped. The page was checked over HTTP, not clicked through in a browser.
