import { describe, expect, it } from 'vitest';
import { score } from './scoring.ts';

// One row per review, r1, r2, ...: overall polarity only unless the row gives aspects.
const rows = (...overall) => overall.map((o, i) => ({ review_id: `r${i + 1}`, overall: o }));
const table = (report, field) => report.tables.find((t) => t.field === field);
const of = (report, field, name) => table(report, field).methods.find((m) => m.name === name);

describe('overall polarity', () => {
  const key = rows('positive', 'positive', 'negative', 'neutral');
  const report = score(key, [{ name: 'a', labels: rows('positive', 'negative', 'negative', 'neutral') }]);

  it('gives each class its F1 with the counts behind it', () => {
    expect(of(report, 'overall', 'a').classes).toEqual([
      { label: 'positive', f1: 2 / 3, tp: 1, predicted: 1, support: 2 },
      { label: 'neutral', f1: 1, tp: 1, predicted: 1, support: 1 },
      { label: 'negative', f1: 2 / 3, tp: 1, predicted: 2, support: 1 },
    ]);
  });

  it('takes macro-F1 as the plain mean of the per-class F1', () => {
    expect(of(report, 'overall', 'a').macroF1).toBeCloseTo(7 / 9, 10);
  });
});

// scikit-learn's f1_score(average='macro'): the classes are those in the key or in this method's answers, in the sample scored.
describe('which classes macro-F1 averages', () => {
  it('counts a polarity the key never has, but the method says, as F1 0', () => {
    const report = score(rows('positive', 'positive', 'negative'), [
      { name: 'says neutral', labels: rows('positive', 'neutral', 'negative') },
      { name: 'does not', labels: rows('positive', 'positive', 'negative') },
    ]);
    expect(of(report, 'overall', 'says neutral').macroF1).toBeCloseTo((2 / 3 + 0 + 1) / 3, 10);
    // A polarity that only another method says is not this method's class.
    expect(of(report, 'overall', 'does not').macroF1).toBe(1);
  });

  it('averages only the classes in the key under the key-only rule, an undefined F1 still 0', () => {
    const key = rows('positive', 'positive', 'negative');
    const labels = rows('positive', 'neutral', 'negative');
    const keyOnly = (name) => of(score(key, [{ name, labels }], [], { labelSet: 'key-only' }), 'overall', name);
    expect(keyOnly('says neutral').macroF1).toBeCloseTo((2 / 3 + 1) / 2, 10);
    // The class table still shows the polarity the method said.
    expect(keyOnly('says neutral').classes.map((c) => c.label)).toEqual(['positive', 'neutral', 'negative']);
    const missesAClass = score(key, [{ name: 'a', labels: rows('positive', 'positive', 'positive') }], [], { labelSet: 'key-only' });
    expect(of(missesAClass, 'overall', 'a').macroF1).toBeCloseTo((0.8 + 0) / 2, 10);
  });

  it('leaves out of a re-draw a polarity that neither the key nor the method has in it', () => {
    // One negative in 20, so many re-draws hold none.
    const key = rows('negative', ...Array(19).fill('positive'));
    expect(of(score(key, [{ name: 'perfect', labels: key }]), 'overall', 'perfect')).toMatchObject({ macroF1: 1, low: 1, high: 1 });
  });

  it('does not take a missed mention for a class of its own', () => {
    const missed = 'not_mentioned' as const;
    const none = { delivery_speed: missed, packaging: missed, price: missed, portion: missed, order_accuracy: missed };
    const taste = (...given) => given.map((g, i) => ({ review_id: `r${i + 1}`, overall: 'neutral' as const, ...none, taste: g }));
    const report = score(taste('positive', 'positive'), [{ name: 'a', labels: taste('positive', 'not_mentioned') }]);
    expect(of(report, 'taste', 'a').macroF1).toBeCloseTo(2 / 3, 10);
  });
});

