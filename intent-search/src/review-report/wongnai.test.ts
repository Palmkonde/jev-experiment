import { describe, expect, it } from 'vitest';
import { parseWongnai, sampleWongnai } from './wongnai.ts';

// 5 stars x 100 reviews; every 5th one mentions delivery, so 100 of them could be drawn for the delivery part.
const reviews = Array.from({ length: 500 }, (_, i) => ({
  id: `wn${i}`,
  stars: (i % 5) + 1,
  text: i % 5 === 0 ? `ส่งไว review ${i}` : `อร่อย review ${i}`,
}));

describe('sampleWongnai', () => {
  it('gives the same 100 plus 50 for the same seed, with no review twice', () => {
    const sample = sampleWongnai(reviews, 28);
    expect(sampleWongnai(reviews, 28)).toEqual(sample);
    expect(sampleWongnai(reviews, 29)).not.toEqual(sample);
    expect(sample.filter((r) => r.source === 'stratified')).toHaveLength(100);
    const delivery = sample.filter((r) => r.source === 'delivery');
    expect(delivery).toHaveLength(50);
    expect(delivery.every((r) => /ส่งไว/.test(r.text))).toBe(true);
    expect(new Set(sample.map((r) => r.id)).size).toBe(150);
  });

  it('stops when a star rating has too few reviews', () => {
    expect(() => sampleWongnai(reviews.filter((r) => r.stars !== 1), 28)).toThrow(/1 star/);
  });
});

describe('parseWongnai', () => {
  it('reads the semicolon file: quoted text may hold new lines and doubled quotes', () => {
    expect(parseWongnai('"อร่อย\nมาก ""ดี""";4\n"แย่";1\n')).toEqual([
      { id: 'wn0', stars: 4, text: 'อร่อย\nมาก "ดี"' },
      { id: 'wn1', stars: 1, text: 'แย่' },
    ]);
  });
});
