import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMBINED_PROMPT, LABEL_QUESTIONS } from '../lib/constants.ts';
import { chooseLabeller, labelJob, savedFiles, TYPHOON_PROMPTS, type Labeller } from './labeller.ts';
import type { Labels } from './scoring.ts';

// The job starts llama-server itself and hashes its model file: neither happens here.
const processes = vi.hoisted(() => ({ spawn: vi.fn(), execFileSync: vi.fn() }));
vi.mock('node:child_process', () => processes);

const reviews = [
  { id: 'a', text: 'อร่อยมาก' },
  { id: 'b', text: 'ส่งช้า' },
];
const aspects = ['taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy'];
const unmentioned = Object.fromEntries(aspects.map((f) => [f, 'not_mentioned']));
const key = [
  { review_id: 'a', overall: 'positive', ...unmentioned, taste: 'positive' },
  { review_id: 'b', overall: 'negative', ...unmentioned, delivery_speed: 'negative' },
] as Labels[];
// What the canned Jev says about each text: the field's choice and its probability. Every other aspect is not mentioned.
const said = {
  อร่อยมาก: { overall: ['positive', 0.9], taste: ['positive', 0.55] },
  ส่งช้า: { overall: ['negative', 0.8], delivery_speed: ['negative', 0.6] },
};

