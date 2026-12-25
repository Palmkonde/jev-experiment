import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Comparison, LabelSetRules, LabelsPage, PromptComparison, UnderCutFields, Verdict, WhereTheyFail } from './labelsPage.tsx';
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
  // The key has positive and negative only. This labeller says positive and neutral, never negative.
  const saysNeutral = rows((i) => (i % 2 ? 'positive' : 'neutral'));
  const overallOnly = key.map(({ review_id, overall }) => ({ review_id, overall }));
  const methods = [{ name: 'Jev', labels: saysNeutral }, { name: 'Exact', labels: key }, { name: 'Overall only', labels: overallOnly }];
  const props = {
    names: methods.map((m) => m.name),
    today: score(key, [], methods).tables,
    keyOnly: score(key, [], methods, { labelSet: 'key-only' }).tables,
  };

  it('shows every labeller’s macro-F1 under both rules, one pair of columns each', () => {
    const page = text(createElement(LabelSetRules, props));
    // Positive F1 1, negative F1 0: key-only averages those two (0.50); today's rule also averages the neutral it says, F1 0 (0.33).
    expect(page).toMatch(/Overall 0\.33 0\.50 1\.00 1\.00 1\.00 1\.00/);
    expect(page).toMatch(/All six aspects pooled 0\.33 0\.50 1\.00 1\.00 – –/);
  });

  it('shows – for the aspects of a labeller that only gives the overall polarity', () => {
    expect(text(createElement(LabelSetRules, props))).toMatch(/Taste 0\.33 0\.50 1\.00 1\.00 – –/);
  });
});

