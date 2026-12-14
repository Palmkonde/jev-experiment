import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CATEGORIES, FIELDS, FOOD_TYPES, NOT_MENTIONED, POLARITIES, TAGS } from '../lib/constants.ts';
import type { HandLabels } from '../lib/types.ts';

// From the working directory, intent-search: a bundled server file's own address says nothing about where the seed is.
const SEED = resolve(process.cwd(), 'seed');

const SCHEMA = `
DROP TABLE IF EXISTS review_hand_label;
DROP TABLE IF EXISTS review_label;
DROP TABLE IF EXISTS review;
DROP TABLE IF EXISTS reviewer;
DROP TABLE IF EXISTS menu_item_tag;
DROP TABLE IF EXISTS tag;
DROP TABLE IF EXISTS menu_item_food_type;
DROP TABLE IF EXISTS menu_item;
DROP TABLE IF EXISTS restaurant_category;
DROP TABLE IF EXISTS restaurant;
DROP TABLE IF EXISTS food_type;
DROP TABLE IF EXISTS category;
CREATE TABLE category (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE food_type (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE restaurant (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL, prep_minutes INTEGER NOT NULL
);
CREATE TABLE restaurant_category (
  restaurant_id TEXT NOT NULL REFERENCES restaurant(id),
  category_id TEXT NOT NULL REFERENCES category(id),
  PRIMARY KEY (restaurant_id, category_id)
);
CREATE TABLE menu_item (
  id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurant(id),
  name TEXT NOT NULL, price INTEGER NOT NULL
);
CREATE TABLE menu_item_food_type (
  menu_item_id TEXT NOT NULL REFERENCES menu_item(id),
  food_type_id TEXT NOT NULL REFERENCES food_type(id),
  PRIMARY KEY (menu_item_id, food_type_id)
);
CREATE TABLE tag (name TEXT PRIMARY KEY);
CREATE TABLE menu_item_tag (
  menu_item_id TEXT NOT NULL REFERENCES menu_item(id),
  tag TEXT NOT NULL REFERENCES tag(name),
  PRIMARY KEY (menu_item_id, tag)
);
CREATE TABLE reviewer (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE review (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurant(id),
  reviewer_id TEXT NOT NULL REFERENCES reviewer(id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  text TEXT NOT NULL, posted_on TEXT NOT NULL
);
CREATE TABLE review_label (
  review_id TEXT NOT NULL REFERENCES review(id) ON DELETE CASCADE,
  field TEXT NOT NULL, label TEXT NOT NULL, probability REAL NOT NULL,
  PRIMARY KEY (review_id, field)
);
CREATE TABLE review_hand_label (
  review_id TEXT NOT NULL REFERENCES review(id) ON DELETE CASCADE,
  field TEXT NOT NULL, label TEXT NOT NULL,
  PRIMARY KEY (review_id, field)
);`;

// A missing seed file throws, naming the file.
const readSeed = (seedDir: string, file: string) =>
  readFileSync(resolve(seedDir, file), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));

// What a field can be labelled: only an aspect can be not mentioned.
const allowedLabels = (field: string): readonly string[] => (field === 'overall' ? POLARITIES : [...POLARITIES, NOT_MENTIONED]);

// The person's labels for fields the labeller was unsure of. No file means none yet.
function loadHandLabels(db: DatabaseSync, seedDir: string) {
  const path = resolve(seedDir, 'review-hand-labels.json');
  if (!existsSync(path)) return;
  const hand: HandLabels = JSON.parse(readFileSync(path, 'utf8'));
  const exists = db.prepare('SELECT 1 FROM review WHERE id = ?');
  const insert = db.prepare('INSERT INTO review_hand_label VALUES (?, ?, ?)');
  for (const [id, fields] of Object.entries(hand)) {
    const wrong = (what: string) => new Error(`review-hand-labels.json ${what}`);
    if (!exists.get(id)) throw wrong(`labels ${id}, which is not a review`);
    for (const [field, label] of Object.entries(fields)) {
      if (!(FIELDS as readonly string[]).includes(field)) throw wrong(`labels ${id} ${field}, which is not a field`);
      if (!allowedLabels(field).includes(label)) throw wrong(`has no valid label for ${id} ${field}: ${label}`);
      insert.run(id, field, label);
    }
  }
}

