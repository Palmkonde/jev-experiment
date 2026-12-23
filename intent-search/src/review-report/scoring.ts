// How a labeller is scored against the answer key (spec #3, sections 4.3 and 4.4). It knows no method: give it labels.

import { ASPECTS, NOT_MENTIONED, POLARITIES } from '../lib/constants.ts';
import { seededRandom } from '../lib/random.ts';
import type { Aspect, Field, Label, Polarity } from '../lib/types.ts';

// Fixed before any model runs (spec 4.4).
const RESAMPLES = 2000;
const SEED = 1;

// A key row, or one method's labels for one review: `overall`, and each aspect's polarity or not_mentioned.
// A method may give no aspects (stars only). Only key rows have a case_type.
// 'invalid' is a reply that was none of the allowed answers. It is wrong whatever the key says.
export type Labels = { review_id: string; overall: Polarity | 'invalid'; case_type?: string } & Partial<Record<Aspect, Label | 'invalid'>>;
export type Method = { name: string; labels: Labels[] };

const f1 = (tp: number, predicted: number, support: number) => (tp ? (2 * tp) / (predicted + support) : 0);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / (values.length || 1);
// scikit-learn's macro-F1: the mean over the classes that the key or the method has in the sample counted.
// With 'key-only', only the classes in the key; a class the key has and the method never says still counts as 0.
type LabelSet = 'key-or-predicted' | 'key-only';
const macroF1Of = (counts: { f1: number; predicted: number; support: number }[], labelSet: LabelSet) =>
  mean(counts.filter((c) => c.support || (labelSet === 'key-or-predicted' && c.predicted)).map((c) => c.f1));

// One table for the overall polarity, one per aspect, and one that pools the cells of all six.
const TABLES: [Field | 'pooled', readonly Field[]][] = [['overall', ['overall']], ...ASPECTS.map((a): [Aspect, Aspect[]] => [a, [a]]), ['pooled', ASPECTS]];

// The method's rows in the key's order.
function aligned(key: Labels[], { name, labels }: Method) {
  const byId = new Map(labels.map((r) => [r.review_id, r]));
  return key.map(({ review_id }) => {
    const row = byId.get(review_id);
    if (!row) throw new Error(`${name} has no labels for ${review_id}`);
    return row;
  });
}

// False when the method gives none of these fields (stars only has no aspects). Some but not all is a broken file.
function answers(rows: Labels[], fields: readonly Field[], name: string) {
  const given = rows.flatMap((r) => fields.map((f) => r[f] !== undefined));
  if (given.every(Boolean)) return true;
  if (given.some(Boolean)) throw new Error(`${name} labels ${fields.join(', ')} for some reviews only`);
  return false;
}

