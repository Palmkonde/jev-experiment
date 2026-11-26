# 01 App scaffold, seed generator and SQLite loader

Status: ready-for-agent
Blocked by: none

Spec: `docs/issues/intent-search/spec.md` (sections Stack, Data model, Testing Decisions › Planted cases). Data chart and data rules: `intent-search/PIPELINE.md` §6 and "Data rules".

## What to build

The `intent-search/` app skeleton and its data, so later tickets can score menu items.

- `intent-search/package.json`: Vite + React, plain JS, Vitest. Install every dependency the later tickets need now (`vite`, `@vitejs/plugin-react`, `react`, `react-dom`, `vitest`), so tickets 03 and 04 add none. Scripts: `dev`, `test` (one Vitest run, never watch), and one to run the generator.
- `intent-search/vite.config.js` with the React plugin, and a placeholder page. Ticket 04 adds the API middleware and the real page.
- A shared constants module, importable from both server code and the browser (no Node imports): the 15 food types and the 8 categories, each with an English key and a Thai label. Later tickets add the adjust points (A1 to A10) here.
- The generator script, run by hand. It writes `intent-search/seed/restaurants.jsonl`: about 20 fictional restaurants near BTS Ari, 4 to 6 menu items each, randomized positions (within about 10 km) and prep minutes (5 to 15), at least 4 menu items per food type, and every planted case from the spec. Planted menu items need stable, readable ids so tests can name them. Run it once and commit the JSONL.
- A DB loader: build the SQLite schema (restaurant, menu item, category, food type, two join tables) with `node:sqlite` and load the JSONL into it. It takes a path, so tests use `:memory:` and the dev server (ticket 04) rebuilds `intent-search/intent.db` at start.
- Make `intent.db` gitignored.

Work out the planted positions and prices by hand against the rules in the spec (delivery time = prep + 3 min per km, budget caps = percentiles of the same food type's prices), so the planted outcomes in the spec actually hold once ticket 02 scores them. Add a recommended-restaurant tie case (two restaurants whose best menu items have equal match confidence, different delivery times).

## Acceptance criteria

- [ ] `npm install && npm test` passes in `intent-search/`.
- [ ] A test loads the real seed file into `:memory:` and checks the data rules: every food type has at least 4 menu items, every restaurant has 1+ categories from the list of 8, every menu item has 1+ food types from the list of 15, and the planted menu items exist.
- [ ] `npm run dev` serves the placeholder page.
- [ ] `intent.db` is ignored by git; the JSONL is committed.
