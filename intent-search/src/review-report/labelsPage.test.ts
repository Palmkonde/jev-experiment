import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LabelSetRules, LabelsPage, UnderCutFields, Verdict } from './labelsPage.tsx';
import { ASPECTS } from '../lib/constants.ts';
import { score, type Labels } from './scoring.ts';

const text = (element) => renderToStaticMarkup(element).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// Canned: 20 reviews, half positive and half negative in every field.
const rows = (label: (i: number) => string) =>
  Array.from({ length: 20 }, (_, i) => ({ review_id: `r${i}`, overall: label(i), ...Object.fromEntries(ASPECTS.map((a) => [a, label(i)])) }) as Labels);
const key = rows((i) => (i % 2 ? 'positive' : 'negative'));
const alwaysPositive = rows(() => 'positive');
const verdict = (jev: typeof key) => {
  const { tables } = score(key, [{ name: 'Word list', labels: alwaysPositive }], [{ name: 'Jev', labels: jev }]);
  return text(createElement(Verdict, { tables }));
};

describe('verdict', () => {
  it('says the baseline was not beaten when Jev does no better than the strongest method', () => {
    const page = verdict(alwaysPositive);
    expect(page).toContain('Baseline not beaten');
    expect(page).toContain('no clear difference at this size');
  });

  it('has no such notice when Jev beats the strongest method in every table', () => {
    const page = verdict(key);
    expect(page).toContain('Jev beats the baseline in all 8 tables');
    expect(page).not.toContain('not beaten');
  });
});

describe('label-set rules', () => {
  // Jev never says negative, so macro-F1 averages {positive, negative} under today's rule and under key-only alike; with 'neutral' said, the rules differ.
  const jevSaysNeutral = rows((i) => (i % 2 ? 'positive' : 'neutral'));
  const both = (jev: typeof key) => ({
    today: score(key, [], [{ name: 'Jev', labels: jev }]).tables,
    keyOnly: score(key, [], [{ name: 'Jev', labels: jev }], { labelSet: 'key-only' }).tables,
  });

  it('shows Jev\'s macro-F1 in every table under both rules, with the gap between them', () => {
    const page = text(createElement(LabelSetRules, both(jevSaysNeutral)));
    expect(page).toContain('Overall');
    expect(page).toContain('All six aspects pooled');
    // Key has positive and negative only: today's rule also averages the neutral Jev says (F1 0), so it is lower by a third.
    expect(page).toMatch(/Overall 0\.\d\d 0\.\d\d 0\.\d\d/);
    expect((page.match(/ Overall /g) ?? []).length).toBe(1);
  });

  it('shows a gap of 0.00 when Jev says only classes the key has', () => {
    expect(text(createElement(LabelSetRules, both(key)))).toMatch(/Overall 1\.00 1\.00 0\.00/);
  });
});

describe('fields under the cut', () => {
  const underCut = [
    { review_id: 'r007', field: 'packaging' as const, label: 'positive' as const, probability: 0.46 },
    { review_id: 'r043', field: 'order_accuracy' as const, label: 'not_mentioned' as const, probability: 0.54 },
  ];
  const reviews = [{ id: 'r007', text: 'ก' }, { id: 'r043', text: 'ข' }];

  it('counts the hand-labelled ones apart and shows each hand label beside Jev’s', () => {
    const page = text(createElement(UnderCutFields, { cut: 0.6, underCut, reviews, hand: { r043: { order_accuracy: 'negative' as const } } }));
    expect(page).toContain('2 fields are under the cut of 0.6');
    expect(page).toContain('1 of 2 have a hand label');
    expect(page).toMatch(/Packaging positive 0\.46 none yet/);
    expect(page).toMatch(/Order accuracy not mentioned 0\.54 negative/);
  });
});

describe('labels page, from the saved files', () => {
  const page = text(createElement(LabelsPage));

  it('scores Jev beside the three simple methods, planted cases included', () => {
    expect(page).toContain('Does Jev beat the baseline?');
    expect(page).toContain('Majority class Stars only Word list Jev');
    expect(page).toMatch(/Negation Overall polarity right: .*?Jev \d of 6\./);
  });

  it('says Portion is not beaten, and that the scoring was corrected after the first results', () => {
    expect(page).toContain('Baseline not beaten in 1 of 8 tables: Portion.');
    expect(page).toContain('The scoring was corrected after the first results were seen');
  });

  it('names the pinned version and shows each of the 3 runs with the spread', () => {
    expect(page).toContain('jev-1.14.0');
    expect(page).toContain('Table Run 1 Run 2 Run 3 Spread');
    expect(page).toContain('Delivery speed 0.98 0.64 0.98 0.34');
    expect(page).toContain('Order accuracy 0.96 0.64 0.96 0.32');
  });

  it('lists every field under the cut with Jev’s top label and its probability', () => {
    expect(page).toContain('30 fields are under the cut of 0.6');
    expect(page).toMatch(/r007 .*? Packaging positive 0\.46/);
  });

  it('shows wisesight as a sanity check, not a gate, with the neutral caveat', () => {
    expect(page).toContain('Sanity check on public data, not a gate');
    expect(page).toContain('2671 messages');
    expect(page).toContain('news and ads');
    expect(page).toContain('Polarity In the data Majority class Word list Jev');
  });

  it('shows the other labellers beside Jev on wisesight, with the card’s score and Typhoon’s timing', () => {
    expect(page).toContain('Polarity In the data Majority class Word list Jev SystemOne WangchanBERTa');
    expect(page).toContain('card reports 0.645');
    expect(page).toMatch(/Typhoon 2\.5 4B .*?200 messages .*?projected/);
  });

  it('says that key labels were changed after Jev’s results were known', () => {
    expect(page).toContain('5 labels in 4 reviews of the key were changed after Jev’s results were known');
  });

  it('says the key is unchecked and which compared models are missing', () => {
    expect(page).toContain('The key is unchecked');
    expect(page).not.toMatch(/self.?relabel|kappa of/i);
    expect(page).toContain('Not compared on these reviews: a general LLM, OpenThai-SystemOne and WangchanBERTa');
  });
});
