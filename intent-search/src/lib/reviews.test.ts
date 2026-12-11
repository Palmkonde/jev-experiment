import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rebuildDb } from '../server/db.ts';
import { reviews } from './reviews.ts';

const db = rebuildDb(':memory:');
const patterns = JSON.parse(readFileSync(new URL('../../seed/patterns.json', import.meta.url), 'utf8'));
const restaurantIds = db.prepare('SELECT id FROM restaurant').all().map((r) => r.id as string);

// Every flag shown on a reviewer's cards, over every restaurant.
const flagsOf = (reviewerId: string, database = db) => {
  const ids = new Set(database.prepare('SELECT id FROM review WHERE reviewer_id = ?').all(reviewerId).map((r) => r.id));
  return restaurantIds.flatMap((id) => reviews(database, id).reviews).filter((r) => ids.has(r.id)).map((r) => r.reviewer.flag);
};

describe('reviews request', () => {
  it('returns the reviews newest first, each with its reviewer line, and the average, count and count per star', () => {
    expect(reviews(db, 'bua-loy')).toEqual({
      reviews: [
        {
          id: 'r147',
          stars: 4,
          text: 'ทับทิมกรอบหวานเย็นชื่นใจ น้ำแข็งแยกถุงมาให้ ราคาไม่แพง ไรเดอร์ใจดีช่วยถือขึ้นตึกด้วย',
          posted_on: '2026-10-30',
          reviewer: { name: 'ครูเล็ก', reviewCount: 5, averageStars: 2.8, flag: null },
        },
        {
          id: 'r146',
          stars: 3,
          text: 'สั่งบัวลอยไข่หวานสามถ้วยไปฝากคนที่บ้าน มาส่งช่วงบ่าย',
          posted_on: '2026-08-05',
          reviewer: { name: 'นัทตี้', reviewCount: 5, averageStars: 4.2, flag: null },
        },
        {
          id: 'r145',
          stars: 5,
          text: 'บัวลอยนุ่มหนึบ กะทิหอมมันมาก',
          posted_on: '2026-05-20',
          reviewer: { name: 'อาร์ม สายแซ่บ', reviewCount: 10, averageStars: 5, flag: 5 },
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