let sent: any[] = [];
// Answers every question; `broken` may replace the reply to the request with that number (from 1).
function cannedJev(broken: (n: number) => Response | undefined = () => undefined) {
  sent = [];
  vi.stubGlobal('fetch', async (_url, init) => {
    const request = JSON.parse(init.body);
    sent.push(request);
    const answers = Object.fromEntries(
      Object.keys(request.questions).map((field) => {
        const [choice, p] = said[request.state.review][field] ?? ['not_mentioned', 0.99];
        return [field, { type: 'choice', choice, probabilities: { [choice]: p } }];
      }),
    );
    // Each text takes as long as its length in ms (fake time), so a run's times are known.
    vi.advanceTimersByTime(request.state.review.length);
    return broken(sent.length) ?? new Response(JSON.stringify({ model: 'jev-1.14.0', answers, usage: { input_tokens: 1000, output_tokens: 0 } }));
  });
}
beforeEach(() => vi.useFakeTimers({ toFake: ['performance'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('labelling job', () => {
  it('sends one request per review per run, 3 runs, with the text only and seven choice questions', async () => {
    cannedJev();
    await labelJob(reviews, key, chooseLabeller('jev', 'dummy'));
    expect(sent).toHaveLength(6);
    expect(sent[0].model).toBe('jev-1.14.0');
    expect(sent[0].state).toEqual({ review: 'อร่อยมาก' });
    expect(Object.keys(sent[0].questions)).toEqual(['overall', ...aspects]);
    const polarities = ['positive', 'neutral', 'negative', 'mixed'];
    expect(Object.keys(sent[0].questions.overall.criteria)).toEqual(polarities);
    for (const f of aspects) expect(Object.keys(sent[0].questions[f].criteria), f).toEqual([...polarities, 'not_mentioned']);
    expect(new Set(Object.values(sent[0].questions).map((q: any) => q.type))).toEqual(new Set(['choice']));
  });

  it('saves run 1 as key-shaped rows with each top probability, and marks the fields under the cut of 0.6', async () => {
    cannedJev();
    const { labelsFile } = await labelJob(reviews, key, chooseLabeller('jev', 'dummy'));
    expect(labelsFile.model).toBe('jev-1.14.0');
    expect(labelsFile.textsHash).toMatch(/^[0-9a-f]{64}$/);
    expect(labelsFile.labels).toEqual(key);
    expect(labelsFile.probabilities[0]).toMatchObject({ review_id: 'a', overall: 0.9, taste: 0.55, price: 0.99 });
    // 0.6 is not under 0.6.
    expect(labelsFile.underCut).toEqual([{ review_id: 'a', field: 'taste', label: 'positive', probability: 0.55 }]);
  });

  it('keeps runs 2 and 3, and the macro-F1 of all three, apart for the report', async () => {
    // Request 3 is review a in run 2: it gets the overall polarity wrong there.
    cannedJev((n) => {
      if (n !== 3) return;
      const answers = Object.fromEntries(['overall', ...aspects].map((f) => [f, { choice: 'neutral', probabilities: { neutral: 0.7 } }]));
      return new Response(JSON.stringify({ model: 'jev-1.14.0', answers, usage: { input_tokens: 1000 } }));
    });
    const { labelsFile, runsFile } = await labelJob(reviews, key, chooseLabeller('jev', 'dummy'));
    expect(runsFile.runs.map((r) => r.run)).toEqual([1, 2, 3]);
    expect(runsFile.runs[0]).not.toHaveProperty('labels');
    expect(runsFile.runs[1].labels![0].overall).toBe('neutral');
    expect(labelsFile.labels[0].overall).toBe('positive');
    // Run 2 says neutral, which the key does not have: a third class, with F1 0.
    expect(runsFile.runs.map((r) => r.macroF1!.overall)).toEqual([1, 1 / 3, 1]);
    expect(runsFile.textsHash).toBe(labelsFile.textsHash);
  });

  it('runs the labeller it is given and saves its name and model, and only jev can be chosen by name', async () => {
    const calls: string[] = [];
    const fake: Labeller = {
      name: 'fake',
      model: 'fake-0.1',
      ask: async (text) => {
        calls.push(text);
        const fields = ['overall', ...aspects].map((field) => ({ field, label: 'positive', probability: 0.9 }));
        return { fields, costUsd: 0.5 } as Awaited<ReturnType<Labeller['ask']>>;
      },
    };
    const { labelsFile, runsFile } = await labelJob(reviews, key, fake);
    expect(calls).toHaveLength(6);
    expect(labelsFile).toMatchObject({ labeller: 'fake', model: 'fake-0.1' });
    expect(runsFile).toMatchObject({ labeller: 'fake', model: 'fake-0.1' });
    expect(runsFile.runs[0]!.costPerReview).toBe(0.5);
    expect(chooseLabeller('jev', 'dummy')).toMatchObject({ name: 'jev', model: 'jev-1.14.0' });
    expect(() => chooseLabeller('claude', 'dummy')).toThrow('Unknown labeller "claude"');
  });

  it('records, for each run, the median time per review and the cost per review', async () => {
    cannedJev();
    const { runsFile } = await labelJob(reviews, key, chooseLabeller('jev', 'dummy'));
    // 'อร่อยมาก' is 8 characters and 'ส่งช้า' 6: the median of 8 and 6 ms. 1,000 input tokens at $0.042 per million.
    for (const run of runsFile.runs) {
      expect(run.medianMsPerReview).toBe(7);
      expect(run.costPerReview).toBeCloseTo(4.2e-5, 10);
    }
  });

  it('stops when Jev does not report its input tokens, since the cost would be unknown', async () => {
    const answers = Object.fromEntries(['overall', ...aspects].map((f) => [f, { choice: 'positive', probabilities: { positive: 1 } }]));
    vi.stubGlobal('fetch', async () => reply({ model: 'jev-1.14.0', answers }));
    await expect(labelJob(reviews, key, chooseLabeller('jev', 'dummy'))).rejects.toThrow(/no input token count/);
  });

  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  it.each([
    ['an HTTP error', reply({ error: 'overloaded' }, 529), 'overloaded'],
    ['an answer without a field', reply({ model: 'jev-1.14.0', answers: {} }), 'no overall label'],
    ['another model version', reply({ model: 'jev-1.15.0', answers: {} }), 'jev-1.15.0'],
  ])('stops at %s, naming the run and review, and returns nothing to save', async (_, bad, message) => {
    // The last request: every earlier answer was good.
    cannedJev((n) => (n === 6 ? bad.clone() : undefined));
    await expect(labelJob(reviews, key, chooseLabeller('jev', 'dummy'))).rejects.toThrow(new RegExp(`Run 3, review b: .*${message}`));
  });
});

describe('SystemOne, through Ollama', () => {
  const MODEL = 'openthai-systemone:0.8b-q8_0';
  let requests: { url: string; body: any; raw: string }[] = [];
  // A canned Ollama: every question is answered with its first option. `broken` may replace a reply by its URL.
  function cannedOllama(broken: (url: string) => Response | undefined = () => undefined) {
    requests = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const raw = (init?.body as string) ?? '';
      const body = raw ? JSON.parse(raw) : undefined;
      requests.push({ url, body, raw });
      const bad = broken(url);
      if (bad) return bad;
      const reply = (b: unknown) => new Response(JSON.stringify(b));
      if (url.endsWith('/v1/systemone')) {
        const answers = Object.fromEntries(
          Object.entries<any>(body.questions).map(([field, q]) => {
            const choice = Object.keys(q.criteria)[0]!;
            return [field, { type: 'choice', choice, probabilities: { [choice]: 0.9 } }];
          }),
        );
        return reply({ model: MODEL, answers, usage: { input_tokens: 18000 } });
      }
      if (url.endsWith('/api/version')) return reply({ version: '0.35.1' });
      if (url.endsWith('/api/ps')) return reply({ models: [{ name: MODEL, size: 1022749571 }] });
      if (url.endsWith('/api/tags')) return reply({ models: [{ name: MODEL, digest: '7e99', details: { quantization_level: 'Q8_0', parent_model: 'hf.co/x:Q8_0' } }] });
      // Loading takes 1.3 s (fake time), unloading none.
      if (body.keep_alive !== 0) vi.advanceTimersByTime(1300);
      return reply({ done: true });
    });
  }
  const asked = () => requests.filter((r) => r.url === 'http://127.0.0.1:11434/v1/systemone');

  it("gets exactly Jev's questions, byte for byte, with the text only", async () => {
    cannedJev();
    await labelJob(reviews, key, chooseLabeller('jev', 'dummy'));
    const jev = sent[0];
    cannedOllama();
    await labelJob(reviews, null, chooseLabeller('systemone', undefined));
    expect(asked()).toHaveLength(6);
    expect(asked()[0]!.raw).toBe(JSON.stringify({ ...jev, model: MODEL }));
  });

  it('unloads, then times one load, and saves it with memory use, quantization and versions', async () => {
    cannedOllama();
    const { labelsFile, runsFile } = await labelJob(reviews, null, chooseLabeller('systemone', undefined));
    expect(requests.filter((r) => r.url.endsWith('/api/generate')).map((r) => r.body)).toEqual([
      { model: MODEL, keep_alive: 0 },
      { model: MODEL },
    ]);
    const loaded = { loadMs: 1300, memoryBytes: 1022749571, quantization: 'Q8_0', digest: '7e99', from: 'hf.co/x:Q8_0', runtime: 'ollama 0.35.1' };
    expect(labelsFile).toMatchObject({ labeller: 'systemone', model: MODEL, costPerReview: 0, ...loaded });
    expect(runsFile).toMatchObject({ labeller: 'systemone', model: MODEL, ...loaded });
    expect(runsFile.runs).toHaveLength(3);
    for (const run of runsFile.runs) expect(run).not.toHaveProperty('macroF1');
  });

  it.each(['/api/generate', '/api/ps', '/v1/systemone'])('stops when %s fails, and returns nothing to save', async (path) => {
    cannedOllama((url) => (url.endsWith(path) ? new Response(JSON.stringify({ error: 'broke' }), { status: 500 }) : undefined));
    await expect(labelJob(reviews, null, chooseLabeller('systemone', undefined))).rejects.toThrow(/Ollama error 500.*broke/);
  });
});

describe('WangchanBERTa, through its local server', () => {
  const MODEL = 'thitiwutsuk/thai-sentiment-wangchanberta@cd22e447a16579d82c0e6c70c905ef487abc22f2';
  const loaded = { loadMs: 800, memoryBytes: 900_000_000, quantization: 'F32', digest: '7155', from: MODEL, runtime: 'torch 2.15, cpu', normaliser: 'normalize_thai@4ad3', maxLength: 64 };
  let requests: { url: string; body: any }[] = [];
  // A canned server: every text gets `label`. `broken` may replace a reply by its URL.
  function cannedServer(label: string, broken: (url: string) => Response | undefined = () => undefined) {
    requests = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(init.body as string) : undefined;
      requests.push({ url, body });
      const reply = (b: unknown) => new Response(JSON.stringify(b));
      return broken(url) ?? reply(url.endsWith('/health') ? { model: MODEL, ...loaded } : { model: MODEL, label, probability: 0.9 });
    });
  }
  const run = () => labelJob(reviews, null, chooseLabeller('wangchanberta', undefined));

  it.each([
    ['pos', 'positive'],
    ['neu', 'neutral'],
    ['neg', 'negative'],
    ['q', 'neutral'],
  ])('labels overall only, with its class %s as %s', async (cls, overall) => {
    cannedServer(cls);
    const { labelsFile } = await run();
    expect(labelsFile.labels).toEqual([{ review_id: 'a', overall }, { review_id: 'b', overall }]);
  });

  it('gets the text only, and saves no cost and what the server says it loaded', async () => {
    cannedServer('pos');
    const { labelsFile, runsFile } = await run();
    expect(requests.filter((r) => r.url === 'http://127.0.0.1:8766/classify').map((r) => r.body)).toEqual(
      [1, 2, 3].flatMap(() => [{ text: 'อร่อยมาก' }, { text: 'ส่งช้า' }]),
    );
    expect(labelsFile).toMatchObject({ labeller: 'wangchanberta', model: MODEL, costPerReview: 0, ...loaded });
    expect(runsFile).toMatchObject({ labeller: 'wangchanberta', model: MODEL, ...loaded });
  });

  it.each(['/health', '/classify'])('stops when %s fails, and returns nothing to save', async (path) => {
    cannedServer('pos', (url) => (url.endsWith(path) ? new Response('broke', { status: 500 }) : undefined));
    await expect(run()).rejects.toThrow(/WangchanBERTa error 500.*broke/);
  });

  it.each([
    ['another model', { model: 'other', label: 'pos', probability: 0.9 }, /answered by other/],
    ['a class it does not have', { model: MODEL, label: 'mixed', probability: 0.9 }, /no overall label/],
    ['no probability', { model: MODEL, label: 'pos' }, /no overall label/],
  ])('refuses a reply with %s', async (_, body, message) => {
    cannedServer('pos', (url) => (url.endsWith('/classify') ? new Response(JSON.stringify(body)) : undefined));
    await expect(run()).rejects.toThrow(message);
  });
});

