// Ticket 09: compares baseline-rerun.json with tags.json (from tags-run.js) by ticket 04's rules.
// Run: node compare.js. Writes long-table.csv (parser, case, variant, run, misses, false_shows, errors, judged, jev_version);
// prints per case and parser the verdict (improve / same / worse), the bar from ticket 04, and the menu items still wrong with tags.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { rebuildDb } from '../../../../intent-search/src/db.js';
import { readMenuItems } from '../../../../intent-search/src/search.js';
import { score, scoreOptions } from './score.js';

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));
const keys = read('answer-keys.json');
const variants = { baseline: read('baseline-rerun.json').results, tags: read('tags.json').results };
const nameOf = Object.fromEntries(readMenuItems(rebuildDb(':memory:')).map((m) => [m.id, m.name]));
const PARSERS = { Regex: 'regex', Jev: 'jev' };

const rows = [];
for (const [variant, results] of Object.entries(variants))
  results.forEach(({ query, ...runs }, i) => {
    assert.equal(keys[i].query, query);
    for (const [parser, field] of Object.entries(PARSERS))
      runs[field].forEach((r, run) => {
        assert.ok(!r.error, `${variant} ${parser} ${query}: ${r.error}`);
        const s = score(keys[i], r.shown.map((m) => m.id), scoreOptions(parser, query));
        const meta = r.jevResponseMeta && (r.jevResponseMeta.wanted ?? r.jevResponseMeta.relatednessAndUnwanted);
        rows.push({ parser, case: i + 1, variant, run: run + 1, misses: s.misses, false_shows: s.falseShows, errors: s.errors, judged: s.judged, jev_version: meta?.model ?? '', ids: s.ids });
      });
  });
const columns = ['parser', 'case', 'variant', 'run', 'misses', 'false_shows', 'errors', 'judged', 'jev_version'];
writeFileSync(here('long-table.csv'), [columns.join(','), ...rows.map((r) => columns.map((c) => r[c]).join(','))].join('\n') + '\n');

// Regex: any change. Jev: mean change of 1 or more; clear when no tags run overlaps any baseline run.
function verdict(parser, base, tags) {
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const delta = mean(tags) - mean(base);
  const call = parser === 'Regex' ? Math.sign(delta) : delta <= -1 ? -1 : delta >= 1 ? 1 : 0;
  const clear = parser === 'Jev' && call !== 0 && (call < 0 ? Math.max(...tags) < Math.min(...base) : Math.min(...tags) > Math.max(...base));
  return { delta, verdict: ['improve', 'same', 'worse'][call + 1] + (clear ? ' (clear)' : '') };
}
assert.equal(verdict('Jev', [2, 2], [1, 0.9]).verdict, 'improve (clear)');
assert.equal(verdict('Jev', [1.8, 1.8], [1.4, 1.4]).verdict, 'same');
assert.equal(verdict('Regex', [1], [2]).verdict, 'worse');

const errorsOf = (parser, c, variant) => rows.filter((r) => r.parser === parser && r.case === c && r.variant === variant).map((r) => r.errors);
for (const parser of Object.keys(PARSERS)) {
  console.log(`\n${parser}`);
  const counted = [];
  for (const [i, { query }] of keys.entries()) {
    const base = errorsOf(parser, i + 1, 'baseline');
    const { delta, verdict: v } = verdict(parser, base, errorsOf(parser, i + 1, 'tags'));
    if (Math.max(...base) > 0) counted.push(v);
    const wrong = [...new Set(rows.filter((r) => r.parser === parser && r.case === i + 1 && r.variant === 'tags').flatMap((r) => r.ids))];
    console.log(`  ${i + 1} ${query}: ${v} (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}); still wrong with tags: ${wrong.map((id) => nameOf[id]).join(', ') || '-'}`);
  }
  const improved = counted.filter((v) => v.startsWith('improve')).length;
  const worse = keys.filter((_, i) => verdict(parser, errorsOf(parser, i + 1, 'baseline'), errorsOf(parser, i + 1, 'tags')).verdict.startsWith('worse')).length;
  console.log(`  bar: ${improved} of ${counted.length} cases with baseline errors improve (need ${Math.ceil((counted.length * 3) / 4)}), ${worse} of 8 worse`);
}
