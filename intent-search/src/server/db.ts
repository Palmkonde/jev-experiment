import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CATEGORIES, FOOD_TYPES, TAGS } from '../lib/constants.ts';

// From the working directory, intent-search: a bundled server file's own address says nothing about where the seed is.
const SEED = resolve(process.cwd(), 'seed/restaurants.jsonl');

const SCHEMA = `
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
);`;

export function rebuildDb(path: string) {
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
    for (const line of readFileSync(SEED, 'utf8').split('\n').filter(Boolean)) {
      const r = JSON.parse(line);
      restaurant.run(r.id, r.name, r.lat, r.lng, r.prep_minutes);
      for (const c of r.categories) restaurantCategory.run(r.id, c);
      for (const m of r.menu_items) {
        menuItem.run(m.id, r.id, m.name, m.price);
        for (const t of m.food_types) menuItemFoodType.run(m.id, t);
        for (const t of m.tags) menuItemTag.run(m.id, t);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return db;
}
