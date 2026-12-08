// Jev's relatedness for every base query and query variant, on live calls: node bge-m3-vs-jev/jev-base.js (from intent-search).
// Needs TYPESAFE_API_KEY in intent-search/.env, base-queries.json and query-variants.json. Writes jev-base.json after every call; run again
// to continue, finished calls are not asked again. A failed or incomplete answer stops the run and is not saved.
//
// Each call is the product's own: the whole query as typed, one relatedness question per name, no unwanted question.
// 5 rounds over all queries, so that a change during the run does not fall on a few queries only.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { JEV_MODEL } from '../src/lib/constants.ts';
import { askRelatednessAndUnwanted } from '../src/lib/jev.ts';

const RUNS = 5;

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));

process.loadEnvFile(here('../.env'));
const apiKey = process.env.TYPESAFE_API_KEY?.trim();
if (!apiKey) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
const names = read('names.json');
const queries = [
  ...read('base-queries.json').map((q) => q.query),
  ...read('query-variants.json').flatMap(({ query, ...variants }) => Object.values(variants)),
];

const saved = existsSync(here('jev-base.json')) ? read('jev-base.json') : { modelAsked: JEV_MODEL, runs: {} };
const models = new Set(Object.values(saved.runs).flat().map((c) => c.model));

for (let round = 0; round < RUNS; round++) {
  for (const query of queries) {
    const calls = (saved.runs[query] ??= []);
    if (calls.length > round) continue;
    const { relatedness, raw } = await askRelatednessAndUnwanted(query, '', names, apiKey);
    const { model, usage } = raw.response;
    if (!model || !Number.isFinite(usage?.input_tokens)) throw new Error(`Jev's response for "${query}" has no model or token use`);
    models.add(model);
    calls.push({ date: new Date().toISOString(), model, inputTokens: usage.input_tokens, outputTokens: usage.output_tokens, relatedness });
    // Written aside and renamed: an interrupt during the write must not lose the finished calls.
    writeFileSync(here('jev-base.json.tmp'), JSON.stringify(saved, null, 1) + '\n');
    renameSync(here('jev-base.json.tmp'), here('jev-base.json'));
    console.log(`run ${round + 1}`, query, model, models.size > 1 ? `VERSION CHANGED: ${[...models].join(', ')}` : '');
  }
}
console.log({ calls: Object.values(saved.runs).flat().length, models: [...models] });
if (models.size > 1) console.warn('The Jev version changed during the runs: these scores mix models.');
