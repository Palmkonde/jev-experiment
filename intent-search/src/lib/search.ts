// search(db, query, parser, { apiKey, maxPrice, maxMinutes, tokenizerUrl }) -> Promise<result>, parser is 'regex' or 'jev'.
// maxPrice (บาท) and maxMinutes (delivery time) are the page's filters: a number ≥ 0, or null / undefined for no filter.
// tokenizerUrl is the tokenizer server's address, default 127.0.0.1:8765. The search throws when the tokenizer fails.
// result = {
//   split: { outside, inside }: the text outside every negation scope and the text inside them (split.ts).
//   answers: Regex: { type, unwanted, wantedTags, unwantedTags }; Jev: { type } only. Each { chosen: [key], probabilities: { key: P } },
//     no confidence. type keys: TYPE_OPTIONS, unwanted keys: UNWANTED_OPTIONS, tag keys: TAG_OPTIONS (constants.ts).
//     Regex finds tags by substring in what is left of the text once every food type keyword in it is taken out:
//     wantedTags from split.outside, unwantedTags from split.inside; none is chosen when it finds no tag.
//     Regex puts P = 1 on every option it found (type may find several) and 0 elsewhere. It reads type from split.outside
//     and unwanted from split.inside. Jev reads type from split.outside; split.inside goes to the unwanted question instead.
//     Jev's P is each food type's noul probability; every food type over MIN_NOUL_PROBABILITY is chosen. unspecified and none are not
//     asked: each is chosen, with P = 1, when no food type is, and has P = 0 otherwise.
//   raw: Jev: { wanted }, the parser call about split.outside, { request, response } (the exact JSON sent and received)
//     or null when split.outside is empty. Regex: { request, response }: { query } and the answers.
//   relatednessAndUnwantedRaw: { request, response } of the relatedness call after the Jev parser, which also carries the unwanted
//     question when split.inside is not empty; null after the Regex parser, or when no menu item is left to ask about.
//   menuItems: [{ id, name, price, foodTypes: [key], tags: [tag], restaurant: { id, name, categories: [key] }, distanceKm, deliveryMinutes, ... }]
//     After the Regex parser, also factors: { type, tag, exclusion } and confidence:
//       type is 1 when the menu item has a chosen wanted food type or unspecified is chosen, else 0.
//       tag is 1 when the menu item has every wanted tag or none is wanted, 0.5 when it has some, 0 when it has none.
//       exclusion is 0 when the menu item has a chosen unwanted food type or unwanted tag, else 1.
//       confidence = type × tag × exclusion (0, 0.5 or 1), only ≥ MIN_MATCH_CONFIDENCE and within the filters, highest first, then cheapest, then fastest.
//     After the Jev parser, also relatedness, and unwantedProbability when split.inside is not empty: P(yes) of the
//       relatednessQuestion and unwantedQuestion about its name with its tags beside it (nameWithTags). Only menu items with a wanted food type (any when unspecified is chosen),
//       within the filters and with unwantedProbability not over MAX_UNWANTED_PROBABILITY; highest relatedness first,
//       then cheapest, then fastest. No factors and no confidence.
//   hiddenMenuItems: every menu item not in menuItems, with the same fields and the same sort; after the Jev parser one
//     hidden before the relatedness call (no wanted food type, or over a filter) has no relatedness or unwantedProbability.
//   restaurants: [{ id, name, categories: [key], distanceKm, deliveryMinutes, confidence or relatedness, averageStars, reviewCount }]
//     confidence or relatedness are those of its best menu item, its first in menuItems; at most MAX_RECOMMENDED_RESTAURANTS.
//     averageStars and reviewCount are over all its reviews; averageStars is null when it has none.
//     After the Regex parser: highest confidence first, then fastest. After the Jev parser: in the order of their best menu items.
// }
// Numbers are unrounded; the page formats them.
import {
  FOOD_TYPE_KEYWORDS,
  MAX_RECOMMENDED_RESTAURANTS,
  MAX_UNWANTED_PROBABILITY,
  MIN_MATCH_CONFIDENCE,
  MINUTES_PER_KM,
  nameWithTags,
  PARSERS,
  TAG_OPTIONS,
  TAGS,
  TOKENIZER_PORT,
  tokenizerAddress,
  TYPE_OPTIONS,
  UNWANTED_OPTIONS,
  USER_LOCATION,
} from './constants.ts';
import type { DatabaseSync } from 'node:sqlite';
import type { Answers, MenuItem, RatingSummary, RecommendedRestaurant, SearchResult, Split } from './types.ts';
import { askRelatednessAndUnwanted, makeAnswer, parseJev } from './jev.ts';
import { ratings } from './reviews.ts';
import { splitQuery } from './split.ts';

