// The search module: the one function the page and the tests call.
//
// search(db, query, parser, { apiKey }) -> Promise<result>, parser is 'regex' or 'jev'.
// result = {
//   answers: { type, unwanted, budget, urgency }, each { chosen: [key], confidence, probabilities: { key: P } }
//     type keys: TYPE_OPTIONS, unwanted keys: UNWANTED_OPTIONS, budget keys: BUDGET_LEVELS, urgency keys: URGENCY_LEVELS
//     (Thai labels in constants.js).
//     Regex puts P = 1 on every option it found (type may find several) and 0 elsewhere; confidence is 1.
//     Regex always answers unwanted with none.
//   raw: { request, response }   Jev: the exact JSON sent and received. Regex: { query } and the answers.
//   priceCap: N | null   A9 price number; when set, the budget factor is 1 or 0 against it (answers.budget is kept).
//   menuItems: [{ id, name, price, foodTypes: [key], restaurant: { id, name, categories: [key] },
//                 distanceKm, deliveryMinutes, factors: { type, exclusion, budget, urgency }, confidence }]
//     confidence = type × exclusion × budget × urgency, only ≥ A6, highest first, then cheapest.
//   restaurants: [{ id, name, categories: [key], distanceKm, deliveryMinutes, confidence }]
//     confidence and delivery time of its best menu item, at most A7, highest first, then fastest.
// }
// Numbers are unrounded; the page formats them.
import {
  BUDGET_LEVELS,
  BUDGET_PRICE_SHARE,
  BUDGET_WORDS,
  FOOD_TYPE_KEYWORDS,
  FOOD_TYPES,
  MAX_RECOMMENDED_RESTAURANTS,
  MIN_MATCH_CONFIDENCE,
  MINUTES_PER_KM,
  PARSERS,
  PRICE_NUMBER_WORDS,
  QUESTION_OPTIONS,
  URGENCY_LEVELS,
  URGENCY_MAX_MINUTES,
  URGENCY_WORDS,
  USER_LOCATION,
} from './constants.js';
import { makeAnswer, parseJev } from './jev.js';

export async function search(db, query, parser, { apiKey } = {}) {
  if (!Object.hasOwn(PARSERS, parser)) throw new Error(`Unknown parser "${parser}"`);
  let answers, raw;
  if (parser === 'jev') {
    ({ answers, raw } = await parseJev(query, apiKey));
  } else {
    answers = parseRegex(query);
    raw = { request: { query }, response: answers };
  }
  const priceCap = parsePriceNumber(query);
  const menuItems = matchMenuItems(readMenuItems(db), answers, priceCap)
    .filter((m) => m.confidence >= MIN_MATCH_CONFIDENCE)
    .sort((a, b) => b.confidence - a.confidence || a.price - b.price);
  return { answers, raw, priceCap, menuItems, restaurants: recommend(menuItems) };
}

// A restaurant's match confidence is that of its best shown menu item; menuItems is already sorted best first.
function recommend(menuItems) {
  const best = new Map();
  for (const m of menuItems) if (!best.has(m.restaurant.id)) best.set(m.restaurant.id, m);
  return [...best.values()]
    .map(({ restaurant, distanceKm, deliveryMinutes, confidence }) => ({ ...restaurant, distanceKm, deliveryMinutes, confidence }))
    .sort((a, b) => b.confidence - a.confidence || a.deliveryMinutes - b.deliveryMinutes)
    .slice(0, MAX_RECOMMENDED_RESTAURANTS);
}

const PRICE_WORD = PRICE_NUMBER_WORDS.join('|');
const PRICE_NUMBER = new RegExp(`(?:${PRICE_WORD})\\s*(\\d[\\d,]*)|(\\d[\\d,]*)\\s*(?:${PRICE_WORD})`, 'g');

// Two price numbers in one query: the lower (stricter) one wins.
function parsePriceNumber(query) {
  const found = [...query.matchAll(PRICE_NUMBER)].map((m) => Number((m[1] ?? m[2]).replaceAll(',', '')));
  return found.length ? Math.min(...found) : null;
}

const oneHot = (options, chosen) => makeAnswer(options, (k) => Number(chosen.includes(k)), 1, chosen);