describe('aspects', () => {
  const none = { taste: 'not_mentioned', delivery_speed: 'not_mentioned', packaging: 'not_mentioned', price: 'not_mentioned', portion: 'not_mentioned', order_accuracy: 'not_mentioned' };
  const aspectRows = (...given) => given.map((g, i) => ({ review_id: `r${i + 1}`, overall: 'neutral', ...none, ...g }));
  const key = aspectRows({ taste: 'positive' }, { taste: 'negative', price: 'positive' }, { price: 'negative' }, {});
  const words = aspectRows({ taste: 'positive', price: 'positive' }, { price: 'positive' }, { taste: 'negative', price: 'negative' }, {});
  const report = score(key, [{ name: 'words', labels: words }, { name: 'stars', labels: rows('neutral', 'neutral', 'neutral', 'neutral') }]);

  it('scores polarity only where the key says the aspect is mentioned, a missed mention as wrong', () => {
    expect(of(report, 'taste', 'words').classes).toEqual([
      { label: 'positive', f1: 1, tp: 1, predicted: 1, support: 1 },
      { label: 'negative', f1: 0, tp: 0, predicted: 0, support: 1 },
    ]);
    expect(of(report, 'taste', 'words').macroF1).toBe(0.5);
    expect(of(report, 'price', 'words').macroF1).toBe(1);
  });

  it('scores the mention apart from the polarity', () => {
    expect(of(report, 'taste', 'words').mention).toEqual({ f1: 0.5, tp: 1, predicted: 2, support: 2 });
    expect(of(report, 'price', 'words').mention).toEqual({ f1: 0.8, tp: 2, predicted: 3, support: 2 });
  });

  it('counts an invalid reply as wrong everywhere: never a right mention, never "not mentioned"', () => {
    // r1: the key mentions taste. r3: it does not. Both replies are invalid; r2 is right.
    const labels = aspectRows({ taste: 'invalid' }, { taste: 'negative', price: 'positive' }, { taste: 'invalid', price: 'negative' }, {});
    const invalid = score(key, [{ name: 'a', labels }]);
    expect(of(invalid, 'taste', 'a').macroF1).toBe(0.5);
    // Said 3 times, right once: with r3 as "not mentioned" it would be 2 said, and with r1 as a mention 2 right.
    expect(of(invalid, 'taste', 'a').mention).toEqual({ f1: 0.4, tp: 1, predicted: 3, support: 2 });
    const overall = score(key, [{ name: 'a', labels: rows('invalid', 'neutral', 'neutral', 'neutral') }]);
    expect(of(overall, 'overall', 'a').classes).toEqual([{ label: 'neutral', f1: 6 / 7, tp: 3, predicted: 3, support: 4 }]);
  });

  it('pools the cells of the six aspects into one more table', () => {
    expect(report.tables.map((t) => t.field)).toEqual(['overall', 'taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy', 'pooled']);
    expect(of(report, 'pooled', 'words').macroF1).toBeCloseTo(5 / 6, 10);
    expect(of(report, 'pooled', 'words').mention).toEqual({ f1: 2 / 3, tp: 3, predicted: 5, support: 4 });
  });

  it('leaves a method that labels no aspects out of the aspect tables', () => {
    expect(table(report, 'overall').methods.map((m) => m.name)).toEqual(['words', 'stars']);
    expect(table(report, 'taste').methods.map((m) => m.name)).toEqual(['words']);
    expect(table(report, 'pooled').methods.map((m) => m.name)).toEqual(['words']);
  });

  it('refuses a method that misses a review', () => {
    expect(() => score(key, [{ name: 'short', labels: words.slice(1) }])).toThrow('short');
  });
});

describe('the interval and the rule for beating the baseline', () => {
  // 40 reviews of each of three polarities.
  const polarities = ['positive', 'neutral', 'negative'];
  const key = rows(...Array.from({ length: 120 }, (_, i) => polarities[i % 3]));
  const answer = (name, say) => ({ name, labels: key.map((r, i) => ({ ...r, overall: say(r.overall, i) })) });
  const always = answer('always positive', () => 'positive');
  const half = answer('half right', (truth, i) => (i % 2 ? truth : 'positive'));
  const verdictOf = (method) => of(score(key, [always], [method]), 'overall', method.name).verdict;

  it('puts a 95% bootstrap interval round macro-F1, the same on every run', () => {
    const first = of(score(key, [half]), 'overall', 'half right');
    expect(first.low).toBeLessThan(first.macroF1);
    expect(first.high).toBeGreaterThan(first.macroF1);
    expect(first.high - first.low).toBeLessThan(0.3);
    expect(of(score(key, [half]), 'overall', 'half right')).toEqual(first);
  });

  it('takes as the strongest floor the one with the highest macro-F1 in that table', () => {
    const report = score(key, [always, half]);
    expect(table(report, 'overall').strongestFloor).toBe('half right');
  });

  it('is beaten when the interval of the difference is above zero and no class is clearly worse', () => {
    const verdict = verdictOf(answer('perfect', (truth) => truth));
    expect(verdict).toMatchObject({ beats: true, against: 'always positive', worseRecall: [] });
    expect(verdict.low).toBeGreaterThan(0);
    expect(verdict.outcome).toBe('clearly better');
  });

  it('is not beaten when the interval of the difference includes zero', () => {
    const verdict = verdictOf(answer('one better', (truth, i) => (i === 1 ? truth : 'positive')));
    expect(verdict.beats).toBe(false);
    expect(verdict.low).toBe(0);
    expect(verdict.high).toBeGreaterThan(0);
    expect(verdict.outcome).toBe('no clear difference');
  });

  it('is not beaten when one class has clearly worse recall, however high the macro-F1', () => {
    const verdict = verdictOf(answer('never positive', (truth) => (truth === 'positive' ? 'neutral' : truth)));
    expect(verdict.low).toBeGreaterThan(0);
    expect(verdict).toMatchObject({ beats: false, worseRecall: ['positive'] });
  });

  it('gives a floor no verdict', () => {
    expect(of(score(key, [always]), 'overall', 'always positive').verdict).toBeNull();
  });
});