describe('where each labeller fails', () => {
  const overallOnly = (labels: typeof key) => labels.map(({ review_id, overall }) => ({ review_id, overall }));
  // A gets 2 runs right and a third that says positive everywhere; B gives the overall polarity only, right every run.
  const labellers = [
    { name: 'A', runs: [key, key, alwaysPositive] },
    { name: 'B', runs: [overallOnly(key), overallOnly(key), overallOnly(key)] },
  ];
  const page = text(createElement(WhereTheyFail, { answerKey: key, labellers }));

  it('says the set is invented and the key is ours', () => {
    expect(page).toContain('invented');
    expect(page).toContain('the key is ours');
  });

  it('counts wrong cells of run 1 by field and by case type, with – where a labeller has no cell', () => {
    expect(page).toMatch(/Overall 0 of 20 0 of 20/);
    expect(page).toMatch(/Taste 0 of 20 –/);
    expect(page).toMatch(/No planted case 0 of 140 0 of 20/);
  });

  it('counts the planted reviews whose whole-review label is right in run 1, by case type', () => {
    // B is right on both sarcastic reviews. A's run 1 says positive everywhere, so it misses the negative one.
    const planted = key.map((row, i) => ({ ...row, case_type: i < 2 ? 'sarcasm' : i === 2 ? 'slang' : 'none' })) as Labels[];
    const twoRight = text(createElement(WhereTheyFail, { answerKey: planted, labellers: [{ name: 'A', runs: [alwaysPositive, key] }, { name: 'B', runs: [key, key] }] }));
    expect(twoRight).toMatch(/Case type A B Sarcasm 1 of 2 2 of 2 Slang 0 of 1 1 of 1/);
  });

  it('counts the answers that are not the same in every run', () => {
    // A's third run changes the 10 negative reviews, in all 7 fields.
    expect(page).toMatch(/A 1\.00 1\.00 0\.33 0\.67 Taste 0\.67 70 of 140/);
    expect(page).toMatch(/B 1\.00 1\.00 1\.00 0\.00 – 0 of 20/);
  });

  it('shows macro-F1 of each run under key-only with the spread and the aspect that moved most, – for a labeller with no aspects', () => {
    expect(page).toMatch(/A 1\.00 1\.00 0\.33 0\.67 Taste 0\.67/);
    expect(page).toMatch(/B 1\.00 1\.00 1\.00 0\.00 –/);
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

  it('says the key is unchecked and that the other labellers are compared with Jev below', () => {
    expect(page).toContain('The key is unchecked');
    expect(page).not.toMatch(/self.?relabel|kappa of/i);
    expect(page).toContain('compared with Jev in the table of verdicts below');
    // Where each labeller fails: a run table row for every labeller, three runs each.
    for (const name of ['Jev', 'SystemOne', 'WangchanBERTa', 'Typhoon 2.5 4B', 'Typhoon 2.5 30B', 'd1-2B', 'Typhoon 2.5 4B, combined prompt', 'Typhoon 2.5 30B, combined prompt']) expect(page).toMatch(new RegExp(`${name} (\\d\\.\\d\\d ){3}\\d\\.\\d\\d`));
    // The saved runs of the other labellers are in the rule table: a column pair each (Jev, SystemOne, WangchanBERTa, Typhoon 4B, Typhoon 30B, d1-2B, then the 4B and 30B with the combined prompt), WangchanBERTa with no aspect scores.
    expect(page).toMatch(/Overall( \d\.\d\d){16}/);
    expect(page).toMatch(/Taste \d\.\d\d \d\.\d\d \d\.\d\d \d\.\d\d – –( \d\.\d\d){10}/);
    // The summary has a row for each of the eight labellers, with a time and cost for each.
    expect(page).toMatch(/Jev \d\.\d\d \d\.\d\d \d+ ms \$0\.12 SystemOne \d\.\d\d \d\.\d\d [\d.]+ (ms|s) \$0\.00 WangchanBERTa \d\.\d\d – [\d.]+ (ms|s) \$0\.00 Typhoon 2\.5 4B \d\.\d\d \d\.\d\d [\d.]+ (ms|s) \$0\.00 Typhoon 2\.5 30B \d\.\d\d \d\.\d\d [\d.]+ (ms|s) \$0\.00 \(free API\) d1-2B \d\.\d\d \d\.\d\d [\d.]+ (ms|s) \$0\.00 \(server cost not included\) Typhoon 2\.5 4B, combined prompt \d\.\d\d \d\.\d\d 3\.7 s \$0\.00 Typhoon 2\.5 30B, combined prompt \d\.\d\d \d\.\d\d 1\.6 s \$0\.00 \(free API\)/);
    expect(page).toMatch(/WangchanBERTa cannot say mixed/);
    // The page names a Default labeller, or says none qualifies, with the rule.
    expect(page).toMatch(/Default labeller (\S+( \S+)? is the Default labeller|No Default labeller: none qualifies)/);
    expect(page).toContain('This rule was fixed after the scores were seen');
  });

  it('says where d1-2B ran and that it was added later, and leaves it out of the public data', () => {
    expect(page).toContain('d1-2B-Q4_K_M.gguf');
    expect(page).toContain('company server with an NVIDIA T4');
    expect(page).toContain('Typhoon 2.5 30B, d1-2B and the two labellers with the combined prompt were added after the first scores were seen');
    expect(page.slice(page.indexOf('Sanity check on public data'))).not.toContain('d1-2B');
    expect(page).toContain('runs them on public data too, except Typhoon 2.5 30B, d1-2B and the two with the combined prompt');
  });

  it('compares the seven prompts with the combined prompt for both Typhoon models, from the saved runs', () => {
    const section = page.slice(page.indexOf('Seven prompts or one combined prompt'), page.indexOf('Default labeller', page.indexOf('Seven prompts or one combined prompt')));
    expect(section).toContain('All six aspects pooled 0.59 0.67 0.07 (0.01 to 0.15) clearly better');
    expect(section).toContain('All six aspects pooled 0.68 0.75 0.06 (-0.02 to 0.14) no clear difference; clearly worse at finding positive');
    expect(section).toContain('Typhoon 2.5 4B, combined prompt 3.7 s, 3.7 s, 3.7 s 0, 0, 0');
    expect(section).toContain('Typhoon 2.5 30B, combined prompt 1.6 s, 1.6 s, 1.5 s 0, 0, 0');
  });

  describe('Typhoon 2.5 30B', () => {
    const section = (from: string, to: string) => page.slice(page.indexOf(from), page.indexOf(to, page.indexOf(from)));

    it('has its place in the comparison and in the failure tables', () => {
      expect(section('Each labeller against Jev', 'Summary Quality')).toContain('Typhoon 2.5 4B Typhoon 2.5 30B d1-2B Typhoon 2.5 4B, combined prompt Typhoon 2.5 30B, combined prompt Overall');
      expect(section('By field', 'By case type')).toContain('Typhoon 2.5 4B Typhoon 2.5 30B d1-2B Typhoon 2.5 4B, combined prompt Typhoon 2.5 30B, combined prompt Overall');
      expect(section('By case type', 'Run to run')).toContain('Typhoon 2.5 4B Typhoon 2.5 30B d1-2B Typhoon 2.5 4B, combined prompt Typhoon 2.5 30B, combined prompt Negation');
    });

    it('shows how many replies were invalid in each run', () => {
      expect(page).toContain('Invalid replies of Typhoon 2.5 30B with seven prompts, out of 1,085 in each run: 1 in run 1, 1 in run 2, 2 in run 3');
    });

    it('says what differs from the 4B, beside the summary', () => {
      const note = section('Summary Quality', 'Default labeller');
      for (const part of ['the same prompts', 'hosted', 'not forced', 'network', '1.0 s in run 1, 5.0 s in run 2, 1.9 s in run 3', 'without notice']) expect(note).toContain(part);
    });

    it('says in the Default labeller section that it was added after the first scores were seen', () => {
      expect(section('Default labeller', 'Where each labeller fails')).toContain('Typhoon 2.5 30B, d1-2B and the two labellers with the combined prompt were added after the first scores were seen');
    });

    it('is not in the wisesight section', () => {
      expect(page.slice(page.indexOf('Sanity check on public data'))).not.toContain('30B');
    expect(page).toContain('runs them on public data too, except Typhoon 2.5 30B');
    });
  });
});

describe('seven prompts against the combined prompt', () => {
  const run = (medianMsPerReview: number, invalid: number) => ({ medianMsPerReview, invalid });
  const models = [
    { name: 'Small', answerKey: key, seven: { labels: alwaysPositive, runs: [run(8600, 0), run(8700, 0)] }, combined: { labels: key, runs: [run(4000, 0), run(4100, 0)] } },
    { name: 'Big', answerKey: key, seven: { labels: key, runs: [run(1000, 1), run(5000, 2)] }, combined: { labels: key, runs: [run(1500, 7), run(900, 0)] } },
  ];
  const page = text(createElement(PromptComparison, { models }));

  it('gives, for each model and table, both scores and the paired difference from the seven prompts', () => {
    // Always positive scores 0.33 on a half-and-half key; the combined prompt is exact, so it is up by 0.67.
    expect(page).toMatch(/Small Seven prompts Combined prompt Difference \(95% interval\) Result Overall 0\.33 1\.00 0\.67 \(0\.\d\d to 0\.\d\d\) clearly better/);
    expect(page).toMatch(/Big Seven prompts .*? Overall 1\.00 1\.00 0\.00 \(0\.00 to 0\.00\) no clear difference/);
    expect(page.match(/All six aspects pooled/g)).toHaveLength(2);
  });

  it('shows the time per review and the invalid replies of every run', () => {
    expect(page).toContain('Small, seven prompts 8.6 s, 8.7 s 0, 0');
    expect(page).toContain('Small, combined prompt 4.0 s, 4.1 s 0, 0');
    expect(page).toContain('Big, combined prompt 1.5 s, 900 ms 7, 0');
  });
});

describe('comparison with Jev', () => {
  const overallOnly = (labels: typeof key) => labels.map(({ review_id, overall }) => ({ review_id, overall }));
  // Jev is exact. "Worse" says positive everywhere. "Same" copies Jev. "Classifier" gives the overall polarity only, exact.
  const methods = [{ name: 'Jev', labels: key }, { name: 'Worse', labels: alwaysPositive }, { name: 'Same', labels: key }, { name: 'Classifier', labels: overallOnly(key) }];
  const { tables } = score(key, [{ name: 'Word list', labels: alwaysPositive }], methods, { jev: 'Jev', labelSet: 'key-only' });
  const speed = { Jev: {}, Worse: { medianMs: 2100, costPerReview: 0 }, Same: { medianMs: 30, costPerReview: 0.00002 }, Classifier: { medianMs: 8600, costPerReview: 0 } };
  const page = text(createElement(Comparison, { tables, speed }));

  it('gives each labeller a verdict against Jev in every table, with "no clear difference" and never "tie"', () => {
    expect(page).toMatch(/Overall 1\.00 Word list 0\.33 -0\.67 \(-0\.\d\d to -0\.\d\d\) clearly worse; clearly worse at finding negative 0\.00 \(0\.00 to 0\.00\) no clear difference 0\.00 \(0\.00 to 0\.00\) no clear difference/);
    expect(page).toMatch(/Taste 1\.00 Word list 0\.33 -0\.67 .* clearly worse .* no clear difference –/);
    expect(page).not.toMatch(/\btie\b/i);
  });

  it('footnotes the overall score of a labeller that cannot say mixed, on the reviews whose key is not mixed', () => {
    expect(page).toMatch(/Classifier cannot say mixed.*20 reviews.*1\.00/);
  });

  it('ends in a summary of quality, median time and cost per 1,000 reviews, saying local hardware is left out', () => {
    expect(page).toMatch(/Worse 0\.33 0\.33 2\.1 s \$0\.00/);
    expect(page).toMatch(/Same 1\.00 1\.00 30 ms \$0\.02/);
    expect(page).toMatch(/Jev 1\.00 1\.00 not measured not measured/);
    expect(page).toContain('Local hardware is not counted');
  });
});
