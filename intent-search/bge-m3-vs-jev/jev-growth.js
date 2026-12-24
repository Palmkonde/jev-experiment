// Jev's latency and token use as the menu grows, on live calls: node bge-m3-vs-jev/jev-growth.js (from intent-search).
// Needs TYPESAFE_API_KEY in intent-search/.env and generated-names.json (node bge-m3-vs-jev/names.js). Writes
// growth-jev.json after every search; run again to continue, finished searches are not asked again.
// `node bge-m3-vs-jev/jev-growth.js combined` measures the combined arm instead, into growth-combined.json: BGE-M3
// (arms.py serve) picks the top 20 names, then Jev is asked about those only, all timed as one search.
// `d1` and `d1-combined` measure d1-2B the same two ways, but not alone on 10,000 names, into growth-d1.json and growth-d1-combined.json.
// They need LOCAL_DECITION_API_URL and LOCAL_DECITION_API_KEY instead, and save nothing about the server.
// `systemone` and `systemone-combined` do the same for OpenThai-SystemOne on this machine, into growth-systemone.json and
// growth-systemone-combined.json. They need `ollama serve` and the model: see review-sentiment/label.js. Two differences: Ollama
// answers one request at a time, so they are sent one after another; and it answers a repeated query faster, from a cache, so each
// of the 20 searches has its own query, the first 20 base queries. Start `ollama serve` afresh for each run of this script.
//
// A search asks the product's relatedness question about every name, split into requests under the 64k-token limit and
// sent in parallel; it takes until the last one answers. No retries: a rate-limit error is part of the result.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { JEV_MODEL, relatednessQuestion } from '../src/lib/constants.ts';
import { D1_MODEL, d1Access } from '../src/lib/d1.ts';
import { OLLAMA_URL, SYSTEMONE_MODEL, SYSTEMONE_NAMES_PER_REQUEST } from '../src/lib/systemone.ts';

const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
const SEARCHES = 20;
// Between searches, so that one search's tokens do not count against the next one's rate limit.
const PAUSE_MS = 10_000;

// asked is the model name saved; sent is the request's model field. errorText is false where the server's words may name it.
const MODELS = {
  // About 130 input tokens a question, so about 58k a request.
  jev: { asked: JEV_MODEL, sent: JEV_MODEL, sizes: [85, 1000, 10_000], questionsPerRequest: 450, errorText: true },
  d1: { asked: D1_MODEL, sizes: [85, 1000], questionsPerRequest: 450, errorText: false },
  systemone: { asked: SYSTEMONE_MODEL, sent: SYSTEMONE_MODEL, sizes: [85, 1000], questionsPerRequest: SYSTEMONE_NAMES_PER_REQUEST, errorText: true, oneAtATime: true, newQueries: true },
};
const MODE = process.argv[2] ?? 'jev';
const COMBINED = MODE.endsWith('combined');
const NAME = MODE === 'combined' ? 'jev' : MODE.replace('-combined', '');
if (!Object.hasOwn(MODELS, NAME)) throw new Error(`Unknown mode "${MODE}"`);
const MODEL = MODELS[NAME];
const SIZES = COMBINED ? [85, 1000, 10_000] : MODEL.sizes;
const FILE = `growth-${MODE}.json`;

const here = (f) => new URL(f, import.meta.url);
const read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));

function access() {
  if (NAME === 'systemone') return { url: `${OLLAMA_URL}/v1/systemone` };
  process.loadEnvFile(here('../.env'));
  if (NAME === 'd1') return d1Access();
  const key = process.env.TYPESAFE_API_KEY?.trim();
  if (!key) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
  return { url: JEV_URL, key };
}
const { url, key: apiKey } = access();
const generated = read('generated-names.json');
const queries = read(MODEL.newQueries ? 'base-queries.json' : 'queries.json').map((q) => q.query);

// The last base query is not timed.
const warmUp = MODEL.newQueries ? queries.at(-1) : queries[0];

