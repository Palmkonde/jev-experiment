// Baseline for ticket 04: today's search (no tags) on the 8 planted cases. Run: node baseline.js (from this folder or anywhere).
// Reads answer-keys.json (node answer-keys.js), TYPESAFE_API_KEY from intent-search/.env; writes baseline.json. Score it with node score.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { rebuildDb } from '../../../../intent-search/src/db.js';
import { search } from '../../../../intent-search/src/search.js';
import { startTokenizerServer } from '../../../../intent-search/src/tokenizerServer.js';

const JEV_RUNS = 5;
const here = (f) => new URL(f, import.meta.url);
process.loadEnvFile(here('../../../../intent-search/.env'));
const apiKey = process.env.TYPESAFE_API_KEY;
if (!apiKey) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
const keys = JSON.parse(readFileSync(here('answer-keys.json'), 'utf8'));

const db = rebuildDb(':memory:');
const { url: tokenizerUrl, stop } = await startTokenizerServer(process.env.TOKENIZER_PORT);

const item = ({ id, confidence, relatedness, unwantedProbability }) => ({ id, confidence, relatedness, unwantedProbability });
// Every top-level field of a Jev response but its answers: where a version or usage would be.
const meta = (call) => call && Object.fromEntries(Object.entries(call.response ?? {}).filter(([k]) => k !== 'answers'));

async function run(query, parser) {
  const t0 = performance.now();
  try {
    const r = await search(db, query, parser, { apiKey, tokenizerUrl });
    const calls = parser === 'jev' ? { wanted: meta(r.raw.wanted), relatednessAndUnwanted: meta(r.relatednessAndUnwantedRaw) } : undefined;
    return { ms: performance.now() - t0, split: r.split, answers: r.answers, jevResponseMeta: calls, shown: r.menuItems.map(item), hidden: r.hiddenMenuItems.map(item) };
  } catch (err) {
    return { ms: performance.now() - t0, error: err.message };
  }
}

const results = [];
try {
  for (const { query } of keys) {
    const regex = [await run(query, 'regex')];
    const jev = [];
    for (let i = 0; i < JEV_RUNS; i++) jev.push(await run(query, 'jev'));
    results.push({ query, regex, jev });
    console.error(`done ${query}`);
  }
} finally {
  await stop();
}
writeFileSync(here('baseline.json'), JSON.stringify({ runDate: new Date().toISOString(), jevRuns: JEV_RUNS, results }, null, 2) + '\n');
