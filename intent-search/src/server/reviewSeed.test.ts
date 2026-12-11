import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const jsonl = (path: string): any[] => read(path).trim().split('\n').map((line) => JSON.parse(line));

const restaurantIds = jsonl('seed/restaurants.jsonl').map((r) => r.id);
const reviews = jsonl('seed/reviews.jsonl');
const reviewers = jsonl('seed/reviewers.jsonl');
const patterns = JSON.parse(read('seed/patterns.json'));
const casesText = read('review-sentiment/planted-cases.json');
const cases = JSON.parse(casesText);

const at = (restaurant: string) => reviews.filter((r) => r.restaurant_id === restaurant);
const by = (reviewer: string) => reviews.filter((r) => r.reviewer_id === reviewer);
const stars = (rows: any[]) => rows.map((r) => r.stars).sort();
const restaurantCount = (reviewer: string) => new Set(by(reviewer).map((r) => r.restaurant_id)).size;
const habitReviewerIds = [patterns.serial_one_star.reviewer_id, patterns.serial_five_star.reviewer_id, patterns.mildly_harsh.reviewer_id];

describe('invented reviews', () => {
  it('has 155 reviews with only an id, restaurant, reviewer, stars, Thai text and date', () => {
    expect(reviews).toHaveLength(155);
    expect(new Set(reviews.map((r) => r.id)).size).toBe(155);
    for (const r of reviews) {
      expect(Object.keys(r).sort(), r.id).toEqual(['id', 'posted_on', 'restaurant_id', 'reviewer_id', 'stars', 'text']);
      expect([1, 2, 3, 4, 5], r.id).toContain(r.stars);
      expect(r.text, r.id).toMatch(/[ก-๙]/);
      expect(r.posted_on, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(r.posted_on).toISOString().slice(0, 10), r.id).toBe(r.posted_on);
      expect(restaurantIds, r.id).toContain(r.restaurant_id);
    }
  });

  it('has 32 reviewers, each with an invented Thai display name', () => {
    expect(reviewers).toHaveLength(32);
    expect(new Set(reviewers.map((r) => r.id)).size).toBe(32);
    expect(new Set(reviewers.map((r) => r.name)).size).toBe(32);
    for (const r of reviewers) {
      expect(Object.keys(r).sort(), r.id).toEqual(['id', 'name']);
      expect(r.name, r.id).toMatch(/[ก-๙]/);
    }
    const ids = reviewers.map((r) => r.id);
    for (const r of reviews) expect(ids, r.id).toContain(r.reviewer_id);
  });

  it('gives 19 restaurants 8 reviews and the sparse one 3', () => {
    expect(restaurantIds).toHaveLength(20);
    for (const id of restaurantIds) expect(at(id).length, id).toBe(id === patterns.sparse.restaurant_id ? 3 : 8);
  });

  // The boosted reviewers review one restaurant only: that is what makes them impossible to flag.
  it('puts every reviewer on 3 to 12 restaurants, once each, except the boosted ones', () => {
    for (const { id } of reviewers) {
      const n = restaurantCount(id);
      expect(by(id).length, id).toBe(n);
      if (patterns.boosted.reviewer_ids.includes(id)) expect(n, id).toBe(1);
      else {
        expect(n, id).toBeGreaterThanOrEqual(3);
        expect(n, id).toBeLessThanOrEqual(12);
      }
    }
  });

  it('plants 7 case types on 6 reviews each and lists every review exactly once', () => {
    // Counted in the raw text because JSON.parse silently drops a repeated key.
    expect(casesText.match(/"[^"]+"\s*:/g)).toHaveLength(155);
    expect(Object.keys(cases).sort()).toEqual(reviews.map((r) => r.id).sort());
    const counts: Record<string, number> = {};
    for (const type of Object.values(cases) as string[]) counts[type] = (counts[type] ?? 0) + 1;
    expect(counts).toEqual({
      negation: 6, sarcasm: 6, slang: 6, thai_english: 6,
      stars_disagree: 6, opposite_aspects: 6, no_opinion: 6, none: 113,
    });
  });
});

describe('planted patterns', () => {
  it('lists all nine, each on its own reviewer or restaurant', () => {
    expect(Object.keys(patterns)).toHaveLength(9);
    const onRestaurant = ['really_bad', 'one_angry_reviewer', 'split', 'boosted', 'improved', 'sparse'];
    const patternRestaurantIds = onRestaurant.map((p) => patterns[p].restaurant_id);
    expect(new Set(patternRestaurantIds).size).toBe(6);
    for (const id of patternRestaurantIds) expect(restaurantIds).toContain(id);
    const reviewerIds = [...habitReviewerIds, patterns.one_angry_reviewer.reviewer_id, ...patterns.boosted.reviewer_ids];
    expect(new Set(reviewerIds).size).toBe(reviewerIds.length);
  });

  it('1: has a reviewer who gives 1 star on 10 restaurants, the really bad one included', () => {
    const id = patterns.serial_one_star.reviewer_id;
    expect(stars(by(id))).toEqual(Array(10).fill(1));
    expect(by(id).map((r) => r.restaurant_id)).toContain(patterns.really_bad.restaurant_id);
  });

  it('2: has a reviewer who gives 5 stars on 10 restaurants', () => {
    expect(stars(by(patterns.serial_five_star.reviewer_id))).toEqual(Array(10).fill(5));
  });

  it('3: has a really bad restaurant, rated 1 or 2 by reviewers who rate ordinarily elsewhere', () => {
    const bad = patterns.really_bad.restaurant_id;
    const rows = at(bad);
    expect(rows.every((r) => r.stars <= 2)).toBe(true);
    expect(new Set(rows.map((r) => r.reviewer_id)).size).toBe(8);
    for (const { reviewer_id } of rows) {
      if (reviewer_id === patterns.serial_one_star.reviewer_id) continue;
      expect(habitReviewerIds, reviewer_id).not.toContain(reviewer_id);
      const elsewhere = by(reviewer_id).filter((r) => r.restaurant_id !== bad);
      const average = elsewhere.reduce((sum, r) => sum + r.stars, 0) / elsewhere.length;
      expect(average, reviewer_id).toBeGreaterThanOrEqual(3);
    }
  });

  it('4: has a good restaurant with one angry 1-star reviewer', () => {
    const { restaurant_id, reviewer_id } = patterns.one_angry_reviewer;
    expect(reviewer_id).not.toBe(patterns.serial_one_star.reviewer_id);
    const rows = at(restaurant_id);
    expect(rows.filter((r) => r.reviewer_id === reviewer_id).map((r) => r.stars)).toEqual([1]);
    expect(rows.filter((r) => r.reviewer_id !== reviewer_id && r.stars >= 4)).toHaveLength(7);
  });

  it('5: has a restaurant split between 5 stars and 1 star', () => {
    expect(stars(at(patterns.split.restaurant_id))).toEqual([1, 1, 1, 1, 5, 5, 5, 5]);
  });

  it('6: has a boosted restaurant (known limit: its 3 reviewers have no history to flag)', () => {
    const { restaurant_id, reviewer_ids } = patterns.boosted;
    expect(reviewer_ids).toHaveLength(3);
    for (const id of reviewer_ids) {
      expect(by(id).map((r) => [r.restaurant_id, r.stars]), id).toEqual([[restaurant_id, 5]]);
    }
  });

  it('7: has a restaurant that improved', () => {
    const rows = at(patterns.improved.restaurant_id).sort((a, b) => a.posted_on.localeCompare(b.posted_on));
    expect(rows.slice(0, 4).every((r) => r.stars <= 2)).toBe(true);
    expect(rows.slice(4).every((r) => r.stars >= 4)).toBe(true);
    // Without this, "the oldest 4" would depend on how a tie is broken.
    expect(rows[3].posted_on < rows[4].posted_on).toBe(true);
  });

  it('8: has a mildly harsh reviewer who gives 2 stars on 10 restaurants (known limit: not flagged)', () => {
    expect(stars(by(patterns.mildly_harsh.reviewer_id))).toEqual(Array(10).fill(2));
  });

  it('9: has a sparse restaurant with 3 reviews', () => {
    expect(at(patterns.sparse.restaurant_id)).toHaveLength(3);
  });

  it('gives only the two serial reviewers 5 or more reviews all at the same extreme star', () => {
    const flagged = reviewers.map((r) => r.id).filter((id) => {
      const rows = by(id);
      return rows.length >= 5 && [1, 5].includes(rows[0].stars) && rows.every((r) => r.stars === rows[0].stars);
    });
    expect(flagged.sort()).toEqual([patterns.serial_one_star.reviewer_id, patterns.serial_five_star.reviewer_id].sort());
  });
});
