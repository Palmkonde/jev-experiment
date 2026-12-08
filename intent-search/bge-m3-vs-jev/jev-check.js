// The Jev half of the feasibility check, on live calls: node bge-m3-vs-jev/jev-check.js (from intent-search).
// Needs TYPESAFE_API_KEY in intent-search/.env, queries.json and bge-m3-check.json. Writes jev-check.json.
//
// 1. Near the limit: what Jev does with relatedness requests around 64k input tokens.
// 2. Neighbours: does a name's relatedness change with the other names in its request, beyond run-to-run variation?
//    For each query, 10 requests with all names and 5 each with BGE-M3's top 20 and with 20 names spread over the list, interleaved.
//    Rule, fixed before the first run: an exact permutation test on the mean shift of the 20 names' relatedness.
//    The combined arm may use saved scores only if no query and no subset gives p < 0.05.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { JEV_MODEL, relatednessQuestion } from '../src/lib/constants.ts';
import { askRelatednessAndUnwanted } from '../src/lib/jev.ts';

const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
const TOKEN_LIMIT = 64_000;
const ROUNDS = 5;
const ALPHA = 0.05;

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

function choose(from, k) {
  if (k === 0) return [[]];
  return from.flatMap((x, i) => choose(from.slice(i + 1), k - 1).map((rest) => [x, ...rest]));
}

// full and subset are runs: [{ name: relatedness }]. shift is the mean over `names` of |mean in subset − mean in full|;
// p is the share of ways to deal the runs into the two sizes whose shift is at least as large.
function compare(names, full, subset) {
  const runs = [...subset, ...full];
  const shifts = (picked) =>
    names.map((name) => {
      const inPicked = [];
      const rest = [];
      runs.forEach((run, i) => (picked.has(i) ? inPicked : rest).push(run[name]));
      return Math.abs(mean(inPicked) - mean(rest));
    });
  const observed = shifts(new Set(subset.keys()));
  const deals = choose([...runs.keys()], subset.length);
  const p = deals.filter((d) => mean(shifts(new Set(d))) >= mean(observed) - 1e-12).length / deals.length;
  return { shift: mean(observed), largestShift: Math.max(...observed), p };
}

// How many pairs of `names` the two sets of runs put in a different order (a tie in one only counts).
function reorderedPairs(names, a, b) {
  const average = (runs) => names.map((name) => mean(runs.map((r) => r[name])));
  const [x, y] = [average(a), average(b)];
  return names.flatMap((_, i) => names.slice(i + 1).map((__, j) => Math.sign(x[i] - x[i + 1 + j]) !== Math.sign(y[i] - y[i + 1 + j]))).filter(Boolean).length;
}

// self-check
{
  const run = (v) => ({ a: v });
  assert.equal(compare(['a'], [run(0.5), run(0.5)], [run(0.5)]).p, 1);
  assert.deepEqual(compare(['a'], [run(0.1), run(0.1), run(0.1)], [run(0.9), run(0.9)]), { shift: 0.8, largestShift: 0.8, p: 0.1 });
  assert.equal(reorderedPairs(['a', 'b'], [{ a: 1, b: 0 }], [{ a: 0, b: 1 }]), 1);
}

process.loadEnvFile(here('../.env'));
const apiKey = process.env.TYPESAFE_API_KEY?.trim();
if (!apiKey) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
const names = read('names.json');
const queries = read('queries.json').map((q) => q.query);
const { top20 } = read('bge-m3-check.json');

// Not askRelatednessAndUnwanted (and so JEV_URL is repeated here: the search code stays unchanged): an error is the result here, and a request this large may take longer than its 10 s.
async function nearLimit(query, count) {
  const asked = Array.from({ length: count }, (_, i) => (i < names.length ? names[i] : `${names[i % names.length]} ชุดที่ ${Math.floor(i / names.length) + 1}`));
  const body = JSON.stringify({ state: { query }, model: JEV_MODEL, questions: Object.fromEntries(asked.map((n, i) => [`m${i}`, relatednessQuestion(n)])) });
  const start = performance.now();
  const res = await fetch(JEV_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body,
    signal: AbortSignal.timeout(120_000),
  });
  const text = await res.text();
  const ms = performance.now() - start;
  let response;
  try {
    response = JSON.parse(text);
  } catch {}
  const answered = asked.filter((_, i) => typeof response?.answers?.[`m${i}`]?.noul === 'number').length;
  return {
    questions: count,
    requestBytes: Buffer.byteLength(body),
    status: res.status,
    ms: Math.round(ms),
    model: response?.model,
    inputTokens: response?.usage?.input_tokens,
    answered,
    ...(!res.ok && { error: text.slice(0, 500) }),
  };
}

const first = await nearLimit(queries[0], names.length);
assert.equal(first.status, 200, first.error);
const perQuestion = first.inputTokens / names.length;
const nearLimitRequests = [first];
for (const share of [0.9, 0.98, 1.05, 1.25]) {
  nearLimitRequests.push(await nearLimit(queries[0], Math.round((share * TOKEN_LIMIT) / perQuestion)));
  console.log(nearLimitRequests.at(-1));
}

const models = new Set();
let inputTokens = 0;
async function ask(query, asked) {
  const { relatedness, raw } = await askRelatednessAndUnwanted(query, '', asked, apiKey);
  models.add(raw.response.model);
  inputTokens += raw.response.usage.input_tokens;
  return relatedness;
}

// 20 names 38 places apart round the list, the same on each run. Some are also in a query's top 20.
const spread20 = Array.from({ length: 20 }, (_, i) => names[(i * 38 + 7) % names.length]);
assert.equal(new Set(spread20).size, 20);

const neighbours = [];
for (const query of queries) {
  const subsets = { top20: top20[query], spread20 };
  const runs = { full: [], top20: [], spread20: [] };
  for (let i = 0; i < ROUNDS; i++) {
    runs.full.push(await ask(query, names));
    runs.top20.push(await ask(query, subsets.top20));
    runs.full.push(await ask(query, names));
    runs.spread20.push(await ask(query, subsets.spread20));
  }
  const tests = Object.fromEntries(
    Object.entries(subsets).map(([kind, asked]) => {
      const half = (n) => runs.full.filter((_, i) => i % 2 === n);
      return [
        kind,
        {
          ...compare(asked, runs.full, runs[kind]),
          reorderedPairs: reorderedPairs(asked, runs.full, runs[kind]),
          // The same two measures between two halves of the all-names runs: what run-to-run variation alone gives.
          control: { shift: compare(asked, half(0), half(1)).shift, reorderedPairs: reorderedPairs(asked, half(0), half(1)) },
          pairs: (asked.length * (asked.length - 1)) / 2,
        },
      ];
    }),
  );
  console.log(query, tests);
  neighbours.push({ query, subsets, tests, runs });
}

const savedScoresUsable = neighbours.every((n) => Object.values(n.tests).every((t) => t.p >= ALPHA));
writeFileSync(
  here('jev-check.json'),
  JSON.stringify(
    {
      runDate: new Date().toISOString(),
      modelAsked: JEV_MODEL,
      nearLimit: { tokensPerQuestion: perQuestion, requests: nearLimitRequests },
      neighbours: { savedScoresUsable, alpha: ALPHA, models: [...models], inputTokens, queries: neighbours },
    },
    null,
    1,
  ) + '\n',
);
console.log({ perQuestion, savedScoresUsable, models: [...models], inputTokens });
