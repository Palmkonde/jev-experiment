import type { DatabaseSync } from 'node:sqlite';
import { MIN_REVIEWS_FOR_FLAG, NOT_MENTIONED } from './constants.ts';
import { checkRestaurant } from './menu.ts';
import type { Field, Label, Rating, Review, ReviewsReply, Stars } from './types.ts';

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
      byHand: false,
      ...labels.get(r.id),
      reviewer: { name: r.name, reviewCount: r.review_count, averageStars: r.average_stars, flag: flag(r) },
    })),
    averageStars: rows.length ? rows.reduce((sum, r) => sum + r.stars, 0) / rows.length : null,
    reviewCount: rows.length,
    starCounts,
  };
}

// Each labelled review's overall polarity and the polarities of the aspects it mentions, by review id.
// A hand label takes the place of the labeller's.
function labelsAt(db: DatabaseSync, restaurantId: string) {
  const rows = db
    .prepare(
      `SELECT l.review_id, l.field, COALESCE(h.label, l.label) AS label, h.label IS NOT NULL AS by_hand
      FROM review_label l JOIN review v ON v.id = l.review_id
      LEFT JOIN review_hand_label h ON h.review_id = l.review_id AND h.field = l.field
      WHERE v.restaurant_id = ?`,
    )
    .all(restaurantId) as { review_id: string; field: Field; label: Label; by_hand: 0 | 1 }[];
  const byReview = new Map<string, Pick<Review, 'overall' | 'aspects' | 'byHand'>>();
  for (const { review_id, field, label, by_hand } of rows) {
    const review = byReview.get(review_id) ?? { overall: null, aspects: {}, byHand: false };
    byReview.set(review_id, review);
    const byHand = by_hand === 1;
    review.byHand ||= byHand;
    if (label === NOT_MENTIONED) continue;
    const shown = { label, byHand };
    if (field === 'overall') review.overall = shown;
    else review.aspects[field] = shown;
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
