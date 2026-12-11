// Scores baseline.json against answer-keys.json with ticket 04's error count and prints a markdown table.
// Run: node score.js [results.json] (default baseline.json). compare.js imports score and scoreOptions.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const here = (f) => new URL(f, import.meta.url);
const keys = JSON.parse(readFileSync(here('answer-keys.json'), 'utf8'));
const RANK_ONLY = { Jev: new Set(['อยากกินกุ้ง', 'ของหวานเย็นๆ', 'ข้าวผัดกุ้ง']), Regex: new Set() };
const RANKED_TOO = { Jev: new Set(), Regex: new Set(['ข้าวผัดกุ้ง']) };
// "Ranked first" means first of everything shown, either items included, or dropping them would make it first by default.
const FULL_ORDER = new Set(['ข้าวผัดกุ้ง']);

// Either items are dropped first (condensed list). Set: must-show hidden (misses) + must-hide shown (false shows).
// Top N: must-show outside the first N, N = |mustShow|, counted as misses. Rank-only scores top N alone; ranked-too adds it.
// Returns { misses, falseShows, errors, judged, ids }: judged is the menu items scored, ids the menu items that are errors.
export function score(key, shownIds, { rankOnly = false, rankedToo = false, fullOrder = false } = {}) {
  const either = new Set(key.either ?? []);
  const judged = shownIds.filter((id) => !either.has(id));
  const outsideTop = key.mustShow.filter((id) => !(fullOrder ? shownIds : judged).slice(0, key.mustShow.length).includes(id));
  const hidden = rankOnly ? [] : key.mustShow.filter((id) => !judged.includes(id));
  const falseShows = rankOnly ? [] : key.mustHide.filter((id) => judged.includes(id));
  const missed = [...new Set([...hidden, ...(rankOnly || rankedToo ? outsideTop : [])])];
  const misses = hidden.length + (rankOnly || rankedToo ? outsideTop.length : 0);
  const scored = rankOnly ? key.mustShow.length : key.mustShow.length + key.mustHide.length;
  return { misses, falseShows: falseShows.length, errors: misses + falseShows.length, judged: scored, ids: [...missed, ...falseShows] };
}
const errors = (...args) => score(...args).errors;
// Jev parser: cases where a wanted tag can only rank (1, 4, 5). Regex parser: case 5's answer key says "ranked first".
export const scoreOptions = (parser, query) => ({ rankOnly: RANK_ONLY[parser].has(query), rankedToo: RANKED_TOO[parser].has(query), fullOrder: FULL_ORDER.has(query) });
// self-check of the rules
assert.equal(errors({ mustShow: ['a'], mustHide: ['b'] }, ['b', 'c']), 2);
assert.equal(errors({ mustShow: ['a'], mustHide: ['b'] }, ['b', 'a'], { rankOnly: true }), 1);
assert.equal(errors({ mustShow: ['a'], mustHide: ['b'], either: ['e'] }, ['e', 'a'], { rankOnly: true }), 0);
assert.equal(errors({ mustShow: ['a'], mustHide: [], either: [] }, ['c', 'a'], { rankedToo: true }), 1);
assert.equal(errors({ mustShow: ['a'], mustHide: [], either: ['e'] }, ['e', 'a'], { rankedToo: true, fullOrder: true }), 1);
assert.deepEqual(score({ mustShow: ['a'], mustHide: ['b'] }, ['b', 'c']), { misses: 1, falseShows: 1, errors: 2, judged: 2, ids: ['a', 'b'] });

if (import.meta.url === pathToFileURL(process.argv[1]).href) printTable(process.argv[2] ?? 'baseline.json');

function printTable(file) {
  const { runDate, results } = JSON.parse(readFileSync(here(file), 'utf8'));
  const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
  const lines = [
    `| # | Query | Parser | Errors per run | Mean | Min–max | Shown per run |`,
    `|---|---|---|---|---|---|---|`,
  ];
  results.forEach(({ query, regex, jev }, i) => {
    const key = keys[i];
    assert.equal(key.query, query);
    for (const [parser, runs] of [['Regex', regex], ['Jev', jev]]) {
      const { rankOnly, rankedToo, fullOrder } = scoreOptions(parser, query);
      const ok = runs.filter((r) => !r.error);
      const e = ok.map((r) => errors(key, r.shown.map((m) => m.id), { rankOnly, rankedToo, fullOrder }));
      const failed = runs.length - ok.length ? ` (${runs.length - ok.length} failed)` : '';
      const mean = e.reduce((s, x) => s + x, 0) / e.length;
      lines.push(
        `| ${i + 1} | ${query} | ${parser}${rankOnly ? ' (top N)' : rankedToo ? ' (+ top N)' : ''} | ${e.join(', ')}${failed} | ${fmt(mean)} | ${Math.min(...e)}–${Math.max(...e)} | ${ok.map((r) => r.shown.length).join(', ')} |`,
      );
    }
  });
  console.log(`Run ${runDate}\n${lines.join('\n')}`);
}
