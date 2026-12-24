// The relatedness of a typed-decision model added after Jev (#49), on live calls. Run from intent-search:
//   node bge-m3-vs-jev/added-base.js d1          d1-2B on every base query and query variant, into d1-base.json.
//     Needs LOCAL_DECITION_API_URL and LOCAL_DECITION_API_KEY in intent-search/.env.
//   node bge-m3-vs-jev/added-base.js systemone   OpenThai-SystemOne on the base queries, into systemone-base.json; `systemone variants`
//     adds the query variants, 1 round only: its 3 rounds on the base queries gave the same answers. Needs `ollama serve` and the model: see review-sentiment/label.js.
// The same questions as jev-base.js, but 3 rounds. Writes after every call; run again to continue, finished calls are not asked again.
// A failed or incomplete answer stops the run and is not saved.
//
// It also asks about BGE-M3's top 20 of each query alone, in BGE-M3's order, 3 rounds too. The arm after BGE-M3 is scored from
// those: unlike Jev's, these models' scores change with the other names in the request, so the scores with all names cannot stand in.
// Last, one call per base query with those 20 names in reverse order: does the order alone change them?
import { existsSync, readFileSync } from 'node:fs';
import { D1_MODEL, askD1Relatedness } from '../src/lib/d1.ts';
import { SYSTEMONE_MODEL, askSystemOneRelatedness } from '../src/lib/systemone.ts';
import { writeWhole } from '../src/review-report/files.ts';

const RUNS = 3;
const TOP = 20;

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));

const MODELS = {
  d1: { model: D1_MODEL, askRelatedness: askD1Relatedness, variantRuns: RUNS },
  systemone: { model: SYSTEMONE_MODEL, askRelatedness: askSystemOneRelatedness, variantRuns: process.argv[3] === 'variants' ? 1 : 0 },
};
const name = process.argv[2];
if (!Object.hasOwn(MODELS, name ?? '')) throw new Error(`Name a model: ${Object.keys(MODELS).join(' or ')}`);
const { model, askRelatedness, variantRuns } = MODELS[name];
const FILE = `${name}-base.json`;

if (name === 'd1') process.loadEnvFile(here('../.env'));
const names = read('names.json');
const baseQueries = read('base-queries.json').map((q) => q.query);
const queries = [
  ...baseQueries,
  ...(variantRuns ? read('query-variants.json').flatMap(({ query, ...typed }) => Object.values(typed)) : []),
];
const similarity = read('scores.json').scores['bge-m3'];

const saved = existsSync(here(FILE)) ? read(FILE) : { model, runs: {}, top20Runs: {} };
const save = () => writeWhole([[here(FILE), JSON.stringify(saved, null, 1) + '\n']]);
const ask = async (query, asked) => {
  const date = new Date().toISOString();
  const start = performance.now();
  const relatedness = await askRelatedness(query, asked);
  return { date, ms: Math.round(performance.now() - start), relatedness };
};

const top20 = (query) => [...names].sort((a, b) => similarity[query][b] - similarity[query][a]).slice(0, TOP);
for (const [runs, asked] of [[saved.runs, () => names], [saved.top20Runs, top20]]) {
  for (let round = 0; round < RUNS; round++) {
    for (const query of queries) {
      const calls = (runs[query] ??= []);
      if (calls.length > round || (round >= variantRuns && !baseQueries.includes(query))) continue;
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
