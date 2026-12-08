import { describe, expect, it } from 'vitest';
import { rebuildDb } from './db.ts';
import { CATEGORIES, FOOD_TYPES, TAGS } from '../lib/constants.ts';

const db = rebuildDb(':memory:');
const all = (sql: string): any[] => db.prepare(sql).all();

describe('seed data loaded from restaurants.jsonl', () => {
  it('has about 20 restaurants with 4 to 6 menu items each', () => {
    const counts = all('SELECT COUNT(*) AS n FROM menu_item GROUP BY restaurant_id').map((r) => r.n);
    expect(counts.length).toBeGreaterThanOrEqual(18);
    expect(counts.length).toBeLessThanOrEqual(22);
    for (const n of counts) {
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it('gives every food type at least 4 menu items', () => {
    const counts = Object.fromEntries(
      all('SELECT food_type_id AS id, COUNT(*) AS n FROM menu_item_food_type GROUP BY food_type_id').map((r) => [r.id, r.n]),
    );
    for (const key of Object.keys(FOOD_TYPES)) expect(counts[key], key).toBeGreaterThanOrEqual(4);
  });

  it('gives every restaurant 1+ categories from the list of 8', () => {
    const rows = all(`SELECT r.id, COUNT(rc.category_id) AS n FROM restaurant r
      LEFT JOIN restaurant_category rc ON rc.restaurant_id = r.id GROUP BY r.id`);
    for (const r of rows) expect(r.n, r.id).toBeGreaterThanOrEqual(1);
    const used = all('SELECT DISTINCT category_id AS id FROM restaurant_category').map((r) => r.id);
    expect(Object.keys(CATEGORIES)).toEqual(expect.arrayContaining(used));
    expect(Object.keys(CATEGORIES)).toHaveLength(8);
  });

  it('gives every menu item 1+ food types from the list of 15', () => {
    const rows = all(`SELECT m.id, COUNT(f.food_type_id) AS n FROM menu_item m
      LEFT JOIN menu_item_food_type f ON f.menu_item_id = m.id GROUP BY m.id`);
    for (const r of rows) expect(r.n, r.id).toBeGreaterThanOrEqual(1);
    const used = all('SELECT DISTINCT food_type_id AS id FROM menu_item_food_type').map((r) => r.id);
    expect(Object.keys(FOOD_TYPES)).toEqual(expect.arrayContaining(used));
    expect(Object.keys(FOOD_TYPES)).toHaveLength(15);
  });

  it('gives menu items 178 tags from the tag list, the same tags to every menu item with the same name', () => {
    expect(all('SELECT COUNT(*) AS n FROM menu_item_tag')[0].n).toBe(178);
    const used = all('SELECT DISTINCT tag FROM menu_item_tag').map((r) => r.tag);
    expect(TAGS).toEqual(expect.arrayContaining(used));
    const byName = all(`SELECT m.name, (SELECT group_concat(tag) FROM (SELECT tag FROM menu_item_tag WHERE menu_item_id = m.id ORDER BY tag)) AS tags
      FROM menu_item m`);
    const seen = new Map();
    for (const { name, tags } of byName) {
      if (seen.has(name)) expect(tags, name).toBe(seen.get(name));
      seen.set(name, tags);
    }
  });

  it('keeps prep minutes between 5 and 15', () => {
    for (const r of all('SELECT id, prep_minutes FROM restaurant')) {
      expect(r.prep_minutes, r.id).toBeGreaterThanOrEqual(5);
      expect(r.prep_minutes, r.id).toBeLessThanOrEqual(15);
    }
  });

  it('contains the planted menu items from the spec', () => {
    const planted = {
      'fried-chicken-65': ['near-fried-chicken', 65, ['fried_chicken']],
      'fried-chicken-95': ['near-fried-chicken', 95, ['fried_chicken']],
      'fried-chicken-139': ['near-fried-chicken', 139, ['fried_chicken']],
      'garlic-fried-chicken-rice-70': ['near-fried-chicken', 70, ['fried_chicken']],
      'fried-chicken-with-rice-60': ['near-fried-chicken', 60, ['fried_chicken']],
      'khao-man-kai-tod-55': ['near-chicken-rice', 55, ['chicken_rice', 'fried_chicken']],
      'fried-chicken-far-85': ['far-fried-chicken', 85, ['fried_chicken']],
      'shabu-199': ['shabu-ari', 199, ['suki_shabu']],
      'shabu-599': ['shabu-ari', 599, ['suki_shabu']],
      'kha-moo-fast-60': ['kha-moo-fast', 60, ['pork_leg_rice']],
      'kha-moo-slow-60': ['kha-moo-slow', 60, ['pork_leg_rice']],
    };
    for (const [id, [restaurant, price, types]] of Object.entries(planted)) {
      const item = db.prepare('SELECT restaurant_id, price FROM menu_item WHERE id = ?').get(id);
      expect(item, id).toMatchObject({ restaurant_id: restaurant, price });
      const found = db.prepare('SELECT food_type_id AS t FROM menu_item_food_type WHERE menu_item_id = ? ORDER BY t').all(id);
      expect(found.map((r) => r.t), id).toEqual(types);
    }
  });
});
