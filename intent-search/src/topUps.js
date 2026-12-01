import { FOOD_TYPES, MAX_TOP_UPS, MIN_SPEND, PARSERS } from './constants.js';
import { menu } from './menu.js';

// topUps(db, { restaurantId, parser, basket: [id], unwanted: [food type] }) -> { probabilities, topUps, raw }.
// probabilities and raw are null when Jev is not called. The Jev parser gets no top-ups yet. Throws on a bad argument.
export function topUps(db, { restaurantId, parser, basket, unwanted }) {
  if (!Object.hasOwn(PARSERS, parser)) throw new Error(`Unknown parser "${parser}"`);
  const badType = unwanted.find((t) => !Object.hasOwn(FOOD_TYPES, t));
  if (badType !== undefined) throw new Error(`Unknown food type "${badType}"`);
  const foodTypes = db.prepare('SELECT food_type_id AS id FROM menu_item_food_type WHERE menu_item_id = ?');
  const menuItems = menu(db, restaurantId).menuItems.map((m) => ({ ...m, foodTypes: foodTypes.all(m.id).map((t) => t.id) }));
  basket.forEach((id, i) => {
    if (basket.indexOf(id) !== i) throw new Error(`Repeated basket id "${id}"`);
    if (!menuItems.some((m) => m.id === id)) throw new Error(`Basket id "${id}" is not on this restaurant's menu`);
  });
  return { probabilities: null, topUps: parser === 'regex' ? pickTopUps({ menuItems, basket, unwanted }) : [], raw: null };
}

// pickTopUps({ menuItems: [{ id, price, foodTypes }] in menu order, basket: [id], unwanted: [food type] })
// -> the Regex parser's [{ menuItemIds, total }], total being the basket total after the top-up.
export function pickTopUps({ menuItems, basket, unwanted }) {
  const candidates = menuItems.filter((m) => !basket.includes(m.id) && !m.foodTypes.some((t) => unwanted.includes(t)));
  const found = [];
  // A set that already reaches the minimum spend is never extended; it is minimal when no one item can be dropped.
  const extend = (set, total, from) => {
    if (total >= MIN_SPEND) {
      if (set.every((m) => total - m.price < MIN_SPEND)) found.push({ menuItemIds: set.map((m) => m.id), total });
      return;
    }
    for (let i = from; i < candidates.length; i++) extend([...set, candidates[i]], total + candidates[i].price, i + 1);
  };
  const basketTotal = menuItems.reduce((sum, m) => (basket.includes(m.id) ? sum + m.price : sum), 0);
  if (basket.length && basketTotal < MIN_SPEND) extend([], basketTotal, 0);
  // Sets are found in menu order and the sort is stable, so menu order breaks the last tie.
  return found.sort((a, b) => a.total - b.total || a.menuItemIds.length - b.menuItemIds.length).slice(0, MAX_TOP_UPS);
}