// Spec #25: each compared labeller is also paired against Jev, on the same re-draws, with the same win rule.
describe('the paired verdict against Jev', () => {
  const polarities = ['positive', 'neutral', 'negative'];
  const key = rows(...Array.from({ length: 120 }, (_, i) => polarities[i % 3]));
  const answer = (name, say) => ({ name, labels: key.map((r, i) => ({ ...r, overall: say(r.overall, i) })) });
  const jev = answer('Jev', (truth, i) => (i % 2 ? truth : 'positive'));
  const versus = (method) => of(score(key, [], [jev, method], { jev: 'Jev' }), 'overall', method.name).vsJev;

  it('is a win when the labeller is clearly better and no class has clearly worse recall', () => {
    expect(versus(answer('perfect', (truth) => truth))).toMatchObject({ beats: true, against: 'Jev', worseRecall: [] });
    expect(versus(answer('perfect', (truth) => truth)).low).toBeGreaterThan(0);
  });

  it('is no win when a class has clearly worse recall, however high the macro-F1', () => {
    const verdict = versus(answer('never negative', (truth, i) => (truth === 'negative' ? 'neutral' : i % 2 ? truth : 'positive')));
    expect(verdict.worseRecall).toEqual(['negative']);
    expect(verdict.beats).toBe(false);
  });

  it('is no clear difference when the interval of the difference includes zero', () => {
    const verdict = versus(answer('one better', (truth, i) => (i % 2 || i === 0 ? truth : 'positive')));
    expect(verdict.low).toBeLessThanOrEqual(0);
    expect(verdict.beats).toBe(false);
    expect(verdict.outcome).toBe('no clear difference');
  });

  it('is clearly worse when the interval of the difference is below zero', () => {
    expect(versus(answer('always positive', () => 'positive')).outcome).toBe('clearly worse');
  });

  it('is given to every compared labeller but Jev, and to no floor', () => {
    const report = score(key, [answer('floor', () => 'positive')], [jev, answer('perfect', (truth) => truth)], { jev: 'Jev' });
    expect(of(report, 'overall', 'Jev').vsJev).toBeUndefined();
    expect(of(report, 'overall', 'floor').vsJev).toBeUndefined();
    expect(of(report, 'overall', 'perfect').vsJev).toBeDefined();
  });

  it('leaves the output as it was when no Jev is named', () => {
    expect(of(score(key, [], [jev]), 'overall', 'Jev')).not.toHaveProperty('vsJev');
  });
});

// A labeller that answers the overall field only (WangchanBERTa has no aspects and never says mixed).
describe('a labeller that answers the overall field only', () => {
  const m = 'not_mentioned' as const;
  const none = { taste: m, delivery_speed: m, packaging: m, price: m, portion: m, order_accuracy: m };
  const key = rows('positive', 'mixed', 'negative', 'neutral', 'positive').map((r) => ({ ...r, ...none }));
  const jev = { name: 'Jev', labels: key };
  const overallOnly = { name: 'Overall only', labels: rows('positive', 'neutral', 'negative', 'neutral', 'negative') };
  const report = score(key, [], [jev, overallOnly], { jev: 'Jev' });

  it('is scored on the overall table and left out of the aspect tables, mixed reviews counted wrong', () => {
    expect(report.tables.filter((t) => t.methods.some((m) => m.name === 'Overall only')).map((t) => t.field)).toEqual(['overall']);
    expect(of(report, 'overall', 'Overall only').macroF1).toBeCloseTo((2 / 3 + 2 / 3 + 2 / 3 + 0) / 4, 10);
    expect(of(report, 'overall', 'Overall only').vsJev).toBeDefined();
  });

  it('also gets a three-class score on the reviews whose key is not mixed', () => {
    const { reviews, macroF1 } = of(report, 'overall', 'Overall only').threeClass;
    expect(reviews).toBe(4);
    expect(macroF1).toBeCloseTo(7 / 9, 10);
  });

  it('gives the footnote to no labeller that answers aspects, and to no floor', () => {
    expect(of(report, 'overall', 'Jev')).not.toHaveProperty('threeClass');
    expect(of(score(key, [overallOnly]), 'overall', 'Overall only')).not.toHaveProperty('threeClass');
  });
});
