// The baseline's three methods (spec #3, section 4.1). Each returns labels that scoring.ts reads.
import { ASPECTS, FIELDS, NOT_MENTIONED } from '../lib/constants.ts';
import { tokenize } from '../lib/split.ts';
import type { Aspect, Field, Label, Polarity } from '../lib/types.ts';
import type { Labels } from './scoring.ts';

export function majorityLabels(key: Labels[]): Labels[] {
  const most = (field: Field) => {
    const counts = new Map<Labels[Field], number>();
    for (const r of key) counts.set(r[field]!, (counts.get(r[field]!) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
  };
  const labels = Object.fromEntries(FIELDS.map((f) => [f, most(f)]));
  return key.map(({ review_id }) => ({ review_id, ...labels }) as Labels);
}

export const starsLabels = (reviews: { id: string; stars: number }[]): Labels[] =>
  reviews.map(({ id, stars }) => ({ review_id: id, overall: stars <= 2 ? 'negative' : stars === 3 ? 'neutral' : 'positive' }));

// review-sentiment/word-list.json. A window is how many words apart two words may be.
export type WordList = {
  windows: { aspect: number; negation: number };
  negation: string[];
  positive: string[];
  negative: string[];
  aspects: Record<string, string[]>;
};

// The list's words in the text, the longest at each place, with the places of their first and last piece:
// the tokenizer may cut one list word into several.
function listedWords(words: string[], listed: string[]) {
  const longest = Math.max(...listed.map((w) => w.length));
  const found: { word: string; start: number; end: number }[] = [];
  for (let start = 0; start < words.length; start++) {
    let joined = '';
    let match: (typeof found)[number] | null = null;
    for (let end = start; end < words.length && joined.length < longest; end++) {
      joined += words[end];
      if (listed.includes(joined)) match = { word: joined, start, end };
    }
    if (!match) continue;
    found.push(match);
    start = match.end;
  }
  return found;
}

const polarity = (signs: boolean[]): Polarity =>
  signs.includes(true) ? (signs.includes(false) ? 'mixed' : 'positive') : signs.includes(false) ? 'negative' : 'neutral';

// words: one text as the tokenizer server splits it. No sarcasm handling and no training: its failures are reported, not fixed.
export function wordListLabels(words: string[], list: WordList): { overall: Polarity } & Partial<Record<Aspect, Label>> {
  const { windows, negation, positive, negative, aspects } = list;
  const found = listedWords(
    words.filter((w) => w.trim()),
    [...negation, ...positive, ...negative, ...Object.values(aspects).flat()],
  );
  const negations = found.filter((f) => negation.includes(f.word));
  // true is positive, false negative; a negation word shortly before flips it.
  const opinions = found
    .filter((f) => positive.includes(f.word) || negative.includes(f.word))
    .map((f) => ({ ...f, good: positive.includes(f.word) !== negations.some((n) => f.start > n.end && f.start - n.end <= windows.negation) }));

  return {
    overall: polarity(opinions.map((o) => o.good)),
    ...Object.fromEntries(
      ASPECTS.map((aspect) => {
        const named = found.filter((f) => aspects[aspect]!.includes(f.word));
        const near = opinions.filter((o) => named.some((a) => Math.max(o.start - a.end, a.start - o.end) <= windows.aspect));
        return [aspect, named.length ? polarity(near.map((o) => o.good)) : NOT_MENTIONED];
      }),
    ),
  };
}

export async function wordListFloor(reviews: { id: string; text: string }[], tokenizerUrl: string, list: WordList) {
  const labels: Labels[] = [];
  for (const { id, text } of reviews) labels.push({ review_id: id, ...wordListLabels(await tokenize(text, tokenizerUrl), list) });
  return labels;
}
