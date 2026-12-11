import { describe, expect, it } from 'vitest';
import { aspectChips, disagrees, polarityText } from './chips.ts';

const by = (label: any) => ({ label, byHand: false });

describe('review chips', () => {
  it.each<[any, string]>([
    ['positive', '＋ ดี'],
    ['negative', '－ แย่'],
    ['neutral', '○ กลางๆ'],
    ['mixed', '± ผสม'],
  ])('writes the %s polarity as a sign and a word', (polarity, text) => {
    expect(polarityText(polarity)).toBe(text);
  });

  it('gives one chip per mentioned aspect, its Thai name and sign, in the fixed aspect order', () => {
    expect(aspectChips({ order_accuracy: by('negative'), taste: by('positive'), price: by('mixed'), portion: by('neutral') })).toEqual([
      { aspect: 'taste', polarity: 'positive', text: 'รสชาติ ＋' },
      { aspect: 'price', polarity: 'mixed', text: 'ราคา ±' },
      { aspect: 'portion', polarity: 'neutral', text: 'ปริมาณ ○' },
      { aspect: 'order_accuracy', polarity: 'negative', text: 'ความถูกต้องของออเดอร์ －' },
    ]);
    expect(aspectChips({ delivery_speed: by('positive'), packaging: by('negative') }).map((c) => c.text)).toEqual(['ความเร็วในการส่ง ＋', 'บรรจุภัณฑ์ －']);
    expect(aspectChips({})).toEqual([]);
  });

  it('says stars and text disagree for 4 or 5 stars with negative text, and 1 or 2 stars with positive text', () => {
    const disagreeing = ([1, 2, 3, 4, 5] as const).flatMap((stars) =>
      (['positive', 'neutral', 'negative', 'mixed'] as const).filter((p) => disagrees(stars, by(p))).map((p) => `${stars} ${p}`),
    );
    expect(disagreeing).toEqual(['1 positive', '2 positive', '4 negative', '5 negative']);
    expect(disagrees(1, null)).toBe(false);
  });
});
