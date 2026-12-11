import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { wisesightJob } from './wisesight.ts';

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