describe('Typhoon, through llama-server', () => {
  const MODEL = 'typhoon-ai/typhoon2.5-qwen3-4b-gguf@386874d02430a544367cb0878687f8983751bbd2/typhoon2.5-qwen3-4b-q4_k_m.gguf';
  const SHA = 'b365302922688f3a3c9ac8e3c00ab97a152cac0cdbf4eb5a734ecb483ae3e511';
  const fields = Object.keys(LABEL_QUESTIONS);
  let requests: any[] = [];
  let kill: ReturnType<typeof vi.fn>;
  // A canned server, down until it is spawned. It gives each grammar's first answer, or `answer` when set.
  function cannedServer({ answer, up = false, sha = SHA }: { answer?: string; up?: boolean; sha?: string } = {}) {
    requests = [];
    kill = vi.fn();
    processes.spawn.mockReset().mockImplementation(() => ((up = true), { pid: 42, exitCode: null, kill, on: vi.fn() }));
    processes.execFileSync.mockReset().mockImplementation((command: string) => (command === 'ps' ? ' 2000\n' : `${sha}  model.gguf\n`));
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (!up) throw new TypeError('fetch failed');
      const reply = (b: unknown) => new Response(JSON.stringify(b));
      if (url.endsWith('/health')) return reply({ status: 'ok' });
      if (url.endsWith('/props')) return reply({ build_info: 'b12977' });
      const body = JSON.parse(init!.body as string);
      requests.push(body);
      return reply({ model: MODEL, choices: [{ message: { content: answer ?? body.grammar.match(/"(\w+)"/)[1] } }] });
    });
  }
  const run = () => labelJob(reviews, null, chooseLabeller('typhoon', undefined));

  it("asks Jev's 7 questions as text, each held by a grammar to its own answers, at temperature 0", async () => {
    cannedServer();
    await run();
    expect(requests).toHaveLength(3 * reviews.length * fields.length);
    fields.forEach((field, i) => {
      const { instructions, criteria } = LABEL_QUESTIONS[field]!;
      const { messages, grammar, temperature } = requests[i];
      expect(temperature).toBe(0);
      expect(grammar).toBe(`root ::= ${Object.keys(criteria).map((c) => `"${c}"`).join(' | ')}`);
      const [{ content }] = messages;
      expect(content).toContain(reviews[0]!.text);
      expect(content).toContain(instructions);
      for (const [answer, meaning] of Object.entries(criteria)) expect(content).toContain(`${answer}: ${meaning}`);
    });
  });

  it('saves every reply as a label, with no probabilities and nothing under the cut', async () => {
    cannedServer();
    const { labelsFile } = await run();
    expect(labelsFile.labels[0]).toEqual({ review_id: 'a', ...Object.fromEntries(fields.map((f) => [f, 'positive'])) });
    expect(labelsFile.probabilities[0]).toEqual({ review_id: 'a' });
    expect(labelsFile.underCut).toEqual([]);
  });

  it('starts the server with reasoning off, saves its load and the frozen prompts, and stops it', async () => {
    cannedServer();
    const { labelsFile, runsFile } = await run();
    const [command, args] = processes.spawn.mock.calls[0]!;
    expect(command).toBe('llama-server');
    expect(args.join(' ')).toContain('--reasoning off');
    const loaded = { memoryBytes: 2000 * 1024, quantization: 'Q4_K_M', digest: SHA, runtime: 'llama.cpp b12977' };
    expect(labelsFile).toMatchObject({ labeller: 'typhoon', model: MODEL, costPerReview: 0, ...loaded });
    expect(runsFile).toMatchObject({ labeller: 'typhoon', model: MODEL, ...loaded });
    expect(labelsFile.loadMs).toBeGreaterThanOrEqual(0);
    expect(Object.keys(labelsFile.prompts!)).toEqual(fields);
    expect(labelsFile.prompts!.overall!.prompt).toContain('{review}');
    expect(kill).toHaveBeenCalled();
  });

  it.each([
    ['a reply that is not an allowed answer', { answer: 'great' }, /no overall label/],
    ['a model file with another hash', { sha: 'abc' }, /not the pinned file/],
  ])('stops on %s, and stops the server', async (_, options, message) => {
    cannedServer(options);
    await expect(run()).rejects.toThrow(message);
    expect(kill).toHaveBeenCalled();
  });

  it('will not time a server that was already running', async () => {
    cannedServer({ up: true });
    await expect(run()).rejects.toThrow(/already/);
    expect(processes.spawn).not.toHaveBeenCalled();
  });
});

