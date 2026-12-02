// search(db, query, parser, { apiKey, maxPrice, maxMinutes, tokenizerUrl }) -> Promise<result>, parser is 'regex' or 'jev'.
// maxPrice (บาท) and maxMinutes (delivery time) are the page's filters: a number ≥ 0, or null / undefined for no filter.
// tokenizerUrl is the tokenizer server's address, default 127.0.0.1:8765. The search throws when the tokenizer fails.
// result = {
//   split: { outside, inside }: the text outside every negation scope and the text inside them (split.js).
//   answers: Regex: { type, unwanted }; Jev: { type } only. Each { chosen: [key], probabilities: { key: P } }, no confidence.
//     type keys: TYPE_OPTIONS, unwanted keys: UNWANTED_OPTIONS (Thai labels in constants.js).
//     Regex puts P = 1 on every option it found (type may find several) and 0 elsewhere. It reads type from split.outside
//     and unwanted from split.inside. Jev reads type from split.outside; split.inside goes to the unwanted question instead.
//     Jev's P is each food type's noul probability; every food type over MIN_NOUL_PROBABILITY is chosen. unspecified and none are not
//     asked: each is chosen, with P = 1, when no food type is, and has P = 0 otherwise.
//   raw: Jev: { wanted }, the parser call about split.outside, { request, response } (the exact JSON sent and received)
//     or null when split.outside is empty. Regex: { request, response }: { query } and the answers.
//   relatednessAndUnwantedRaw: { request, response } of the relatedness call after the Jev parser, which also carries the unwanted
//     question when split.inside is not empty; null after the Regex parser, or when no menu item is left to ask about.
//   menuItems: [{ id, name, price, foodTypes: [key], restaurant: { id, name, categories: [key] }, distanceKm, deliveryMinutes, ... }]
//     After the Regex parser, also factors: { type, exclusion } and confidence:
//       type is 1 when the menu item has a chosen wanted food type or unspecified is chosen, else 0.
//       exclusion is 0 when the menu item has a chosen unwanted food type, else 1.
//       confidence = type × exclusion (0 or 1), only ≥ MIN_MATCH_CONFIDENCE and within the filters, highest first, then cheapest, then fastest.
//     After the Jev parser, also relatedness, and unwantedProbability when split.inside is not empty: P(yes) of its name's
//       relatednessQuestion and unwantedQuestion. Only menu items with a wanted food type (any when unspecified is chosen),
//       within the filters and with unwantedProbability not over MAX_UNWANTED_PROBABILITY; highest relatedness first,
//       then cheapest, then fastest. No factors and no confidence.
//   hiddenMenuItems: every menu item not in menuItems, with the same fields and the same sort; after the Jev parser one
//     hidden before the relatedness call (no wanted food type, or over a filter) has no relatedness or unwantedProbability.
//   restaurants: [{ id, name, categories: [key], distanceKm, deliveryMinutes, confidence or relatedness }]
//     those of its best menu item, its first in menuItems; at most MAX_RECOMMENDED_RESTAURANTS.
//     After the Regex parser: highest confidence first, then fastest. After the Jev parser: in the order of their best menu items.
// }
// Numbers are unrounded; the page formats them.
import {
  FOOD_TYPE_KEYWORDS,
  MAX_RECOMMENDED_RESTAURANTS,
  MAX_UNWANTED_PROBABILITY,
  MIN_MATCH_CONFIDENCE,
  MINUTES_PER_KM,
  PARSERS,
  TOKENIZER_PORT,
  tokenizerAddress,
  TYPE_OPTIONS,
  UNWANTED_OPTIONS,
  USER_LOCATION,
} from './constants.js';
import { askRelatednessAndUnwanted, makeAnswer, parseJev } from './jev.js';
import { splitQuery } from './split.js';

export async function search(db, query, parser, { apiKey, maxPrice, maxMinutes, tokenizerUrl = tokenizerAddress(TOKENIZER_PORT) } = {}) {
  checkParser(parser);
  checkFilter('maxPrice', maxPrice);
  checkFilter('maxMinutes', maxMinutes);
  const split = await splitQuery(query, tokenizerUrl);
  let answers, raw;
  if (parser === 'jev') {
    ({ answers, raw } = await parseJev(split, apiKey));
  } else {
    answers = parseRegex(split);
    raw = { request: { query }, response: answers };
  }
  const within = (value, max) => max == null || value <= max;
  const passesFilters = (m) => within(m.price, maxPrice) && within(m.deliveryMinutes, maxMinutes);
  let all;
  let shown;
  let relatednessAndUnwantedRaw = null;
  if (parser === 'jev') {
    all = readMenuItems(db).map(toMenuItem);
    shown = all.filter((m) => hasWantedFoodType(m, answers) && passesFilters(m));
    if (shown.length) {
      const call = await askRelatednessAndUnwanted(query, split.inside, [...new Set(shown.map((m) => m.name))], apiKey);
      relatednessAndUnwantedRaw = call.raw;
      for (const m of shown) {
        m.relatedness = call.relatedness[m.name];
        if (call.unwanted) m.unwantedProbability = call.unwanted[m.name];
      }
      shown = shown.filter((m) => !(m.unwantedProbability > MAX_UNWANTED_PROBABILITY));
    }
  } else {
    all = matchMenuItems(readMenuItems(db), answers);
    shown = all.filter((m) => m.confidence >= MIN_MATCH_CONFIDENCE && passesFilters(m));
  }
  const byRank = (a, b) => rank(b) - rank(a) || a.price - b.price || a.deliveryMinutes - b.deliveryMinutes;
  const menuItems = shown.sort(byRank);
  const hiddenMenuItems = all.filter((m) => !shown.includes(m)).sort(byRank);
  return { split, answers, raw, relatednessAndUnwantedRaw, menuItems, hiddenMenuItems, restaurants: recommend(menuItems, parser) };
}