type Options = { apiKey?: string; maxPrice?: number | null; maxMinutes?: number | null; tokenizerUrl?: string };

export async function search(
  db: DatabaseSync,
  query: string,
  parser: string | null,
  { apiKey, maxPrice, maxMinutes, tokenizerUrl = tokenizerAddress(TOKENIZER_PORT) }: Options = {},
): Promise<SearchResult> {
  checkParser(parser);
  checkFilter('maxPrice', maxPrice);
  checkFilter('maxMinutes', maxMinutes);
  const split = await splitQuery(query, tokenizerUrl);
  let answers: Answers;
  let raw: SearchResult['raw'];
  if (parser === 'jev') {
    ({ answers, raw } = await parseJev(split, apiKey));
  } else {
    answers = parseRegex(split);
    raw = { request: { query }, response: answers };
  }
  const within = (value: number, max: number | null | undefined) => max == null || value <= max;
  const passesFilters = (m: MenuItem) => within(m.price, maxPrice) && within(m.deliveryMinutes, maxMinutes);
  let all: MenuItem[];
  let shown: MenuItem[];
  let relatednessAndUnwantedRaw: SearchResult['relatednessAndUnwantedRaw'] = null;
  if (parser === 'jev') {
    all = readMenuItems(db).map(toMenuItem);
    shown = all.filter((m) => hasWantedFoodType(m, answers) && passesFilters(m));
    if (shown.length) {
      const call = await askRelatednessAndUnwanted(query, split.inside, [...new Set(shown.map(nameWithTags))], apiKey);
      relatednessAndUnwantedRaw = call.raw;
      for (const m of shown) {
        m.relatedness = call.relatedness[nameWithTags(m)];
        if (call.unwanted) m.unwantedProbability = call.unwanted[nameWithTags(m)];
      }
      shown = shown.filter((m) => !(m.unwantedProbability! > MAX_UNWANTED_PROBABILITY));
    }
  } else {
    all = matchMenuItems(readMenuItems(db), answers);
    shown = all.filter((m) => m.confidence! >= MIN_MATCH_CONFIDENCE && passesFilters(m));
  }
  const byRank = (a: MenuItem, b: MenuItem) => rank(b) - rank(a) || a.price - b.price || a.deliveryMinutes - b.deliveryMinutes;
  const menuItems = shown.sort(byRank);
  const hiddenMenuItems = all.filter((m) => !shown.includes(m)).sort(byRank);
  const rating = ratings(db);
  const restaurants = recommend(menuItems, parser).map((r) => ({ ...r, ...(rating.get(r.id) ?? { averageStars: null, reviewCount: 0 }) }));
  return { split, answers, raw, relatednessAndUnwantedRaw, menuItems, hiddenMenuItems, restaurants };
}

// A Jev menu item hidden before the relatedness call has no relatedness; it ranks last.
const rank = (x: { relatedness?: number; confidence?: number }) => x.relatedness ?? x.confidence ?? -1;

export function checkParser(parser: string | null): asserts parser is string {
  if (!Object.hasOwn(PARSERS, parser as string)) throw new Error(`Unknown parser "${parser}"`);
}

function checkFilter(name: string, value: number | null | undefined) {
  if (value != null && !(Number.isFinite(value) && value >= 0)) throw new Error(`${name} must be a number ≥ 0, got ${value}`);
}