describe('Typhoon 2.5 30B, through the hosted API', () => {
  const MODEL = 'typhoon-v2.5-30b-a3b-instruct';
  const fields = Object.keys(LABEL_QUESTIONS);
  let requests: { at: number; url: string; headers: any; body: any }[] = [];
  // A canned API that takes `ms` (fake time) and says positive. `reply` may answer, or throw, for the request with that number (from 1).
  function cannedApi(reply: (n: number) => Response | string | undefined = () => undefined, ms = 1000) {
    requests = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      requests.push({ at: performance.now(), url, headers: init.headers, body: JSON.parse(init.body as string) });
      const n = requests.length;
      await new Promise((resolve) => setTimeout(resolve, ms));
      const answer = reply(n) ?? 'positive';
      return typeof answer === 'string' ? new Response(JSON.stringify({ model: MODEL, choices: [{ message: { content: answer } }] })) : answer;
    });
  }
  // The whole job, with every wait skipped.
  async function run(apiKey = 'dummy') {
    const job = labelJob(reviews, null, chooseLabeller('typhoon-30b', apiKey)).then((saved) => ({ saved }), (error: Error) => ({ error }));
    await vi.runAllTimersAsync();
    const done = await job;
    if ('error' in done) throw done.error;
    return done.saved;
  }
  beforeEach(() => vi.useFakeTimers());

  it("asks the 4B's frozen prompts word for word, at temperature 0, and saves them with both files", async () => {
    cannedApi();
    const { labelsFile, runsFile } = await run();
    expect(requests).toHaveLength(3 * reviews.length * fields.length);
    fields.forEach((field, i) => {
      const { url, headers, body } = requests[i]!;
      expect(url).toBe('https://api.opentyphoon.ai/v1/chat/completions');
      expect(headers.Authorization).toBe('Bearer dummy');
      expect(body).toMatchObject({ model: MODEL, temperature: 0 });
      expect(body.messages).toEqual([{ role: 'user', content: TYPHOON_PROMPTS[field]!.prompt.replace('{review}', reviews[0]!.text) }]);
    });
    const prompts = Object.fromEntries(fields.map((f) => [f, { prompt: TYPHOON_PROMPTS[f]!.prompt }]));
    expect(labelsFile).toMatchObject({ labeller: 'typhoon-30b', model: MODEL, costPerReview: 0, prompts });
    expect(runsFile).toMatchObject({ labeller: 'typhoon-30b', model: MODEL, prompts });
    expect(labelsFile.labels[0]).toEqual({ review_id: 'a', ...Object.fromEntries(fields.map((f) => [f, 'positive'])) });
    expect(labelsFile.probabilities[0]).toEqual({ review_id: 'a' });
  });

  it('sends the 7 questions of a review without waiting for replies', async () => {
    cannedApi();
    await run();
    // The 4th question leaves before the first reply, which takes 1 s.
    expect(requests[3]!.at - requests[0]!.at).toBeLessThan(1000);
  });

  it('never sends over 5 requests a second or 200 a minute, across reviews and runs', async () => {
    // Quick replies, so only the job's own pace holds it back.
    cannedApi(undefined, 1);
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, text: 'ok' }));
    const job = labelJob(many, null, chooseLabeller('typhoon-30b', 'dummy'));
    await vi.runAllTimersAsync();
    await job;
    const at = requests.map((r) => r.at);
    const most = (ms: number) => Math.max(...at.map((from) => at.filter((t) => t >= from && t < from + ms).length));
    expect(most(1000)).toBeLessThanOrEqual(5);
    expect(most(60_000)).toBeLessThanOrEqual(200);
  });

  it("times a review by its slowest question, without the job's own waits", async () => {
    cannedApi();
    const { runsFile } = await run();
    for (const { medianMsPerReview } of runsFile.runs) expect(medianMsPerReview).toBe(1000);
  });

  it('ignores spaces around a listed word, saves any other reply as invalid with its text, and asks nothing again', async () => {
    // A run is 14 replies: 1 to 3 are review a's first three fields, and 15 is its overall polarity in run 2.
    cannedApi((n) => ({ 1: ' negative\n', 2: 'Positive.', 3: '', 15: 'not_mentioned' })[n]);
    const { labelsFile, runsFile } = await run();
    expect(labelsFile.labels[0]).toMatchObject({ overall: 'negative', taste: 'invalid', delivery_speed: 'invalid', packaging: 'positive' });
    const first = [{ review_id: 'a', field: 'taste', reply: 'Positive.' }, { review_id: 'a', field: 'delivery_speed', reply: '' }];
    expect(labelsFile.invalid).toEqual(first);
    // not_mentioned is no answer to the overall question.
    expect(runsFile.runs.map((r) => r.invalid)).toEqual([first, [{ review_id: 'a', field: 'overall', reply: 'not_mentioned' }], []]);
    expect(requests).toHaveLength(42);
  });

  const busy = (status: number) => new Response('try later', { status });
  it.each([
    ['429', () => busy(429)],
    ['a 5xx', () => busy(503)],
    ['a network failure', () => { throw new TypeError('fetch failed'); }],
  ])('waits and asks again after %s, and leaves the wait out of the time', async (_, fail) => {
    cannedApi((n) => (n === 1 ? fail() : undefined));
    const { labelsFile } = await run();
    expect(requests).toHaveLength(43);
    const [failed, again] = requests.filter((r) => r.body.messages[0].content === requests[0]!.body.messages[0].content);
    expect(again!.at - failed!.at).toBeGreaterThanOrEqual(5000);
    expect(labelsFile.labels[0]!.overall).toBe('positive');
    // The first review's overall question took two requests of 1 s, the second review 1 s.
    expect(labelsFile.medianMsPerReview).toBe(1500);
  });

  it('stops when a call still fails after its retries, and returns nothing to save', async () => {
    cannedApi((n) => (n > 35 ? busy(503) : undefined));
    await expect(run()).rejects.toThrow(/Run 3, review b: Typhoon API error 503.*try later/);
  });

  it.each([
    ['a refused key', () => busy(401), /error 401/],
    ['another model', () => new Response(JSON.stringify({ model: 'other', choices: [{ message: { content: 'positive' } }] })), /answered by other/],
    ['a reply with no text', () => new Response(JSON.stringify({ model: MODEL, choices: [] })), /no overall reply/],
  ])('stops at once on %s', async (_, reply, message) => {
    cannedApi(reply);
    await expect(run()).rejects.toThrow(message);
    expect(requests).toHaveLength(7);
  });

  it('needs its API key before it sends anything', async () => {
    cannedApi();
    await expect(run('')).rejects.toThrow(/TYPHOON/);
    expect(requests).toEqual([]);
  });
});

