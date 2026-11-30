// The search module: the one function the page and the tests call.
//
// search(db, query, parser, { apiKey, maxPrice, maxMinutes, tokenizerUrl }) -> Promise<result>, parser is 'regex' or 'jev'.
// maxPrice (บาท) and maxMinutes (delivery time) are the page's filters: a number ≥ 0, or null / undefined for no filter.
// tokenizerUrl is the tokenizer server's address, default 127.0.0.1:8765. The search throws when the tokenizer fails.
// result = {
//   split: { outside, inside }: the text outside every negation scope and the text inside them (split.js).
//   answers: { type, unwanted }, each { chosen: [key], probabilities: { key: P } }. Neither has a confidence.
//     type keys: TYPE_OPTIONS, unwanted keys: UNWANTED_OPTIONS (Thai labels in constants.js).
//     Regex puts P = 1 on every option it found (type may find several) and 0 elsewhere.
//     Both parsers read their type answer from split.outside and their unwanted answer from split.inside.
//     Jev's P is each food type's noul probability; every food type over A13 is chosen. unspecified and none are not
//     asked: each is chosen, with P = 1, when no food type is, and has P = 0 otherwise.
//   raw: Jev: { wanted, unwanted }, the parser call for each part of the split, each { request, response } (the exact
//     JSON sent and received) or null for an empty part. Regex: { request, response }: { query } and the answers.
//   relatednessRaw: { request, response } of the relatedness call after the Jev parser; null after the Regex parser,
//     or when no menu item reaches the gate (A11): then the call is skipped and no menu items are shown.
//   menuItems: [{ id, name, price, foodTypes: [key], restaurant: { id, name, categories: [key] },
//                 distanceKm, deliveryMinutes, factors: { type, exclusion }, confidence, relatedness }]
//     type is 1 when the menu item has a chosen wanted food type or unspecified is chosen, else 0.
//     exclusion is 0 when the menu item has a chosen unwanted food type, else 1.
//     confidence = type × exclusion (0 or 1), only ≥ A6 and within the filters, highest first, then cheapest, then fastest.
//     After the Jev parser: only confidence ≥ A11, and relatedness = P(yes) of its name's relatedness question (A12),
//     sorted by relatedness first. After the Regex parser there is no relatedness.
//   restaurants: [{ id, name, categories: [key], distanceKm, deliveryMinutes, confidence, relatedness }]
//     those of its best menu item, its first in menuItems; at most A7, highest confidence first, then fastest.
//     After the Jev parser: in the order of their best menu items in menuItems. After the Regex parser there is no relatedness.
// }
// Numbers are unrounded; the page formats them.
import {
  FOOD_TYPE_KEYWORDS,
  MAX_RECOMMENDED_RESTAURANTS,
  MIN_MATCH_CONFIDENCE,
  MINUTES_PER_KM,
  PARSERS,
  RELATEDNESS_GATE,
  TOKENIZER_PORT,
  tokenizerAddress,
  TYPE_OPTIONS,
  UNWANTED_OPTIONS,
  USER_LOCATION,
} from './constants.js';
import { askRelatedness, makeAnswer, parseJev } from './jev.js';
import { splitQuery } from './split.js';

export async function search(db, query, parser, { apiKey, maxPrice, maxMinutes, tokenizerUrl = tokenizerAddress(TOKENIZER_PORT) } = {}) {
  if (!Object.hasOwn(PARSERS, parser)) throw new Error(`Unknown parser "${parser}"`);
  checkFilter('maxPrice', maxPrice);
  checkFilter('maxMinutes', maxMinutes);
  // Before either parser reads food types.
  const split = await splitQuery(query, tokenizerUrl);
  let answers, raw;
  if (parser === 'jev') {
    ({ answers, raw } = await parseJev(split, apiKey));
  } else {
    answers = parseRegex(split);
    raw = { request: { query }, response: answers };
  }
  const within = (value, max) => max == null || value <= max;
  let menuItems = matchMenuItems(readMenuItems(db), answers).filter(
    (m) => m.confidence >= MIN_MATCH_CONFIDENCE && within(m.price, maxPrice) && within(m.deliveryMinutes, maxMinutes),
  );
  let relatednessRaw = null;
  if (parser === 'jev') {
    menuItems = menuItems.filter((m) => m.confidence >= RELATEDNESS_GATE);
    if (menuItems.length) {
      const relatednessCall = await askRelatedness(query, [...new Set(menuItems.map((m) => m.name))], apiKey);
      relatednessRaw = relatednessCall.raw;
      for (const m of menuItems) m.relatedness = relatednessCall.relatedness[m.name];
    }
  }
  menuItems.sort((a, b) => rank(b) - rank(a) || b.confidence - a.confidence || a.price - b.price || a.deliveryMinutes - b.deliveryMinutes);
  return { split, answers, raw, relatednessRaw, menuItems, restaurants: recommend(menuItems) };
}

// The parser's ranking key for menu items and recommended restaurants: relatedness after the Jev parser,
// match confidence after the Regex parser (no relatedness).
const rank = (x) => x.relatedness ?? x.confidence;

// Filters come from the page's URL, so reject anything that is not a number ≥ 0.
function checkFilter(name, value) {
  if (value != null && !(Number.isFinite(value) && value >= 0)) throw new Error(`${name} must be a number ≥ 0, got ${value}`);
}

// A restaurant's match confidence and relatedness are those of its best shown menu item; menuItems is already sorted best first.
function recommend(menuItems) {
  const best = new Map();
  for (const m of menuItems) if (!best.has(m.restaurant.id)) best.set(m.restaurant.id, m);
  const restaurants = [...best.values()].map(({ restaurant, distanceKm, deliveryMinutes, confidence, relatedness }) => ({
    ...restaurant,
    distanceKm,
    deliveryMinutes,
    confidence,
    ...(relatedness != null && { relatedness }),
  }));
  // After the Jev parser, restaurants keep the order of their best menu items (the Map keeps first-seen order),
  // so the first one sells the first menu item. After the Regex parser: highest match confidence first, then fastest.
  if (restaurants[0]?.relatedness == null) restaurants.sort((a, b) => rank(b) - rank(a) || a.deliveryMinutes - b.deliveryMinutes);
  return restaurants.slice(0, MAX_RECOMMENDED_RESTAURANTS);
}

const oneHot = (options, chosen) => makeAnswer(options, (k) => Number(chosen.includes(k)), chosen);

// Keywords outside the negation scopes are wanted food types, keywords inside them unwanted.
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

// Every menu item with its food types, and its restaurant's position, prep minutes and categories.
function readMenuItems(db) {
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

function matchMenuItems(items, answers) {
  const wanted = answers.type.chosen;
  return items.map((item) => {
    const { foodTypes } = item;
    const km = distanceKm(item.lat, item.lng);
    const factors = {
      type: wanted.includes('unspecified') || foodTypes.some((t) => wanted.includes(t)) ? 1 : 0,
      exclusion: foodTypes.some((t) => answers.unwanted.chosen.includes(t)) ? 0 : 1,
    };
    return {
      id: item.id,
      name: item.name,
      price: item.price,
      foodTypes,
      restaurant: { id: item.restaurant_id, name: item.restaurant_name, categories: item.categories },
      distanceKm: km,
      deliveryMinutes: item.prep_minutes + MINUTES_PER_KM * km,
      factors,
      confidence: factors.type * factors.exclusion,
    };
  });
}