// Not askRelatednessAndUnwanted: an error status is a result here, and a large request may take longer than its 10 s.
async function ask(query, names) {
  const body = JSON.stringify({ state: { query }, ...(MODEL.sent && { model: MODEL.sent }), questions: Object.fromEntries(names.map((n, i) => [`m${i}`, relatednessQuestion(n)])) });
  const asked = { questions: names.length, answered: 0 };
  let res, text;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { ...(apiKey && { Authorization: `Bearer ${apiKey}` }), 'Content-Type': 'application/json', Accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(120_000),
    });
    text = await res.text();
  } catch (err) {
    return { ...asked, error: err.cause?.code ?? err.name };
  }
  // A refused request is this script's or the key's fault, not a measurement: stop.
  if ([400, 401, 403, 404, 422].includes(res.status)) throw new Error(`${NAME} ${res.status}${MODEL.errorText ? `: ${text.slice(0, 500)}` : ''}`);
  if (!res.ok) return { ...asked, status: res.status, ...(MODEL.errorText && { body: text.slice(0, 300) }) };
  const response = JSON.parse(text);
  return {
    ...asked,
    status: res.status,
    answered: names.filter((_, i) => typeof response.answers?.[`m${i}`]?.noul === 'number').length,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    model: response.model.split('/').at(-1),
  };
}

// BGE-M3 on one menu size, in a process of its own that stays up for the searches.
function startRetriever(size) {
  const child = spawn('uv', ['run', 'python', 'arms.py', 'serve', String(size)], { cwd: fileURLToPath(here('.')), stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const reply = async () => {
    for (;;) {
      const { value, done } = await lines.next();
      if (done) throw new Error('arms.py serve ended: see its errors above');
      if (value.startsWith('TOP ')) return JSON.parse(value.slice(4));
    }
  };
  return {
    ready: reply,
    top: (query) => {
      child.stdin.write(`${JSON.stringify(query)}\n`);
      return reply();
    },
    stop: () => child.stdin.end(),
  };
}

async function search(query, menu, retriever) {
  const start = performance.now();
  const names = retriever ? await retriever.top(query) : menu;
  const parts = [];
  for (let i = 0; i < names.length; i += MODEL.questionsPerRequest) parts.push(names.slice(i, i + MODEL.questionsPerRequest));
  const requests = [];
  if (MODEL.oneAtATime) for (const part of parts) requests.push(await ask(query, part));
  else requests.push(...(await Promise.all(parts.map((part) => ask(query, part)))));
  return { ms: performance.now() - start, requests };
}

const saved = existsSync(here(FILE))
  ? read(FILE)
  : { modelAsked: MODEL.asked, questionsPerRequest: MODEL.questionsPerRequest, pauseMs: PAUSE_MS, sizes: [] };
if (saved.questionsPerRequest !== MODEL.questionsPerRequest) throw new Error(`${FILE} was split differently: delete it to start over`);
for (const names of SIZES) if (!saved.sizes.some((s) => s.names === names)) saved.sizes.push({ names, searches: [] });

for (const size of saved.sizes) {
  const names = generated.slice(0, size.names);
  if (names.length !== size.names) throw new Error('generated-names.json is short: run names.js');
  if (size.searches.length >= SEARCHES) continue;
  const retriever = COMBINED ? startRetriever(size.names) : null;
  // The first search of each kind is untimed: it opens the connection, as the local arms warm up. The combined arm
  // warms both its halves with a whole search.
  if (retriever) {
    saved.retriever = await retriever.ready();
    await search(warmUp, names, retriever);
  } else await ask(warmUp, names.slice(0, 1));
  while (size.searches.length < SEARCHES) {
    await sleep(PAUSE_MS);
    const done = await search(queries[size.searches.length % queries.length], names, retriever);
    size.searches.push(done);
    saved.runDate = new Date().toISOString();
    writeFileSync(here(FILE), JSON.stringify(saved, null, 1) + '\n');
    const failed = done.requests.filter((r) => r.answered !== r.questions).map((r) => r.status ?? r.error);
    console.log(size.names, size.searches.length, `${Math.round(done.ms)} ms`, failed.length ? `failed: ${failed}` : '');
  }
  retriever?.stop();
}