describe('the combined prompt: all 7 labels in one request', () => {
  const MODEL_4B = 'typhoon-ai/typhoon2.5-qwen3-4b-gguf@386874d02430a544367cb0878687f8983751bbd2/typhoon2.5-qwen3-4b-q4_k_m.gguf';
  const MODEL_30B = 'typhoon-v2.5-30b-a3b-instruct';
  const right = { taste: 'positive', delivery_speed: 'not_mentioned', packaging: 'mixed', price: 'neutral', portion: 'negative', order_accuracy: 'not_mentioned', overall: 'mixed' };
  let requests: any[] = [];
  // Either model's server, answering every request with `content`.
  function canned(model: string, content: string) {
    requests = [];
    let up = false;
    processes.spawn.mockReset().mockImplementation(() => ((up = true), { pid: 42, exitCode: null, kill: vi.fn(), on: vi.fn() }));
    processes.execFileSync.mockReset().mockImplementation((command: string) => (command === 'ps' ? ' 2000\n' : 'b365302922688f3a3c9ac8e3c00ab97a152cac0cdbf4eb5a734ecb483ae3e511  model.gguf\n'));
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const reply = (b: unknown) => new Response(JSON.stringify(b));
      if (url.endsWith('/health') && !up) throw new TypeError('fetch failed');
      if (url.endsWith('/health')) return reply({ status: 'ok' });
      if (url.endsWith('/props')) return reply({ build_info: 'b12977' });
      requests.push(JSON.parse(init!.body as string));
      return reply({ model, choices: [{ message: { content } }] });
    });
  }
  async function run30b(content: string) {
    canned(MODEL_30B, content);
    vi.useFakeTimers();
    const job = labelJob(reviews, null, chooseLabeller('typhoon-30b-combined', 'dummy'));
    await vi.runAllTimersAsync();
    return job;
  }
  const run4b = (content = JSON.stringify(right)) => {
    canned(MODEL_4B, content);
    return labelJob(reviews, null, chooseLabeller('typhoon-combined', undefined));
  };

  it('keeps the wording of the frozen questions, says the shared rules once, and asks for overall last', () => {
    const count = (part: string) => COMBINED_PROMPT.split(part).length - 1;
    // What differs between the frozen questions is all there; what they share is there once.
    for (const [field, question] of Object.entries(LABEL_QUESTIONS)) {
      const instructions = question.instructions as string, { criteria } = question;
      expect(count(instructions.slice(instructions.indexOf('Rules:'))), field).toBe(1);
      if (field !== 'overall') expect(count(instructions.split('\n')[0]!.split('? ')[1]!), field).toBe(1);
      for (const answer of ['positive', 'neutral', 'negative', 'mixed']) expect(count(`${answer}: ${criteria[answer]}`)).toBe(1);
    }
    expect(count('Everything it says counts, including things such as the shop\'s service.')).toBe(1);
    expect(count('Do not guess from the overall feeling: "Loved it!" says nothing about any aspect.')).toBe(1);
    expect(count('{review}')).toBe(1);
    expect(COMBINED_PROMPT).toContain('taste, delivery_speed, packaging, price, portion, order_accuracy, overall');
  });

  it('sends both models the same text, one request a review, at temperature 0, and saves the prompt', async () => {
    const content = COMBINED_PROMPT.replace('{review}', reviews[0]!.text);
    const of4b = await run4b();
    expect(requests).toHaveLength(3 * reviews.length);
    expect(requests[0]).toMatchObject({ temperature: 0, messages: [{ role: 'user', content }] });
    expect(of4b.labelsFile).toMatchObject({ labeller: 'typhoon-combined', model: MODEL_4B, prompts: { combined: { prompt: COMBINED_PROMPT, grammar: requests[0].grammar } } });
    const of30b = await run30b(JSON.stringify(right));
    expect(requests).toHaveLength(3 * reviews.length);
    expect(requests[0]).toMatchObject({ temperature: 0, messages: [{ role: 'user', content }] });
    expect(requests[0].grammar).toBeUndefined();
    expect(of30b.labelsFile).toMatchObject({ labeller: 'typhoon-30b-combined', model: MODEL_30B, prompts: { combined: { prompt: COMBINED_PROMPT } } });
    for (const { labelsFile } of [of4b, of30b]) expect(labelsFile.labels[0]).toEqual({ review_id: 'a', ...right });
  });

  it("holds the 4B to one JSON object: the six aspects, then overall, which cannot be not_mentioned", async () => {
    await run4b();
    const { grammar } = requests[0];
    const root = grammar.split('\n').find((l: string) => l.startsWith('root'));
    expect([...root.matchAll(/\\"(\w+)\\"/g)].map((m) => m[1])).toEqual([...aspects, 'overall']);
    expect(grammar).toContain('polarity ::= "positive" | "neutral" | "negative" | "mixed"\n');
    expect(grammar).toContain('aspect ::= polarity | "not_mentioned"');
    expect(root.match(/ aspect /g)).toHaveLength(6);
    expect(root.match(/ polarity /g)).toHaveLength(1);
  });

  it('makes only the field invalid for a missing key or an answer off its list', async () => {
    const { taste: _, ...noTaste } = right;
    const reply = JSON.stringify({ ...noTaste, price: 'good', portion: null, packaging: ' mixed ', overall: 'not_mentioned' });
    const { labelsFile } = await run30b(reply);
    expect(labelsFile.labels[0]).toEqual({ review_id: 'a', ...right, taste: 'invalid', price: 'invalid', portion: 'invalid', overall: 'invalid' });
    expect(labelsFile.invalid.filter((i) => i.review_id === 'a')).toEqual(['taste', 'price', 'portion', 'overall'].map((field) => ({ review_id: 'a', field, reply })));
  });

  it.each([['prose', 'The food is good.'], ['a cut-off object', '{"taste": "positive"'], ['a code fence', `\`\`\`json\n${JSON.stringify(right)}\n\`\`\``], ['a list', '["positive"]'], ['null', 'null']])('makes all 7 invalid for %s, and goes on', async (_, reply) => {
    const { labelsFile, runsFile } = await run30b(reply);
    expect(Object.values(labelsFile.labels[0]!)).toEqual(['a', ...Array(7).fill('invalid')]);
    expect(runsFile.runs.map((r) => r.invalid.length)).toEqual([14, 14, 14]);
  });

  it('stops when the 4B breaks its grammar, and will not take questions other than the frozen ones', async () => {
    await expect(run4b('great')).rejects.toThrow(/no taste label/);
    expect(() => chooseLabeller('typhoon-combined', undefined, {})).toThrow(/frozen questions/);
  });
});

