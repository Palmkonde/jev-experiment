import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rebuildDb } from '../server/db.ts';
import { reviews } from './reviews.ts';

const db = rebuildDb(':memory:');
const patterns = JSON.parse(readFileSync(new URL('../../seed/patterns.json', import.meta.url), 'utf8'));
const restaurantIds = db.prepare('SELECT id FROM restaurant').all().map((r) => r.id as string);

// A copy of the seed with these labels as review-labels.json, or with no labels file. The same for hand labels.
function seedWith(labelsFile?: unknown, handFile?: unknown) {
  const dir = mkdtempSync(join(tmpdir(), 'seed-'));
  for (const file of ['restaurants.jsonl', 'reviews.jsonl', 'reviewers.jsonl']) copyFileSync(new URL(`../../seed/${file}`, import.meta.url), join(dir, file));
  if (labelsFile) writeFileSync(join(dir, 'review-labels.json'), JSON.stringify(labelsFile));
  if (handFile) writeFileSync(join(dir, 'review-hand-labels.json'), JSON.stringify(handFile));
  return dir;
}

const ids: string[] = db.prepare('SELECT id FROM review ORDER BY id').all().map((r) => r.id as string);
const aspects = ['taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy'];
// Every review neutral with no aspect, but r147, which is positive and speaks about taste and price.
const cannedLabels = () => {
  const unmentioned = Object.fromEntries(aspects.map((a) => [a, 'not_mentioned']));
  return {
    labels: ids.map((id): Record<string, string> => ({
      review_id: id,
      overall: 'neutral',
      ...unmentioned,
      ...(id === 'r147' && { overall: 'positive', taste: 'positive', price: 'mixed' }),
    })),
    probabilities: ids.map((id): Record<string, string | number> => ({ review_id: id, ...Object.fromEntries(['overall', ...aspects].map((f) => [f, 0.9])) })),
  };
};

// Every flag shown on a reviewer's cards, over every restaurant.
const flagsOf = (reviewerId: string, database = db) => {
  const ids = new Set(database.prepare('SELECT id FROM review WHERE reviewer_id = ?').all(reviewerId).map((r) => r.id));
  return restaurantIds.flatMap((id) => reviews(database, id).reviews).filter((r) => ids.has(r.id)).map((r) => r.reviewer.flag);
};