function recommend(sortedMenuItems: MenuItem[], parser: string): Omit<RecommendedRestaurant, keyof RatingSummary>[] {
  const best = new Map<string, MenuItem>();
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

const oneHot = (options: Record<string, string>, chosen: string[]) => makeAnswer(options, (k) => Number(chosen.includes(k)), chosen);

function parseRegex({ outside, inside }: Split) {
  const answer = (options: Record<string, string>, text: string, noFoodTypeKey: string) => {
    const types = Object.keys(FOOD_TYPE_KEYWORDS).filter((t) => FOOD_TYPE_KEYWORDS[t]!.some((w) => text.includes(w)));
    return oneHot(options, types.length ? types : [noFoodTypeKey]);
  };
  const tagAnswer = (text: string) => {
    const rest = withoutFoodTypeKeywords(text);
    const tags = TAGS.filter((t) => rest.includes(t));
    return oneHot(TAG_OPTIONS, tags.length ? tags : ['none']);
  };
  return {
    type: answer(TYPE_OPTIONS, outside, 'unspecified'),
    unwanted: answer(UNWANTED_OPTIONS, inside, 'none'),
    wantedTags: tagAnswer(outside),
    unwantedTags: tagAnswer(inside),
  };
}

// text with every food type keyword in it cut out, overlapping ones too ("ข้าวมันไก่ทอด" leaves nothing); the pieces
// left are joined by a space so that no tag is found across a cut.
export function withoutFoodTypeKeywords(text: string) {
  const cut = new Array<boolean>(text.length).fill(false);
  for (const w of Object.values(FOOD_TYPE_KEYWORDS).flat()) {
    for (let i = text.indexOf(w); i !== -1; i = text.indexOf(w, i + 1)) cut.fill(true, i, i + w.length);
  }
  return [...text].map((c, i) => (cut[i] ? ' ' : c)).join('');
}

const rad = (deg: number) => (deg * Math.PI) / 180;
function distanceKm(lat: number, lng: number) {
  const a =
    Math.sin(rad(lat - USER_LOCATION.lat) / 2) ** 2 +
    Math.cos(rad(USER_LOCATION.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - USER_LOCATION.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

type Row = {
  id: string;
  name: string;
  price: number;
  restaurant_id: string;
  restaurant_name: string;
  lat: number;
  lng: number;
  prep_minutes: number;
  food_types: string;
  tags: string;
  categories: string;
};

// Every restaurant's menu items with their food types and tags, ordered by id, which is not seed order.
export function readMenuItems(db: DatabaseSync) {
  const rows = db
    .prepare(
      `SELECT m.id, m.name, m.price, r.id AS restaurant_id, r.name AS restaurant_name, r.lat, r.lng, r.prep_minutes,
        (SELECT json_group_array(food_type_id) FROM menu_item_food_type WHERE menu_item_id = m.id) AS food_types,
        (SELECT json_group_array(tag) FROM menu_item_tag WHERE menu_item_id = m.id) AS tags,
        (SELECT json_group_array(category_id) FROM restaurant_category WHERE restaurant_id = r.id) AS categories
      FROM menu_item m JOIN restaurant r ON r.id = m.restaurant_id ORDER BY m.id`,
    )
    .all() as Row[];
  return rows.map((row) => ({ ...row, foodTypes: JSON.parse(row.food_types) as string[], tags: tagListOrder(JSON.parse(row.tags)), categories: JSON.parse(row.categories) as string[] }));
}

// Tags in tag list order, whatever order SQLite gives them in.
const tagListOrder = (tags: string[]) => TAGS.filter((t) => tags.includes(t));

const hasWantedFoodType = ({ foodTypes }: { foodTypes: string[] }, { type }: Answers) => type.chosen.includes('unspecified') || foodTypes.some((t) => type.chosen.includes(t));

function toMenuItem(item: ReturnType<typeof readMenuItems>[number]): MenuItem {
  const km = distanceKm(item.lat, item.lng);
  return {
    id: item.id,
    name: item.name,
    price: item.price,
    foodTypes: item.foodTypes,
    tags: item.tags,
    restaurant: { id: item.restaurant_id, name: item.restaurant_name, categories: item.categories },
    distanceKm: km,
    deliveryMinutes: item.prep_minutes + MINUTES_PER_KM * km,
  };
}

function matchMenuItems(items: ReturnType<typeof readMenuItems>, answers: Answers) {
  const wanted = answers.wantedTags!.chosen.filter((t) => t !== 'none');
  return items.map((item) => {
    const had = wanted.filter((t) => item.tags.includes(t)).length;
    const factors = {
      type: hasWantedFoodType(item, answers) ? 1 : 0,
      tag: had === wanted.length ? 1 : had ? 0.5 : 0,
      exclusion: hasUnwanted(item, answers.unwanted!.chosen, answers.unwantedTags!.chosen) ? 0 : 1,
    };
    return { ...toMenuItem(item), factors, confidence: factors.type * factors.tag * factors.exclusion };
  });
}

export const hasUnwanted = ({ foodTypes, tags }: { foodTypes: string[]; tags: string[] }, unwantedFoodTypes: string[], unwantedTags: string[]) =>
  foodTypes.some((t) => unwantedFoodTypes.includes(t)) || tags.some((t) => unwantedTags.includes(t));