// Floors are the baseline. Each compared method also gets a verdict: whether it beats the strongest floor of the table.
// With `jev` naming one compared method, every other compared method also gets `vsJev`: the same verdict, paired against Jev.
export function score(key: Labels[], floors: Method[], compared: Method[] = [], { jev, labelSet = 'key-or-predicted' }: { jev?: string; labelSet?: LabelSet } = {}) {
  const methods = [...floors.map((m) => ({ ...m, floor: true })), ...compared.map((m) => ({ ...m, floor: false }))].map((m) => ({
    name: m.name,
    floor: m.floor,
    rows: aligned(key, m),
  }));

  // Each draw re-draws whole reviews, not cells. Every table and method shares the draws, so differences are paired.
  const random = seededRandom(SEED);
  const everyReview = key.map((_, i) => i);
  const draws = Array.from({ length: RESAMPLES }, () => everyReview.map(() => Math.floor(random() * key.length)));

  const tables = TABLES.map(([field, fields]) => {
    const keyLabels = key.flatMap((row) => fields.map((f) => row[f]!));

    const scored = methods.filter((m) => answers(m.rows, fields, m.name)).map(({ name, floor, rows }) => {
      // Each review's [right, said, in the key] counts for each class.
      const perReview = key.map((row, i) =>
        POLARITIES.map((label) => {
          // Polarity is scored only where the key says the aspect is mentioned (SemEval): a method that misses the mention is wrong there.
          const cells = fields.filter((f) => row[f] !== NOT_MENTIONED);
          const said = cells.filter((f) => rows[i]![f] === label);
          return [said.filter((f) => row[f] === label).length, said.length, cells.filter((f) => row[f] === label).length] as const;
        }),
      );
      const count = (reviews: number[]) =>
        POLARITIES.map((label, c) => {
          let tp = 0, predicted = 0, support = 0;
          for (const i of reviews) {
            const [right, said, inKey] = perReview[i]![c]!;
            tp += right;
            predicted += said;
            support += inKey;
          }
          return { label, f1: f1(tp, predicted, support), tp, predicted, support };
        });
      const byClass = count(everyReview);
      // The footnote for a labeller that answers the overall field only (it cannot say mixed): the reviews whose key is not mixed.
      const unmixed = everyReview.filter((i) => key[i]!.overall !== 'mixed');
      const threeClass = field === 'overall' && !floor && !answers(rows, ASPECTS, name) ? { reviews: unmixed.length, macroF1: macroF1Of(count(unmixed), labelSet) } : undefined;
      const samples = draws.map((draw) => {
        const counts = count(draw);
        // A draw with none of a class has no recall for it.
        return { macroF1: macroF1Of(counts, labelSet), recall: counts.map((c) => c.tp / c.support) };
      });
      return {
        name,
        floor,
        classes: byClass,
        macroF1: macroF1Of(byClass, labelSet),
        ...interval(samples.map((s) => s.macroF1)),
        mention: field === 'overall' ? null : mention(key, rows, fields),
        ...(threeClass && { threeClass }),
        samples,
      };
    });

    // The table's rows: every polarity that the key or any of its methods has.
    const shown = POLARITIES.map((_, c) => scored.some((m) => m.classes[c]!.predicted || m.classes[c]!.support));
    const strongest = scored.filter((m) => m.floor).sort((a, b) => b.macroF1 - a.macroF1)[0];
    const jevScored = scored.find((m) => !m.floor && m.name === jev);
    const verdict = (samples: (typeof scored)[number]['samples'], base: (typeof scored)[number]) => {
      const difference = interval(samples.map((s, d) => s.macroF1 - base.samples[d]!.macroF1));
      const worseRecall = POLARITIES.filter((_, c) => interval(samples.map((s, d) => s.recall[c]! - base.samples[d]!.recall[c]!)).high < 0);
      // The interval alone decides `outcome`; `beats` also needs that no class is clearly worse.
      const outcome = difference.low > 0 ? 'clearly better' : difference.high < 0 ? 'clearly worse' : 'no clear difference';
      return { against: base.name, ...difference, outcome, worseRecall, beats: difference.low > 0 && worseRecall.length === 0 };
    };
    return {
      field,
      cells: keyLabels.filter((l) => l !== NOT_MENTIONED).length,
      strongestFloor: strongest?.name ?? null,
      methods: scored.map(({ samples, classes, ...m }) => ({
        ...m,
        classes: classes.filter((_, c) => shown[c]),
        verdict: m.floor || !strongest ? null : verdict(samples, strongest),
        ...(jevScored && !m.floor && m.name !== jev && { vsJev: verdict(samples, jevScored) }),
      })),
    };
  });
  return { tables };
}

// The 95% percentile interval, leaving out draws where the value does not exist (NaN).
function interval(values: number[]) {
  const sorted = values.filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
  return { low: sorted[Math.floor(0.025 * sorted.length)]!, high: sorted[Math.ceil(0.975 * sorted.length) - 1]! };
}

// Whether the aspect is mentioned at all, whatever its polarity. An invalid reply counts as said but never as right, so it is wrong either way.
function mention(key: Labels[], rows: Labels[], fields: readonly Field[]) {
  const says = (r: Labels, f: Field) => r[f] !== NOT_MENTIONED;
  const pairs = key.flatMap((row, i) => fields.map((f) => [says(row, f), says(rows[i]!, f), rows[i]![f] !== 'invalid'] as const));
  const tp = pairs.filter(([inKey, said, valid]) => inKey && said && valid).length;
  const predicted = pairs.filter(([, said]) => said).length;
  const support = pairs.filter(([inKey]) => inKey).length;
  return { f1: f1(tp, predicted, support), tp, predicted, support };
}
