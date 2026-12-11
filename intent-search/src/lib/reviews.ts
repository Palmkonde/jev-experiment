import type { DatabaseSync } from 'node:sqlite';
import { NOT_MENTIONED } from '../review-report/scoring.ts';
import { MIN_REVIEWS_FOR_FLAG } from './constants.ts';
import { checkRestaurant } from './menu.ts';
import type { Aspect, Polarity, Rating, Review, ReviewsReply, Stars } from './types.ts';

type Row = { id: string; stars: Stars; text: string; posted_on: string; name: string; review_count: number; average_stars: number; lowest: number; highest: number };

// reviews(db, restaurantId) -> ReviewsReply, newest first, ties by id. Throws on an unknown restaurant.
export function reviews(db: DatabaseSync, restaurantId: string): ReviewsReply {
  checkRestaurant(db, restaurantId);
  // `theirs` is every review by the same reviewer, at any restaurant.
  const rows = db
    .prepare(
      `SELECT v.id, v.stars, v.text, v.posted_on, u.name,
        COUNT(*) AS review_count, AVG(theirs.stars) AS average_stars, MIN(theirs.stars) AS lowest, MAX(theirs.stars) AS highest
      FROM review v JOIN reviewer u ON u.id = v.reviewer_id JOIN review theirs ON theirs.reviewer_id = v.reviewer_id
      WHERE v.restaurant_id = ? GROUP BY v.id ORDER BY v.posted_on DESC, v.id`,
    )
    .all(restaurantId) as Row[];
  const labels = labelsAt(db, restaurantId);
  const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of rows) starCounts[r.stars]++;
  return {
    reviews: rows.map((r) => ({
      id: r.id,
      stars: r.stars,
      text: r.text,
      posted_on: r.posted_on,
      overall: null,
      aspects: {},
      ...labels.get(r.id),
      reviewer: { name: r.name, reviewCount: r.review_count, averageStars: r.average_stars, flag: flag(r) },
    })),
    averageStars: rows.length ? rows.reduce((sum, r) => sum + r.stars, 0) / rows.length : null,
    reviewCount: rows.length,
    starCounts,
  };
}

// Each labelled review's overall polarity and the polarities of the aspects it mentions, by review id.
function labelsAt(db: DatabaseSync, restaurantId: string) {
  const rows = db
    .prepare('SELECT l.review_id, l.field, l.label FROM review_label l JOIN review v ON v.id = l.review_id WHERE v.restaurant_id = ?')
    .all(restaurantId) as { review_id: string; field: string; label: string }[];
  const byReview = new Map<string, Pick<Review, 'overall' | 'aspects'>>();
  for (const { review_id, field, label } of rows) {
    const review = byReview.get(review_id) ?? { overall: null, aspects: {} };
    byReview.set(review_id, review);
    if (label === NOT_MENTIONED) continue;
    // byHand: always false until hand labels exist.
    const shown = { label: label as Polarity, byHand: false };
    if (field === 'overall') review.overall = shown;
    else review.aspects[field as Aspect] = shown;
  }
  return byReview;
}

// The average stars and review count of every restaurant that has a review, by restaurant id.
export function ratings(db: DatabaseSync) {
  const rows = db.prepare('SELECT restaurant_id, AVG(stars) AS averageStars, COUNT(*) AS reviewCount FROM review GROUP BY restaurant_id').all();
  return new Map(
    (rows as (Rating & { restaurant_id: string })[]).map(({ restaurant_id, averageStars, reviewCount }) => [restaurant_id, { averageStars, reviewCount }]),
  );
}

function flag({ review_count, lowest, highest }: Row) {
  if (review_count < MIN_REVIEWS_FOR_FLAG || lowest !== highest) return null;
  return lowest === 1 || lowest === 5 ? lowest : null;
}
