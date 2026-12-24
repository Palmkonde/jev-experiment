// d1-2B's relatedness for every base query and query variant, on live calls: node bge-m3-vs-jev/d1-base.js (from intent-search).
// Needs LOCAL_DECITION_API_URL and LOCAL_DECITION_API_KEY in intent-search/.env, and scores.json. The same calls as jev-base.js, one
// question per name in one request, but 3 rounds. Writes d1-base.json after every call; run again to continue, finished calls are not
// asked again. A failed or incomplete answer stops the run and is not saved.
//
// It also asks about BGE-M3's top 20 of each query alone, in BGE-M3's order, 3 rounds too. The BGE-M3 then d1-2B arm is scored from
// those: unlike Jev's, d1-2B's scores change with the other names in the request, so the scores with all names cannot stand in.
// Last, one call per base query with those 20 names in reverse order: does the order alone change them?
import { existsSync, readFileSync } from 'node:fs';
import { D1_MODEL, askD1Relatedness } from '../src/lib/d1.ts';
import { writeWhole } from '../src/review-report/files.ts';

const RUNS = 3;
const TOP = 20;

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));

process.loadEnvFile(here('../.env'));
const names = read('names.json');
const baseQueries = read('base-queries.json').map((q) => q.query);
const queries = [
  ...baseQueries,
  ...read('query-variants.json').flatMap(({ query, ...variants }) => Object.values(variants)),
];
const similarity = read('scores.json').scores['bge-m3'];

const saved = existsSync(here('d1-base.json')) ? read('d1-base.json') : { model: D1_MODEL, runs: {}, top20Runs: {} };
const save = () => writeWhole([[here('d1-base.json'), JSON.stringify(saved, null, 1) + '\n']]);
const ask = async (query, asked) => {
  const date = new Date().toISOString();
  const start = performance.now();
  const relatedness = await askD1Relatedness(query, asked);
  return { date, ms: Math.round(performance.now() - start), relatedness };
};

const top20 = (query) => [...names].sort((a, b) => similarity[query][b] - similarity[query][a]).slice(0, TOP);
for (const [runs, asked] of [[saved.runs, () => names], [saved.top20Runs, top20]]) {
  for (let round = 0; round < RUNS; round++) {
    for (const query of queries) {
      const calls = (runs[query] ??= []);
      if (calls.length > round) continue;
      calls.push(await ask(query, asked(query)));
      save();
      console.log(`run ${round + 1}`, query, `${calls.at(-1).ms} ms`);
    }
  }
}
saved.top20Reversed ??= {};
for (const query of baseQueries) {
  if (saved.top20Reversed[query]) continue;
  saved.top20Reversed[query] = await ask(query, top20(query).reverse());
  save();
}
const shifts = queries.flatMap((q) => Object.entries(saved.top20Runs[q][0].relatedness).map(([name, p]) => Math.abs(p - saved.runs[q][0].relatedness[name])));
console.log({ calls: [saved.runs, saved.top20Runs].flatMap(Object.values).flat().length, top20Scores: shifts.length, different: shifts.filter(Boolean).length, largestShift: Math.max(...shifts) });
