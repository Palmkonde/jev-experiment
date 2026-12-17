import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseLabeller, labelJob, type Labeller } from './labeller.ts';
import type { Labels } from './scoring.ts';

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
    return broken(sent.length) ?? new Response(JSON.stringify({ model: 'jev-1.14.0', answers }));
  });
}
afterEach(() => vi.unstubAllGlobals());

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
      return new Response(JSON.stringify({ model: 'jev-1.14.0', answers }));
    });
    const { labelsFile, runsFile } = await labelJob(reviews, key, chooseLabeller('jev', 'dummy'));
    expect(runsFile.runs.map((r) => r.run)).toEqual([1, 2, 3]);
    expect(runsFile.runs[0]).not.toHaveProperty('labels');
    expect(runsFile.runs[1].labels![0].overall).toBe('neutral');
    expect(labelsFile.labels[0].overall).toBe('positive');
    // Run 2 says neutral, which the key does not have: a third class, with F1 0.
    expect(runsFile.runs.map((r) => r.macroF1.overall)).toEqual([1, 1 / 3, 1]);
    expect(runsFile.textsHash).toBe(labelsFile.textsHash);
  });

  it('runs the labeller it is given and saves its name and model, and only jev can be chosen by name', async () => {
    const calls: string[] = [];
    const fake: Labeller = {
      name: 'fake',
      model: 'fake-0.1',
      ask: async (text) => {
        calls.push(text);
        return ['overall', ...aspects].map((field) => ({ field, label: 'positive', probability: 0.9 })) as Awaited<ReturnType<Labeller['ask']>>;
      },
    };
    const { labelsFile, runsFile } = await labelJob(reviews, key, fake);
    expect(calls).toHaveLength(6);
    expect(labelsFile).toMatchObject({ labeller: 'fake', model: 'fake-0.1' });
    expect(runsFile).toMatchObject({ labeller: 'fake', model: 'fake-0.1' });
    expect(chooseLabeller('jev', 'dummy')).toMatchObject({ name: 'jev', model: 'jev-1.14.0' });
    expect(() => chooseLabeller('typhoon', 'dummy')).toThrow('Unknown labeller "typhoon"');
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
