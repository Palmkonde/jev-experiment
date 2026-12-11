import { readFileSync } from 'node:fs';
import { describe, expect, inject, it } from 'vitest';
import { majorityLabels, starsLabels, wordListFloor, wordListLabels } from './floors.ts';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('majority class', () => {
  it('gives every review the most common label of each field of the key', () => {
    const row = (review_id, overall, taste, price) => ({
      review_id, overall, taste, price,
      delivery_speed: 'not_mentioned' as const, packaging: 'not_mentioned' as const, portion: 'not_mentioned' as const, order_accuracy: 'not_mentioned' as const, case_type: 'none',
    });
    const labels = majorityLabels([row('a', 'negative', 'positive', 'not_mentioned'), row('b', 'positive', 'positive', 'not_mentioned'), row('c', 'positive', 'not_mentioned', 'negative')]);
    expect(labels.map((r) => r.review_id)).toEqual(['a', 'b', 'c']);
    expect(labels[0]).toEqual({
      review_id: 'a', overall: 'positive', taste: 'positive', price: 'not_mentioned',
      delivery_speed: 'not_mentioned', packaging: 'not_mentioned', portion: 'not_mentioned', order_accuracy: 'not_mentioned',
    });
    expect(labels[2]).toEqual({ ...labels[0], review_id: 'c' });
  });
});

describe('stars only', () => {
  it('reads 1 to 2 stars as negative, 3 as neutral, 4 to 5 as positive, and no aspects', () => {
    expect(starsLabels([1, 2, 3, 4, 5].map((stars) => ({ id: `s${stars}`, stars })))).toEqual([
      { review_id: 's1', overall: 'negative' },
      { review_id: 's2', overall: 'negative' },
      { review_id: 's3', overall: 'neutral' },
      { review_id: 's4', overall: 'positive' },
      { review_id: 's5', overall: 'positive' },
    ]);
  });
});

describe('Thai word list', () => {
  const list = {
    windows: { aspect: 4, negation: 2 },
    negation: ['ไม่'],
    positive: ['ดี', 'อร่อย'],
    negative: ['แย่', 'ช้า'],
    aspects: { taste: ['รสชาติ', 'อร่อย'], delivery_speed: ['ส่ง'], packaging: ['กล่อง'], price: ['ราคา'], portion: ['ปริมาณ'], order_accuracy: ['ครบถ้วน'] },
  };
  // Words are given already split, as the tokenizer server returns them. `_` stands for any word the list does not hold.
  const label = (words) => wordListLabels(words.split(' '), list);
  const nothing = { taste: 'not_mentioned', delivery_speed: 'not_mentioned', packaging: 'not_mentioned', price: 'not_mentioned', portion: 'not_mentioned', order_accuracy: 'not_mentioned' };

  it('says neutral overall and no aspect mentioned when no word of the list appears', () => {
    expect(label('_ _ _')).toEqual({ overall: 'neutral', ...nothing });
  });

  it('mentions an aspect when one of its words appears, neutral with no polarity word', () => {
    expect(label('_ ราคา _')).toEqual({ overall: 'neutral', ...nothing, price: 'neutral' });
  });

  it('takes an aspect polarity from the polarity words within 4 words on either side', () => {
    expect(label('ราคา _ _ _ ดี').price).toBe('positive');
    expect(label('ดี _ _ _ ราคา').price).toBe('positive');
    expect(label('ราคา _ _ _ _ ดี').price).toBe('neutral');
    expect(label('ดี ราคา แย่').price).toBe('mixed');
  });

  it('takes the overall polarity from every polarity word in the text', () => {
    expect(label('ดี _ _').overall).toBe('positive');
    expect(label('แย่ _ _').overall).toBe('negative');
    expect(label('ดี _ _ _ _ _ _ _ แย่').overall).toBe('mixed');
  });

  it('flips a polarity word within 2 words after a negation word', () => {
    expect(label('ไม่ ดี').overall).toBe('negative');
    expect(label('ไม่ _ แย่').overall).toBe('positive');
    expect(label('ไม่ _ _ ดี').overall).toBe('positive');
    expect(label('ดี ไม่').overall).toBe('positive');
    expect(label('ส่ง ไม่ ช้า').delivery_speed).toBe('positive');
  });

  it('lets one word be both an aspect word and a polarity word', () => {
    expect(label('อร่อย')).toEqual({ ...nothing, overall: 'positive', taste: 'positive' });
  });

  it('finds a list word that the tokenizer cut into pieces', () => {
    expect(label('ครบ ถ้วน ดี').order_accuracy).toBe('positive');
  });

  it('does not count spaces as words', () => {
    expect(wordListLabels(['ราคา', ' ', '_', ' ', '_', ' ', '_', ' ', 'ดี'], list).price).toBe('positive');
  });
});

describe('saved word-list labels', () => {
  it('are what the word list gives for the reviews now', async () => {
    const reviews = read('seed/reviews.jsonl').trim().split('\n').map((line) => JSON.parse(line));
    const list = JSON.parse(read('review-sentiment/word-list.json'));
    const saved = JSON.parse(read('review-sentiment/word-list-labels.json'));
    expect(saved, 'stale: run node review-sentiment/baseline.js').toEqual(await wordListFloor(reviews, inject('tokenizerUrl'), list));
  });
});
