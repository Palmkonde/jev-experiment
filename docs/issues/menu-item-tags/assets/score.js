// Scores baseline.json against answer-keys.json with ticket 04's error count and prints a markdown table.
// Run: node score.js [results.json] (default baseline.json).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = (f) => new URL(f, import.meta.url);
const keys = JSON.parse(readFileSync(here('answer-keys.json'), 'utf8'));
const file = process.argv[2] ?? 'baseline.json';
const { runDate, results } = JSON.parse(readFileSync(here(file), 'utf8'));
// Jev parser: cases where a wanted tag can only rank (1, 4, 5). Regex parser: case 5's answer key says "ranked first".
const RANK_ONLY = { Jev: new Set(['อยากกินกุ้ง', 'ของหวานเย็นๆ', 'ข้าวผัดกุ้ง']), Regex: new Set() };
const RANKED_TOO = { Jev: new Set(), Regex: new Set(['ข้าวผัดกุ้ง']) };
// "Ranked first" means first of everything shown, either items included, or dropping them would make it first by default.
const FULL_ORDER = new Set(['ข้าวผัดกุ้ง']);

// Either items are dropped first (condensed list). Set: must-show hidden + must-hide shown.
// Top N: must-show outside the first N, N = |mustShow|. Rank-only scores top N alone; ranked-too adds it to the set count.
function errors(key, shownIds, { rankOnly = false, rankedToo = false, fullOrder = false } = {}) {
  const either = new Set(key.either ?? []);
  const judged = shownIds.filter((id) => !either.has(id));
  const top = key.mustShow.filter((id) => !(fullOrder ? shownIds : judged).slice(0, key.mustShow.length).includes(id)).length;
  if (rankOnly) return top;
  const set = key.mustShow.filter((id) => !judged.includes(id)).length + key.mustHide.filter((id) => judged.includes(id)).length;
  return set + (rankedToo ? top : 0);
}
// self-check of the rules
assert.equal(errors({ mustShow: ['a'], mustHide: ['b'] }, ['b', 'c']), 2);
assert.equal(errors({ mustShow: ['a'], mustHide: ['b'] }, ['b', 'a'], { rankOnly: true }), 1);
assert.equal(errors({ mustShow: ['a'], mustHide: ['b'], either: ['e'] }, ['e', 'a'], { rankOnly: true }), 0);
assert.equal(errors({ mustShow: ['a'], mustHide: [], either: [] }, ['c', 'a'], { rankedToo: true }), 1);
assert.equal(errors({ mustShow: ['a'], mustHide: [], either: ['e'] }, ['e', 'a'], { rankedToo: true, fullOrder: true }), 1);

const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
const lines = [
  `| # | Query | Parser | Errors per run | Mean | Min–max | Shown per run |`,
  `|---|---|---|---|---|---|---|`,
];
results.forEach(({ query, regex, jev }, i) => {
  const key = keys[i];
  assert.equal(key.query, query);
  for (const [parser, runs] of [['Regex', regex], ['Jev', jev]]) {
    const rankOnly = RANK_ONLY[parser].has(query);
    const rankedToo = RANKED_TOO[parser].has(query);
    const fullOrder = FULL_ORDER.has(query);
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
