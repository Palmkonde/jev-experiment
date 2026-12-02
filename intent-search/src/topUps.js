import { FOOD_TYPES, MAX_TOP_UPS, MAX_UNWANTED_PROBABILITY, MIN_SPEND } from './constants.js';
import { askGoesWith } from './jev.js';
import { menu } from './menu.js';
import { checkParser, readMenuItems } from './search.js';

// topUps(db, { restaurantId, parser, basket: [id], unwanted: [food type], inside, apiKey })
//   -> Promise<{ probabilities, unwantedProbabilities, topUps, dropped, raw }>.
// unwanted: the Regex parser's unwanted food types. inside: the search's text inside negation (split.inside),
// which the Jev goes-with call asks the unwanted question about when it is not empty.
// probabilities ({ menu item id: goes-with probability } of every menu item not in the basket) and raw ({ request, response }
// of the goes-with call) are null when Jev is not called; unwantedProbabilities ({ menu item id: unwanted probability }, the
// same menu items) also when inside is empty. A menu item over MAX_UNWANTED_PROBABILITY is in no top-up.
// dropped: the menu items not in the basket that can be in no top-up (an unwanted food type, or over
// MAX_UNWANTED_PROBABILITY), menu order, as { id, name, price, foodTypes } plus probability and unwantedProbability when asked;
// empty when no top-up is sought (an empty basket, or one already at the minimum spend), whatever the parser.
// Rejects on a bad argument or a failed Jev call.
export async function topUps(db, { restaurantId, parser, basket, unwanted, inside = '', apiKey }) {
  checkParser(parser);
  const badType = unwanted.find((t) => !Object.hasOwn(FOOD_TYPES, t));
  if (badType !== undefined) throw new Error(`Unknown food type "${badType}"`);
  const foodTypes = new Map(readMenuItems(db).map((m) => [m.id, m.foodTypes]));
  const menuItems = menu(db, restaurantId).menuItems.map((m) => ({ ...m, foodTypes: foodTypes.get(m.id) }));
  basket.forEach((id, i) => {
    if (basket.indexOf(id) !== i) throw new Error(`Repeated basket id "${id}"`);
    if (!menuItems.some((m) => m.id === id)) throw new Error(`Basket id "${id}" is not on this restaurant's menu`);
  });
  let probabilities = null;
  let unwantedProbabilities = null;
  let raw = null;
  const candidates = menuItems.filter((m) => !basket.includes(m.id));
  if (parser === 'jev' && basket.length && candidates.length) {
    const basketNames = basket.map((id) => menuItems.find((m) => m.id === id).name);
    ({ probabilities, unwantedProbabilities, raw } = await askGoesWith(basketNames, candidates, inside, apiKey));
  }
  const isDropped = (m) => unwantedProbabilities?.[m.id] > MAX_UNWANTED_PROBABILITY || m.foodTypes.some((t) => unwanted.includes(t));
  const kept = menuItems.filter((m) => basket.includes(m.id) || !isDropped(m));
  const basketTotal = basket.reduce((sum, id) => sum + menuItems.find((m) => m.id === id).price, 0);
  const sought = basket.length > 0 && basketTotal < MIN_SPEND;
  const dropped = candidates.filter((m) => sought && isDropped(m)).map((m) => ({
    ...m,
    ...(probabilities && { probability: probabilities[m.id] }),
    ...(unwantedProbabilities && { unwantedProbability: unwantedProbabilities[m.id] }),
  }));
  return { probabilities, unwantedProbabilities, topUps: pickTopUps({ menuItems: kept, basket, unwanted, probabilities }), dropped, raw };
}

// pickTopUps({ menuItems: [{ id, price, foodTypes }] in menu order, basket: [id], unwanted: [food type],
//   probabilities: { menu item id: goes-with probability } for the Jev order, null or absent for the Regex order })
// -> [{ menuItemIds, total }] best first, total being the basket total after the top-up.
export function pickTopUps({ menuItems, basket, unwanted, probabilities }) {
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
  // Rounded, so that floating point noise does not break a tie.
  const score = ({ menuItemIds, total }) => {
    if (!probabilities) return 0;
    const mean = menuItemIds.reduce((sum, id) => sum + probabilities[id], 0) / menuItemIds.length;
    return Number(((mean * MIN_SPEND) / total).toFixed(12));
  };
  // Sets are found in menu order and the sort is stable, so menu order breaks the last tie.
  return found
    .sort((a, b) => score(b) - score(a) || a.total - b.total || a.menuItemIds.length - b.menuItemIds.length)
    .slice(0, MAX_TOP_UPS);
}
