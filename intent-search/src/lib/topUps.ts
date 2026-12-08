import { FOOD_TYPES, MAX_TOP_UPS, MAX_UNWANTED_PROBABILITY, MIN_SPEND, TAGS } from './constants.ts';
import type { DatabaseSync } from 'node:sqlite';
import type { TopUp, TopUpsReply } from './types.ts';
import { askGoesWith } from './jev.ts';
import { menu } from './menu.ts';
import { checkParser, hasUnwanted, readMenuItems } from './search.ts';

type Priced = { id: string; price: number };

// topUps(db, { restaurantId, parser, basket: [id], unwanted: [food type], unwantedTags: [tag], inside, apiKey })
//   -> Promise<{ probabilities, unwantedProbabilities, topUps, hiddenMenuItemIds, raw }>.
// unwanted and unwantedTags: the Regex parser's unwanted food types and unwanted tags. inside: the search's text inside
// negation (split.inside), which the Jev goes-with call asks the unwanted question about, tags beside each name, when it is not empty.
// probabilities ({ menu item id: goes-with probability } of every menu item not in the basket) and raw ({ request, response }
// of the goes-with call) are null when Jev is not called; unwantedProbabilities ({ menu item id: unwanted probability }, the
// same menu items) also when inside is empty. A menu item over MAX_UNWANTED_PROBABILITY is in no top-up.
// hiddenMenuItemIds: the menu items not in the basket that the query rejects (an unwanted food type or tag, or over
// MAX_UNWANTED_PROBABILITY), menu order, whatever the basket total. They are in no top-up and the page hides them.
// Rejects on a bad argument or a failed Jev call.
type Request = {
  restaurantId: string;
  parser: string | null;
  basket: string[];
  unwanted: string[];
  unwantedTags?: string[];
  inside?: string;
  apiKey?: string;
};

export async function topUps(db: DatabaseSync, { restaurantId, parser, basket, unwanted, unwantedTags = [], inside = '', apiKey }: Request): Promise<TopUpsReply> {
  checkParser(parser);
  const badType = unwanted.find((t) => !Object.hasOwn(FOOD_TYPES, t));
  if (badType !== undefined) throw new Error(`Unknown food type "${badType}"`);
  const badTag = unwantedTags.find((t) => !TAGS.includes(t));
  if (badTag !== undefined) throw new Error(`Unknown tag "${badTag}"`);
  const read = new Map(readMenuItems(db).map((m) => [m.id, m]));
  const menuItems = menu(db, restaurantId).menuItems.map((m) => ({ ...m, foodTypes: read.get(m.id)!.foodTypes, tags: read.get(m.id)!.tags }));
  basket.forEach((id, i) => {
    if (basket.indexOf(id) !== i) throw new Error(`Repeated basket id "${id}"`);
    if (!menuItems.some((m) => m.id === id)) throw new Error(`Basket id "${id}" is not on this restaurant's menu`);
  });
  let probabilities: TopUpsReply['probabilities'] = null;
  let unwantedProbabilities: TopUpsReply['unwantedProbabilities'] = null;
  let raw: TopUpsReply['raw'] = null;
  const candidates = menuItems.filter((m) => !basket.includes(m.id));
  if (parser === 'jev' && basket.length && candidates.length) {
    const basketNames = basket.map((id) => menuItems.find((m) => m.id === id)!.name);
    ({ probabilities, unwantedProbabilities, raw } = await askGoesWith(basketNames, candidates, inside, apiKey));
  }
  const isHidden = (m: (typeof menuItems)[number]) => unwantedProbabilities?.[m.id]! > MAX_UNWANTED_PROBABILITY || hasUnwanted(m, unwanted, unwantedTags);
  const hidden = candidates.filter(isHidden);
  const kept = menuItems.filter((m) => !hidden.includes(m));
  const hiddenMenuItemIds = hidden.map((m) => m.id);
  return { probabilities, unwantedProbabilities, topUps: pickTopUps({ menuItems: kept, basket, probabilities }), hiddenMenuItemIds, raw };
}

// pickTopUps({ menuItems: [{ id, price }] in menu order, the candidates the query rejects already left out, basket: [id],
//   probabilities: { menu item id: goes-with probability } for the Jev order, null or absent for the Regex order })
// -> [{ menuItemIds, total }] best first, total being the basket total after the top-up.
export function pickTopUps({ menuItems, basket, probabilities }: { menuItems: Priced[]; basket: string[]; probabilities?: Record<string, number> | null }): TopUp[] {
  const candidates = menuItems.filter((m) => !basket.includes(m.id));
  const found: TopUp[] = [];
  // A set that already reaches the minimum spend is never extended; it is minimal when no one item can be dropped.
  const extend = (set: Priced[], total: number, from: number) => {
    if (total >= MIN_SPEND) {
      if (set.every((m) => total - m.price < MIN_SPEND)) found.push({ menuItemIds: set.map((m) => m.id), total });
      return;
    }
    for (let i = from; i < candidates.length; i++) extend([...set, candidates[i]!], total + candidates[i]!.price, i + 1);
  };
  const basketTotal = menuItems.reduce((sum, m) => (basket.includes(m.id) ? sum + m.price : sum), 0);
  if (basket.length && basketTotal < MIN_SPEND) extend([], basketTotal, 0);
  // Rounded, so that floating point noise does not break a tie.
  const score = ({ menuItemIds, total }: TopUp) => {
    if (!probabilities) return 0;
    const mean = menuItemIds.reduce((sum, id) => sum + probabilities[id]!, 0) / menuItemIds.length;
    return Number(((mean * MIN_SPEND) / total).toFixed(12));
  };
  // Sets are found in menu order and the sort is stable, so menu order breaks the last tie.
  return found
    .sort((a, b) => score(b) - score(a) || a.total - b.total || a.menuItemIds.length - b.menuItemIds.length)
    .slice(0, MAX_TOP_UPS);
}