describe('reviews request', () => {
  it('returns the reviews newest first, each with its reviewer line, and the average, count and count per star', () => {
    expect(reviews(rebuildDb(':memory:', seedWith()), 'bua-loy')).toEqual({
      reviews: [
        {
          id: 'r147',
          stars: 4,
          text: 'ทับทิมกรอบหวานเย็นชื่นใจ น้ำแข็งแยกถุงมาให้ ราคาไม่แพง',
          posted_on: '2026-10-30',
          reviewer: { name: 'ครูเล็ก', reviewCount: 5, averageStars: 2.8, flag: null },
          overall: null,
          aspects: {},
          byHand: false,
        },
        {
          id: 'r146',
          stars: 3,
          text: 'สั่งบัวลอยไข่หวานสามถ้วยไปฝากคนที่บ้าน มาส่งช่วงบ่าย',
          posted_on: '2026-08-05',
          reviewer: { name: 'นัทตี้', reviewCount: 5, averageStars: 4.2, flag: null },
          overall: null,
          aspects: {},
          byHand: false,
        },
        {
          id: 'r145',
          stars: 5,
          text: 'บัวลอยนุ่มหนึบ กะทิหอมมันมาก',
          posted_on: '2026-05-20',
          reviewer: { name: 'อาร์ม สายแซ่บ', reviewCount: 10, averageStars: 5, flag: 5 },
          overall: null,
          aspects: {},
          byHand: false,
        },
      ],
      averageStars: 4,
      reviewCount: 3,
      starCounts: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 1 },
    });
  });

  it('orders reviews of the same date by id', () => {
    const tied = rebuildDb(':memory:');
    tied.exec("UPDATE review SET posted_on = '2026-01-01' WHERE restaurant_id = 'bua-loy'");
    expect(reviews(tied, 'bua-loy').reviews.map((r) => r.id)).toEqual(['r145', 'r146', 'r147']);
  });

  it('keeps every review in the plain average, flagged reviewers included', () => {
    expect(reviews(db, patterns.really_bad.restaurant_id)).toMatchObject({ averageStars: 1.375, reviewCount: 8, starCounts: { 1: 5, 2: 3, 3: 0, 4: 0, 5: 0 } });
    expect(reviews(db, patterns.split.restaurant_id)).toMatchObject({ averageStars: 3, starCounts: { 1: 4, 2: 0, 3: 0, 4: 0, 5: 4 } });
  });

  it('returns no average for a restaurant with no reviews', () => {
    const empty = rebuildDb(':memory:');
    empty.exec("DELETE FROM review WHERE restaurant_id = 'bua-loy'");
    expect(reviews(empty, 'bua-loy')).toEqual({ reviews: [], averageStars: null, reviewCount: 0, starCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  });

  it.each(['no-such-restaurant', ''])('rejects the unknown restaurant "%s"', (id) => {
    expect(() => reviews(db, id)).toThrow(`Unknown restaurant "${id}"`);
  });
});

describe('Reviewer flag', () => {
  it('marks every review of the serial 1-star and 5-star reviewers with their star', () => {
    expect(flagsOf(patterns.serial_one_star.reviewer_id)).toEqual(Array(10).fill(1));
    expect(flagsOf(patterns.serial_five_star.reviewer_id)).toEqual(Array(10).fill(5));
  });

  it('does not mark the boosted reviewers, who have too few reviews, or the mildly harsh one, whose 2 stars are not extreme', () => {
    for (const id of patterns.boosted.reviewer_ids) expect(flagsOf(id), id).toEqual([null]);
    expect(flagsOf(patterns.mildly_harsh.reviewer_id)).toEqual(Array(10).fill(null));
  });

  it('needs 5 reviews, and is worked out from the reviews at request time', () => {
    const fewer = rebuildDb(':memory:');
    const id = patterns.serial_one_star.reviewer_id;
    const keepNewest = (n: number) =>
      fewer.prepare('DELETE FROM review WHERE reviewer_id = ? AND id NOT IN (SELECT id FROM review WHERE reviewer_id = ? ORDER BY id DESC LIMIT ?)').run(id, id, n);
    keepNewest(5);
    expect(flagsOf(id, fewer)).toEqual(Array(5).fill(1));
    keepNewest(4);
    expect(flagsOf(id, fewer)).toEqual(Array(4).fill(null));
  });
});

describe('saved labels', () => {
  it('returns the overall polarity and the mentioned aspects only, none of them by hand', () => {
    const [newest, older] = reviews(rebuildDb(':memory:', seedWith(cannedLabels())), 'bua-loy').reviews;
    expect(newest).toMatchObject({ id: 'r147', overall: { label: 'positive', byHand: false } });
    expect(newest!.aspects).toStrictEqual({ taste: { label: 'positive', byHand: false }, price: { label: 'mixed', byHand: false } });
    expect(older).toMatchObject({ overall: { label: 'neutral', byHand: false }, aspects: {} });
  });

  it('keeps one row per review and field, with its probability', () => {
    const labelled = rebuildDb(':memory:', seedWith(cannedLabels()));
    expect(labelled.prepare('SELECT COUNT(*) AS n FROM review_label').get()).toEqual({ n: 155 * 7 });
    expect(labelled.prepare("SELECT label, probability FROM review_label WHERE review_id = 'r147' AND field = 'price'").get()).toEqual({ label: 'mixed', probability: 0.9 });
  });

  it('rebuilds a database file that already holds labels', () => {
    const dir = seedWith(cannedLabels());
    rebuildDb(join(dir, 'intent.db'), dir).close();
    rebuildDb(join(dir, 'intent.db'), dir).close();
    rmSync(dir, { recursive: true });
  });

  it.each<[string, (file: ReturnType<typeof cannedLabels>) => void, string]>([
    ['misses a review', (f) => void f.labels.pop(), 'overall label for r155'],
    ['misses a field', (f) => void delete f.labels[0]!.order_accuracy, 'order_accuracy label for r001'],
    ['misses a probability', (f) => void delete f.probabilities[0]!.taste, 'taste label for r001'],
    ['has a polarity that does not exist', (f) => void (f.labels[0]!.price = 'great'), 'price label for r001'],
    ['says the overall polarity is not mentioned', (f) => void (f.labels[0]!.overall = 'not_mentioned'), 'overall label for r001'],
    ['names a review that does not exist', (f) => void f.labels.push({ ...f.labels[0]!, review_id: 'r999' }), 'r999'],
  ])('stops the rebuild, naming the job to re-run, when the file %s', (_, spoil, named) => {
    const file = cannedLabels();
    spoil(file);
    expect(() => rebuildDb(':memory:', seedWith(file))).toThrow(new RegExp(`${named}.*node review-sentiment/label.js`));
  });
});

describe('hand labels', () => {
  const at = (hand: unknown) => reviews(rebuildDb(':memory:', seedWith(cannedLabels(), hand)), 'bua-loy').reviews;

  it('are shown in place of the labeller’s, by hand, and leave the other fields and reviews alone', () => {
    const [newest, older] = at({ r147: { overall: 'mixed', portion: 'negative' } });
    expect(newest).toMatchObject({ byHand: true, overall: { label: 'mixed', byHand: true } });
    expect(newest!.aspects).toStrictEqual({
      taste: { label: 'positive', byHand: false },
      price: { label: 'mixed', byHand: false },
      portion: { label: 'negative', byHand: true },
    });
    expect(older).toMatchObject({ byHand: false, overall: { label: 'neutral', byHand: false } });
  });

  it('mark the review even when the only one says the aspect is not mentioned', () => {
    const [newest] = at({ r147: { price: 'not_mentioned' } });
    expect(newest!.byHand).toBe(true);
    expect(newest!.aspects).toStrictEqual({ taste: { label: 'positive', byHand: false } });
  });

  it('go when their review is deleted', () => {
    const db = rebuildDb(':memory:', seedWith(cannedLabels(), { r147: { price: 'negative' } }));
    db.exec("DELETE FROM review WHERE id = 'r147'");
    expect(db.prepare('SELECT COUNT(*) AS n FROM review_hand_label').get()).toEqual({ n: 0 });
  });

  it('never change the labeller’s saved label', () => {
    const db = rebuildDb(':memory:', seedWith(cannedLabels(), { r147: { price: 'negative' } }));
    expect(db.prepare("SELECT label FROM review_label WHERE review_id = 'r147' AND field = 'price'").get()).toEqual({ label: 'mixed' });
  });

  it.each<[string, unknown, string]>([
    ['a review that does not exist', { r999: { overall: 'neutral' } }, 'r999'],
    ['a field that does not exist', { r147: { rider: 'negative' } }, 'r147 rider'],
    ['a polarity that does not exist', { r147: { price: 'great' } }, 'r147 price'],
    ['an overall polarity of not mentioned', { r147: { overall: 'not_mentioned' } }, 'r147 overall'],
  ])('stop the rebuild when one names %s', (_, hand, named) => {
    expect(() => rebuildDb(':memory:', seedWith(cannedLabels(), hand))).toThrow(new RegExp(`review-hand-labels.json.*${named}`));
  });
});

describe('review seed loading', () => {
  it('rebuilds an existing database file from the seed again', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reviews-'));
    rebuildDb(join(dir, 'intent.db')).close();
    const again = rebuildDb(join(dir, 'intent.db'));
    expect(again.prepare('SELECT COUNT(*) AS n FROM review').get()).toEqual({ n: 155 });
    expect(again.prepare('SELECT COUNT(*) AS n FROM reviewer').get()).toEqual({ n: 32 });
    again.close();
    rmSync(dir, { recursive: true });
  });

  it.each(['reviews.jsonl', 'reviewers.jsonl'])('stops with an error that names %s when it is missing', (missing) => {
    const dir = mkdtempSync(join(tmpdir(), 'seed-'));
    for (const file of ['restaurants.jsonl', 'reviews.jsonl', 'reviewers.jsonl']) {
      if (file !== missing) copyFileSync(new URL(`../../seed/${file}`, import.meta.url), join(dir, file));
    }
    expect(() => rebuildDb(':memory:', dir)).toThrow(missing);
    rmSync(dir, { recursive: true });
  });
});
