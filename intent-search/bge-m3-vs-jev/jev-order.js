// Does the order of the names change Jev's relatedness? On live calls: node bge-m3-vs-jev/jev-order.js (from intent-search).
// Needs TYPESAFE_API_KEY in intent-search/.env. Writes jev-order.json after every query; run again to continue, finished queries are
// not asked again. For each base query, BGE-M3's top 20 in its order, in reverse, and in its order again: the repeat shows how far
// scores move by themselves. Negation is left out, as in the overall numbers of the comparison. The same check on the added models is top20Reversed in added-base.js.
import { existsSync, readFileSync } from 'node:fs';
import { JEV_MODEL } from '../src/lib/constants.ts';
import { askRelatednessAndUnwanted } from '../src/lib/jev.ts';
import { writeWhole } from '../src/review-report/files.ts';

const TOP = 20;

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));

process.loadEnvFile(here('../.env'));
const names = read('names.json');
const similarity = read('scores.json').scores['bge-m3'];
const saved = existsSync(here('jev-order.json')) ? read('jev-order.json') : { runDate: new Date().toISOString().slice(0, 10), modelAsked: JEV_MODEL, queries: {} };

const ask = async (query, asked) => {
  const { relatedness, raw } = await askRelatednessAndUnwanted(query, '', asked, process.env.TYPESAFE_API_KEY);
  return { model: raw.response.model, usage: raw.response.usage, relatedness };
};

for (const { query, type } of read('base-queries.json')) {
  if (type === 'negation' || saved.queries[query]) continue;
  const top = [...names].sort((a, b) => similarity[query][b] - similarity[query][a]).slice(0, TOP);
  saved.queries[query] = { original: await ask(query, top), reversed: await ask(query, [...top].reverse()), again: await ask(query, top) };
  writeWhole([[here('jev-order.json'), JSON.stringify(saved, null, 1) + '\n']]);
}

for (const other of ['reversed', 'again']) {
  const shifts = Object.values(saved.queries).flatMap((calls) =>
    Object.entries(calls.original.relatedness).map(([name, p]) => [p, calls[other].relatedness[name]]),
  );
  const moved = shifts.map(([a, b]) => Math.abs(a - b));
  console.log(other, {
    scores: moved.length,
    mean: moved.reduce((sum, x) => sum + x, 0) / moved.length,
    largest: Math.max(...moved),
    crossedHalf: shifts.filter(([a, b]) => a >= 0.5 !== b >= 0.5).length,
  });
}