// The strictest level any word names, or the loosest level when no word is found.
function strictestLevel(query, words, levels) {
  const order = Object.keys(levels);
  const levelOf = Object.fromEntries(Object.entries(words).flatMap(([level, ws]) => ws.map((w) => [w, level])));
  // Longest phrase first, so 'ไม่รีบ' is taken whole before 'รีบ' can match inside it.
  const pattern = new RegExp(Object.keys(levelOf).sort((a, b) => b.length - a.length).join('|'), 'g');
  const found = [...query.matchAll(pattern)].map(([w]) => order.indexOf(levelOf[w]));
  return order[Math.max(0, ...found)];
}

function parseRegex(query) {
  const types = Object.keys(FOOD_TYPE_KEYWORDS).filter((t) => FOOD_TYPE_KEYWORDS[t].some((w) => query.includes(w)));
  const chosen = {
    type: types.length ? types : ['unspecified'],
    // No negation words: unwanted keywords still read as wanted above.
    unwanted: ['none'],
    budget: [strictestLevel(query, BUDGET_WORDS, BUDGET_LEVELS)],
    urgency: [strictestLevel(query, URGENCY_WORDS, URGENCY_LEVELS)],
  };
  return Object.fromEntries(Object.entries(QUESTION_OPTIONS).map(([q, options]) => [q, oneHot(options, chosen[q])]));
}

const rad = (deg) => (deg * Math.PI) / 180;
function distanceKm(lat, lng) {
  const a =
    Math.sin(rad(lat - USER_LOCATION.lat) / 2) ** 2 +
    Math.cos(rad(USER_LOCATION.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - USER_LOCATION.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

// Sum of P over the levels whose limit allows the value; a null limit allows anything.
const allowedProbability = (probabilities, limits, value) =>
  Object.entries(probabilities).reduce((sum, [level, p]) => (limits[level] == null || value <= limits[level] ? sum + p : sum), 0);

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

function matchMenuItems(items, answers, priceCap) {
  const pricesByType = {};
  for (const item of items) for (const t of item.foodTypes) (pricesByType[t] ??= []).push(item.price);
  for (const prices of Object.values(pricesByType)) prices.sort((a, b) => a - b);
  // Nearest-rank: the highest price within the cheapest `share` of the food type's menu items.
  const capOf = (type, share) => pricesByType[type][Math.ceil(share * pricesByType[type].length) - 1];
  const typeProbabilities = answers.type.probabilities;
  // Dividing by the top food type reads all of a split across several unwanted food types as unwanted.
  const unwantedProbabilities = answers.unwanted.probabilities;
  const top = Math.max(...Object.keys(FOOD_TYPES).map((t) => unwantedProbabilities[t]));
  const unwantedShare = (t) => (top ? ((1 - unwantedProbabilities.none) * unwantedProbabilities[t]) / top : 0);
  return items.map((item) => {
    const { foodTypes } = item;
    const km = distanceKm(item.lat, item.lng);
    const deliveryMinutes = item.prep_minutes + MINUTES_PER_KM * km;
    const budgetCaps = Object.fromEntries(
      Object.entries(BUDGET_PRICE_SHARE).map(([level, share]) => [
        level,
        share == null ? null : Math.max(...foodTypes.map((t) => capOf(t, share))),
      ]),
    );
    const factors = {
      type: Math.min(1, foodTypes.reduce((sum, t) => sum + typeProbabilities[t], typeProbabilities.unspecified)),
      exclusion: 1 - Math.max(...foodTypes.map(unwantedShare)),
      budget:
        priceCap == null ? allowedProbability(answers.budget.probabilities, budgetCaps, item.price) : Number(item.price <= priceCap),
      urgency: allowedProbability(answers.urgency.probabilities, URGENCY_MAX_MINUTES, deliveryMinutes),
    };
    return {
      id: item.id,
      name: item.name,
      price: item.price,
      foodTypes,
      restaurant: { id: item.restaurant_id, name: item.restaurant_name, categories: item.categories },
      distanceKm: km,
      deliveryMinutes,
      factors,
      confidence: factors.type * factors.exclusion * factors.budget * factors.urgency,
    };
  });
}