describe('d1-2B, on the company server', () => {
  let requests: { url: string; init: any; body: any }[] = [];
  const good = (body: any) => ({
    model: '/models/d1-2B-Q4_K_M.gguf',
    routed_worker: 'secret-worker',
    answers: Object.fromEntries(Object.keys(body.questions).map((f) => [f, { type: 'choice', choice: 'positive', probabilities: { positive: 0.7 } }])),
  });
  function cannedServer(reply: (body: any) => Response = (body) => new Response(JSON.stringify(good(body)))) {
    requests = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      const body = JSON.parse(init.body);
      requests.push({ url, init, body });
      return reply(body);
    });
  }
  const run = () => labelJob(reviews, null, chooseLabeller('d1-2b', undefined));
  beforeEach(() => {
    vi.stubEnv('LOCAL_DECITION_API_URL', 'https://server.test/ask');
    vi.stubEnv('LOCAL_DECITION_API_KEY', 'dummy');
  });
  afterEach(() => void vi.unstubAllEnvs());

  it("gets Jev's frozen questions with the text only, and saves the model's file name but nothing about the server", async () => {
    cannedServer();
    const saved = await run();
    expect(requests).toHaveLength(6);
    expect(requests[0]!.url).toBe('https://server.test/ask');
    expect(requests[0]!.init.headers.Authorization).toBe('Bearer dummy');
    expect(requests[0]!.body).toEqual({ state: { review: 'อร่อยมาก' }, questions: LABEL_QUESTIONS });
    expect(saved.labelsFile).toMatchObject({ labeller: 'd1-2b', model: 'd1-2B-Q4_K_M.gguf', costPerReview: 0 });
    expect(saved.labelsFile.labels[0]).toMatchObject({ review_id: 'a', overall: 'positive', taste: 'positive' });
    expect(JSON.stringify(saved)).not.toMatch(/secret-worker|server\.test|dummy|\/models/);
  });

  it.each(['LOCAL_DECITION_API_URL', 'LOCAL_DECITION_API_KEY'])('stops before it sends anything when %s is missing', async (name) => {
    cannedServer();
    vi.stubEnv(name, ' ');
    await expect(run()).rejects.toThrow(`set ${name} in intent-search/.env`);
    expect(requests).toEqual([]);
  });

  it.each([
    ['another model', (body: any) => new Response(JSON.stringify({ ...good(body), model: '/models/other.gguf' })), /answered by other\.gguf/],
    ['a missing answer', () => new Response(JSON.stringify({ model: '/models/d1-2B-Q4_K_M.gguf', answers: {} })), /no overall label/],
    ['an error status', () => new Response('secret-worker is down', { status: 503 }), /d1-2B error 503$/],
    ['a network failure', () => { throw new TypeError('fetch failed', { cause: Object.assign(new Error('ENOTFOUND server.test'), { code: 'ENOTFOUND' }) }); }, /Could not reach d1-2B: ENOTFOUND$/],
    ['a bad address', () => { throw new TypeError('Failed to parse URL from server.test'); }, /Could not reach d1-2B: TypeError$/],
  ])('stops on %s, without naming the server', async (_, reply, message) => {
    cannedServer(reply);
    await expect(run()).rejects.toThrow(message);
  });
});

it("saves another labeller's runs apart from Jev's, which the page loads", () => {
  expect(savedFiles('jev')).toEqual({ labels: 'seed/review-labels.json', runs: 'review-sentiment/label-runs.json' });
  expect(savedFiles('systemone')).toEqual({ labels: 'review-sentiment/systemone-labels.json', runs: 'review-sentiment/systemone-label-runs.json' });
});