// A Jev menu item hidden before the relatedness call has no relatedness; it ranks last.
const rank = (x) => x.relatedness ?? x.confidence ?? -1;

export function checkParser(parser) {
  if (!Object.hasOwn(PARSERS, parser)) throw new Error(`Unknown parser "${parser}"`);
}

function checkFilter(name, value) {
  if (value != null && !(Number.isFinite(value) && value >= 0)) throw new Error(`${name} must be a number ≥ 0, got ${value}`);
}

function recommend(sortedMenuItems, parser) {
  const best = new Map();
  for (const m of sortedMenuItems) if (!best.has(m.restaurant.id)) best.set(m.restaurant.id, m);
  const restaurants = [...best.values()].map(({ restaurant, distanceKm, deliveryMinutes, confidence, relatedness }) => ({
    ...restaurant,
    distanceKm,
    deliveryMinutes,
    ...(confidence != null && { confidence }),
    ...(relatedness != null && { relatedness }),
  }));
  if (parser === 'regex') restaurants.sort((a, b) => rank(b) - rank(a) || a.deliveryMinutes - b.deliveryMinutes);
  return restaurants.slice(0, MAX_RECOMMENDED_RESTAURANTS);
}

const oneHot = (options, chosen) => makeAnswer(options, (k) => Number(chosen.includes(k)), chosen);

function parseRegex({ outside, inside }) {
  const answer = (options, text, noFoodTypeKey) => {
    const types = Object.keys(FOOD_TYPE_KEYWORDS).filter((t) => FOOD_TYPE_KEYWORDS[t].some((w) => text.includes(w)));
    return oneHot(options, types.length ? types : [noFoodTypeKey]);
  };
  return {
    type: answer(TYPE_OPTIONS, outside, 'unspecified'),
    unwanted: answer(UNWANTED_OPTIONS, inside, 'none'),
  };
}

const rad = (deg) => (deg * Math.PI) / 180;
function distanceKm(lat, lng) {
  const a =
    Math.sin(rad(lat - USER_LOCATION.lat) / 2) ** 2 +
    Math.cos(rad(USER_LOCATION.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - USER_LOCATION.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

// Every restaurant's menu items with their food types, ordered by id, which is not seed order.
export function readMenuItems(db) {
  return db
    .prepare(
      `SELECT m.id, m.name, m.price, r.id AS restaurant_id, r.name AS restaurant_name, r.lat, r.lng, r.prep_minutes,
        (SELECT json_group_array(food_type_id) FROM menu_item_food_type WHERE menu_item_id = m.id) AS food_types,
        (SELECT json_group_array(category_id) FROM restaurant_category WHERE restaurant_id = r.id) AS categories
      FROM menu_item m JOIN restaurant r ON r.id = m.restaurant_id ORDER BY m.id`,
    )
    .all()
    .map((row) => ({ ...row, foodTypes: JSON.parse(row.food_types), categories: JSON.parse(row.categories) }));
}

const hasWantedFoodType = ({ foodTypes }, { type }) => type.chosen.includes('unspecified') || foodTypes.some((t) => type.chosen.includes(t));

function toMenuItem(item) {
  const km = distanceKm(item.lat, item.lng);
  return {
    id: item.id,
    name: item.name,
    price: item.price,
    foodTypes: item.foodTypes,
    restaurant: { id: item.restaurant_id, name: item.restaurant_name, categories: item.categories },
    distanceKm: km,
    deliveryMinutes: item.prep_minutes + MINUTES_PER_KM * km,
  };
}

function matchMenuItems(items, answers) {
  return items.map((item) => {
    const factors = {
      type: hasWantedFoodType(item, answers) ? 1 : 0,
      exclusion: item.foodTypes.some((t) => answers.unwanted.chosen.includes(t)) ? 0 : 1,
    };
    return { ...toMenuItem(item), factors, confidence: factors.type * factors.exclusion };
  });
}
