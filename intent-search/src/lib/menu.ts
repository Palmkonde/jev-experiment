import type { DatabaseSync } from 'node:sqlite';
import type { MenuEntry } from './types.ts';

// menu(db, restaurantId) -> { menuItems: [{ id, name, price }] } in seed order. Throws on an unknown restaurant.
export function menu(db: DatabaseSync, restaurantId: string): { menuItems: MenuEntry[] } {
  if (!db.prepare('SELECT 1 FROM restaurant WHERE id = ?').get(restaurantId)) throw new Error(`Unknown restaurant "${restaurantId}"`);
  // rowid is insertion order, which is seed order.
  return { menuItems: db.prepare('SELECT id, name, price FROM menu_item WHERE restaurant_id = ? ORDER BY rowid').all(restaurantId) as MenuEntry[] };
}
