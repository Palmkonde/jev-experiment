// Ticket 09: the 8 planted cases on the search with tags, back to back with fresh baseline runs on the code before tags.
// Run: node tags-run.js <root of a checkout before tags, e.g. a git worktree of 1dcd316>
// Per case: Regex once on each variant, then Jev 5 times on the baseline and 5 times with tags, one tokenizer for both.
// Writes baseline-rerun.json and tags.json in baseline.json's shape; score each with node score.js <file>.
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { rebuildDb } from '../../../../intent-search/src/db.js';
import { search } from '../../../../intent-search/src/search.js';
import { startTokenizerServer } from '../../../../intent-search/src/tokenizerServer.js';

const JEV_RUNS = 5;
const here = (f) => new URL(f, import.meta.url);
const oldRoot = process.argv[2];
if (!oldRoot) throw new Error('usage: node tags-run.js <checkout before tags>');
const oldSrc = (f) => pathToFileURL(`${oldRoot}/intent-search/src/${f}`).href;
const old = { rebuildDb: (await import(oldSrc('db.js'))).rebuildDb, search: (await import(oldSrc('search.js'))).search };
process.loadEnvFile(here('../../../../intent-search/.env'));
const apiKey = process.env.TYPESAFE_API_KEY;
if (!apiKey) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
const keys = JSON.parse(readFileSync(here('answer-keys.json'), 'utf8'));

const variants = {
  baseline: { db: old.rebuildDb(':memory:'), search: old.search, file: 'baseline-rerun.json', results: [] },
  tags: { db: rebuildDb(':memory:'), search, file: 'tags.json', results: [] },
};
const { url: tokenizerUrl, stop } = await startTokenizerServer(process.env.TOKENIZER_PORT);

const item = ({ id, confidence, factors, relatedness, unwantedProbability }) => ({ id, confidence, factors, relatedness, unwantedProbability });
// Every top-level field of a Jev response but its answers: where a version or usage would be.
const meta = (call) => call && Object.fromEntries(Object.entries(call.response ?? {}).filter(([k]) => k !== 'answers'));

async function run(v, query, parser) {
  const t0 = performance.now();
  try {
    const r = await v.search(v.db, query, parser, { apiKey, tokenizerUrl });
    const calls = parser === 'jev' ? { wanted: meta(r.raw.wanted), relatednessAndUnwanted: meta(r.relatednessAndUnwantedRaw) } : undefined;
    return { ms: performance.now() - t0, split: r.split, answers: r.answers, jevResponseMeta: calls, shown: r.menuItems.map(item), hidden: r.hiddenMenuItems.map(item) };
  } catch (err) {
    return { ms: performance.now() - t0, error: err.message };
  }
}

try {
  for (const { query } of keys) {
    for (const v of Object.values(variants)) v.results.push({ query, regex: [await run(v, query, 'regex')], jev: [] });
    for (const v of Object.values(variants)) for (let i = 0; i < JEV_RUNS; i++) v.results.at(-1).jev.push(await run(v, query, 'jev'));
    console.error(`done ${query}`);
  }
} finally {
  await stop();
}
const runDate = new Date().toISOString();
for (const v of Object.values(variants)) writeFileSync(here(v.file), JSON.stringify({ runDate, jevRuns: JEV_RUNS, results: v.results }, null, 2) + '\n');
