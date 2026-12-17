import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { wisesightJob, wisesightLabellerJob } from './wisesight.ts';

const list = {
  windows: { aspect: 4, negation: 2 },
  negation: ['ไม่'],
  positive: ['อร่อย'],
  negative: ['แพง'],
  aspects: { taste: ['รสชาติ'], delivery_speed: ['ส่ง'], packaging: ['กล่อง'], price: ['ราคา'], portion: ['ปริมาณ'], order_accuracy: ['ครบถ้วน'] },
};
// The dataset's categories: 0 pos, 1 neu, 2 neg, 3 question. The word list says positive, neutral (a question), mixed.
const canned = [
  { texts: 'อาหารอร่อยมาก', category: 0 },
  { texts: 'เปิดกี่โมงคะ', category: 3 },
  { texts: 'อร่อยแต่แพงมาก', category: 2 },
];

const realFetch = fetch;
let asked: any[] = [];
// The dataset and Jev are canned; the tokenizer server is real. `jevDown(n)` fails Jev's request number n (from 1).
function stub({ rows = canned, jevDown = (_: number): boolean => false } = {}) {
  asked = [];
  vi.stubGlobal('fetch', async (url: string, init) => {
    const { hostname, pathname, searchParams } = new URL(url);
    if (hostname === 'huggingface.co') return Response.json({ sha: 'abc123' });
    if (pathname === '/rows') {
      const offset = Number(searchParams.get('offset'));
      const page = rows.slice(offset, offset + Number(searchParams.get('length')));
      return Response.json({ num_rows_total: rows.length, rows: page.map((row, i) => ({ row_idx: offset + i, row })) });
    }
    if (hostname !== 'api.typesafe.ai') return realFetch(url, init);
    const request = JSON.parse(init.body);
    asked.push(request);
    if (jevDown(asked.length)) return Response.json({ error: 'overloaded' }, { status: 529 });
    return Response.json({ model: 'jev-1.14.0', answers: { overall: { choice: 'negative', probabilities: { negative: 0.9 } } } });
  });
}
afterEach(() => vi.unstubAllGlobals());
const run = () => wisesightJob('dummy', inject('tokenizerUrl'), list, { retryMs: 0 });

describe('wisesight sanity check', () => {
  it('drops the questions and asks Jev for the overall polarity with three choices', async () => {
    stub();
    const saved = await run();
    expect(saved).toMatchObject({ model: 'jev-1.14.0', revision: 'abc123', rows: 3, dropped: 1 });
    expect(saved.key).toEqual(['positive', 'negative']);
    expect(saved.jev).toEqual(['negative', 'negative']);
    expect(asked.map((r) => r.state.review).sort()).toEqual(['อร่อยแต่แพงมาก', 'อาหารอร่อยมาก']);
    expect(Object.keys(asked[0].questions)).toEqual(['overall']);
    expect(Object.keys(asked[0].questions.overall.criteria)).toEqual(['positive', 'neutral', 'negative']);
  });

  it('holds the word list to the same three choices: its mixed counts as neutral', async () => {
    stub();
    expect((await run()).wordList).toEqual(['positive', 'neutral']);
  });

  it('reads every page of the split', async () => {
    stub({ rows: Array.from({ length: 101 }, () => canned[0]!) });
    expect((await run()).key).toHaveLength(101);
  });

  it('retries a failed call, and returns nothing to save when it keeps failing', async () => {
    stub({ jevDown: (n) => n === 1 });
    expect((await run()).jev).toHaveLength(2);
    stub({ jevDown: () => true });
    await expect(run()).rejects.toThrow('overloaded');
  });
});

// The other labellers: the same messages, on this machine. Jev's saved run says what they must be.
const jevSaved = { revision: 'abc123', key: ['positive', 'negative'] };

describe('wisesight with another labeller', () => {
  let posted: any[] = [];
  // Ollama and the WangchanBERTa server, canned. Each model request takes `msPerCall` on the clock.
  function local({ cls = 'q', msPerCall = 10 } = {}) {
    posted = [];
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    stub();
    const hub = fetch;
    vi.stubGlobal('fetch', async (url: string, init) => {
      const { hostname, port, pathname } = new URL(url);
      if (hostname !== '127.0.0.1') return hub(url, init);
      const body = init?.body && JSON.parse(init.body);
      if (pathname === '/v1/systemone') {
        posted.push(body);
        clock += msPerCall;
        return Response.json({ model: body.model, answers: { overall: { choice: 'neutral', probabilities: { neutral: 0.9 } } } });
      }
      if (port === '8766') {
        const model = 'thitiwutsuk/thai-sentiment-wangchanberta@cd22e447a16579d82c0e6c70c905ef487abc22f2';
        if (pathname === '/health') return Response.json({ model, loadMs: 5 });
        posted.push(body);
        clock += msPerCall;
        return Response.json({ model, label: cls, probability: 0.9 });
      }
      const name = 'openthai-systemone:0.8b-q8_0';
      return Response.json({ version: '0.35.1', models: [{ name, size: 1, details: { quantization_level: 'Q8_0', parent_model: 'x' }, digest: 'd' }] });
    });
  }
  afterEach(() => vi.restoreAllMocks());

  it('asks SystemOne the three-choice question Jev was asked, one request a message', async () => {
    local();
    const made = await wisesightLabellerJob(jevSaved, 'systemone', { retryMs: 0 });
    expect(made).toMatchObject({ model: 'openthai-systemone:0.8b-q8_0', quantization: 'Q8_0', medianMsPerReview: 10, labels: ['neutral', 'neutral'] });
    expect(posted.map((r) => r.state.review)).toEqual(['อาหารอร่อยมาก', 'อร่อยแต่แพงมาก']);
    expect(Object.keys(posted[0].questions)).toEqual(['overall']);
    expect(Object.keys(posted[0].questions.overall.criteria)).toEqual(['positive', 'neutral', 'negative']);
  });

  it('counts WangchanBERTa’s question class as neutral', async () => {
    local();
    expect((await wisesightLabellerJob(jevSaved, 'wangchanberta', { retryMs: 0 })).labels).toEqual(['neutral', 'neutral']);
  });

  it('times a sample first, and runs the full set only when it projects to under an hour', async () => {
    local({ msPerCall: 1000 });
    const quick = await wisesightLabellerJob(jevSaved, 'systemone', { retryMs: 0, timeFirst: 1 });
    expect(quick.timing).toEqual({ messages: 1, seconds: 1, projectedSeconds: 2 });
    expect(quick.labels).toHaveLength(2);
    local({ msPerCall: 1_800_000 });
    const slow = await wisesightLabellerJob(jevSaved, 'systemone', { retryMs: 0, timeFirst: 1 });
    expect(slow.timing).toEqual({ messages: 1, seconds: 1800, projectedSeconds: 3600 });
    expect(slow).not.toHaveProperty('labels');
    expect(posted).toHaveLength(1);
  });

  it('refuses a split that is not the one Jev labelled', async () => {
    local();
    await expect(wisesightLabellerJob({ ...jevSaved, revision: 'old' }, 'systemone', { retryMs: 0 })).rejects.toThrow('old');
    await expect(wisesightLabellerJob({ ...jevSaved, key: ['positive', 'neutral'] }, 'systemone', { retryMs: 0 })).rejects.toThrow('not the messages');
    expect(posted).toHaveLength(0);
  });
});
