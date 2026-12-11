import type { DatabaseSync } from 'node:sqlite';
import { MIN_REVIEWS_FOR_FLAG } from './constants.ts';
import type { RatingSummary, ReviewsReply, Stars } from './types.ts';

type Row = { id: string; stars: Stars; text: string; posted_on: string; name: string; review_count: number; average_stars: number; lowest: number; highest: number };

// reviews(db, restaurantId) -> ReviewsReply, newest first, ties by id. Throws on an unknown restaurant.
export function reviews(db: DatabaseSync, restaurantId: string): ReviewsReply {
  if (!db.prepare('SELECT 1 FROM restaurant WHERE id = ?').get(restaurantId)) throw new Error(`Unknown restaurant "${restaurantId}"`);
  // `theirs` is every review by the same reviewer, at any restaurant.
  const rows = db
    .prepare(
      `SELECT v.id, v.stars, v.text, v.posted_on, u.name,
        COUNT(*) AS review_count, AVG(theirs.stars) AS average_stars, MIN(theirs.stars) AS lowest, MAX(theirs.stars) AS highest
      FROM review v JOIN reviewer u ON u.id = v.reviewer_id JOIN review theirs ON theirs.reviewer_id = v.reviewer_id
      WHERE v.restaurant_id = ? GROUP BY v.id ORDER BY v.posted_on DESC, v.id`,
    )
    .all(restaurantId) as Row[];
  const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of rows) starCounts[r.stars]++;
  return {
    reviews: rows.map((r) => ({
      id: r.id,
      stars: r.stars,
      text: r.text,
      posted_on: r.posted_on,
      reviewer: { name: r.name, reviewCount: r.review_count, averageStars: r.average_stars, flag: flag(r) },
    })),
    averageStars: rows.length ? rows.reduce((sum, r) => sum + r.stars, 0) / rows.length : null,
    reviewCount: rows.length,
    starCounts,
  };
}

// The average stars and review count of every restaurant that has a review, by restaurant id.
export function ratings(db: DatabaseSync) {
  const rows = db.prepare('SELECT restaurant_id, AVG(stars) AS averageStars, COUNT(*) AS reviewCount FROM review GROUP BY restaurant_id').all();
  return new Map(
    (rows as (RatingSummary & { restaurant_id: string })[]).map(({ restaurant_id, averageStars, reviewCount }) => [restaurant_id, { averageStars, reviewCount }]),
  );
}

function flag({ review_count, lowest, highest }: Row) {
  if (review_count < MIN_REVIEWS_FOR_FLAG || lowest !== highest) return null;
  return lowest === 1 || lowest === 5 ? lowest : null;
}