// The labeller's saved labels. No file means no labels yet; a file that exists must be whole.
function loadLabels(db: DatabaseSync, seedDir: string) {
  const path = resolve(seedDir, 'review-labels.json');
  if (!existsSync(path)) return;
  const { labels, probabilities } = JSON.parse(readFileSync(path, 'utf8'));
  const byReview = (rows: any[]) => new Map(rows.map((r) => [r.review_id, r]));
  const label = byReview(labels);
  const probability = byReview(probabilities);
  const ids = db.prepare('SELECT id FROM review ORDER BY id').all().map((r) => r.id as string);
  const wrong = (what: string) => new Error(`review-labels.json ${what}. Re-run: node review-sentiment/label.js`);
  const unknown = [...label.keys()].find((id) => !ids.includes(id));
  if (unknown) throw wrong(`labels ${unknown}, which is not a review`);
  const insert = db.prepare('INSERT INTO review_label VALUES (?, ?, ?, ?)');
  for (const id of ids) {
    for (const field of FIELDS) {
      const said = label.get(id)?.[field];
      const p = probability.get(id)?.[field];
      if (!allowedLabels(field).includes(said) || typeof p !== 'number') throw wrong(`has no valid ${field} label for ${id}`);
      insert.run(id, field, said, p);
    }
  }
}

export function rebuildDb(path: string, seedDir = SEED) {
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true });
  db.exec('BEGIN');
  try {
    db.exec(SCHEMA);
    const category = db.prepare('INSERT INTO category VALUES (?, ?)');
    const foodType = db.prepare('INSERT INTO food_type VALUES (?, ?)');
    const restaurant = db.prepare('INSERT INTO restaurant VALUES (?, ?, ?, ?, ?)');
    const restaurantCategory = db.prepare('INSERT INTO restaurant_category VALUES (?, ?)');
    const menuItem = db.prepare('INSERT INTO menu_item VALUES (?, ?, ?, ?)');
    const menuItemFoodType = db.prepare('INSERT INTO menu_item_food_type VALUES (?, ?)');
    const tag = db.prepare('INSERT INTO tag VALUES (?)');
    const menuItemTag = db.prepare('INSERT INTO menu_item_tag VALUES (?, ?)');
    for (const [id, name] of Object.entries(CATEGORIES)) category.run(id, name);
    for (const [id, name] of Object.entries(FOOD_TYPES)) foodType.run(id, name);
    for (const name of TAGS) tag.run(name);
    for (const r of readSeed(seedDir, 'restaurants.jsonl')) {
      restaurant.run(r.id, r.name, r.lat, r.lng, r.prep_minutes);
      for (const c of r.categories) restaurantCategory.run(r.id, c);
      for (const m of r.menu_items) {
        menuItem.run(m.id, r.id, m.name, m.price);
        for (const t of m.food_types) menuItemFoodType.run(m.id, t);
        for (const t of m.tags) menuItemTag.run(m.id, t);
      }
    }
    const reviewer = db.prepare('INSERT INTO reviewer VALUES (?, ?)');
    const review = db.prepare('INSERT INTO review VALUES (?, ?, ?, ?, ?, ?)');
    for (const r of readSeed(seedDir, 'reviewers.jsonl')) reviewer.run(r.id, r.name);
    for (const r of readSeed(seedDir, 'reviews.jsonl')) review.run(r.id, r.restaurant_id, r.reviewer_id, r.stars, r.text, r.posted_on);
    loadLabels(db, seedDir);
    loadHandLabels(db, seedDir);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return db;
}
