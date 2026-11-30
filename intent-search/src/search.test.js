import { createServer } from 'node:http';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { TYPE_OPTIONS, UNWANTED_OPTIONS } from './constants.js';
import { loadDb } from './db.js';
import { search } from './search.js';

const db = loadDb(':memory:');
const realFetch = fetch;
// The tokenizer server Vitest's global setup started or reused.
const tokenizerUrl = inject('tokenizerUrl');
const regex = (query, filters) => search(db, query, 'regex', { tokenizerUrl, ...filters });
const ids = (items) => items.map((m) => m.id);
const shownTypes = (menuItems) => menuItems.flatMap((m) => m.foodTypes);
// One wanted and one unwanted noul per food type, written out by hand.
const WANTED_KEYS = [
  'type_fried_chicken',
  'type_chicken_rice',
  'type_kaphrao',
  'type_fried_rice',
  'type_noodles',
  'type_som_tam',
  'type_larb',
  'type_pork_leg_rice',
  'type_red_crispy_pork',
  'type_suki_shabu',
  'type_sushi_japanese',
  'type_burger_pizza',
  'type_tom_yum',
  'type_dessert',
  'type_drink',
];
const UNWANTED_KEYS = [
  'unwanted_fried_chicken',
  'unwanted_chicken_rice',
  'unwanted_kaphrao',
  'unwanted_fried_rice',
  'unwanted_noodles',
  'unwanted_som_tam',
  'unwanted_larb',
  'unwanted_pork_leg_rice',
  'unwanted_red_crispy_pork',
  'unwanted_suki_shabu',
  'unwanted_sushi_japanese',
  'unwanted_burger_pizza',
  'unwanted_tom_yum',
  'unwanted_dessert',
  'unwanted_drink',
];

describe('Regex parser search', () => {
  it('"ไก่ทอด" with no filters shows all 14 ไก่ทอด menu items, even the priciest and the 40 min one', async () => {
    const result = await regex('ไก่ทอด');
    expect(result.menuItems).toHaveLength(14);
    expect(ids(result.menuItems)).toEqual(expect.arrayContaining(['fried-chicken-139', 'fried-chicken-far-85']));
    for (const m of result.menuItems) {
      expect(m.factors).toEqual({ type: 1, exclusion: 1 });
      expect(m.confidence).toBe(1);
    }
  });

  it('reads no price or speed words from the query: only the filters limit price and delivery time', async () => {
    const result = await regex('อยากกินไก่ทอดเร็วๆ ราคาไม่แพง ไม่เกิน 90 บาท');
    expect(Object.keys(result.answers)).toEqual(['type', 'unwanted']);
    expect(result.menuItems).toHaveLength(14);
  });

  describe('"ข้าวไก่ทอด" with the filters ราคาไม่เกิน 90 บาท and ส่งภายใน 30 นาที', async () => {
    const result = await regex('ข้าวไก่ทอด', { maxPrice: 90, maxMinutes: 30 });
    const shown = ids(result.menuItems);

    it('hides the 95 and 139 บาท ไก่ทอด, over the price filter', () => {
      expect(shown).not.toContain('fried-chicken-95');
      expect(shown).not.toContain('fried-chicken-139');
    });

    it('hides the 85 บาท ไก่ทอด that is 40 min away, over the delivery time filter', () => {
      expect(shown).not.toContain('fried-chicken-far-85');
    });

    it('shows the planted ไก่ทอด menu items by food type, not name, cheapest first', () => {
      const planted = ['khao-man-kai-tod-55', 'fried-chicken-with-rice-60', 'fried-chicken-65', 'garlic-fried-chicken-rice-70'];
      expect(shown.filter((id) => planted.includes(id))).toEqual(planted);
      const prices = result.menuItems.map((m) => m.price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    it('shows the 65 บาท ไก่ทอด card: restaurant, about 2 km and 14 min, both factors 1', () => {
      const card = result.menuItems.find((m) => m.id === 'fried-chicken-65');
      expect(card).toMatchObject({
        price: 65,
        restaurant: { id: 'near-fried-chicken', name: 'ไก่ทอดหาดใหญ่ป้าแดง' },
        factors: { type: 1, exclusion: 1 },
        confidence: 1,
      });
      expect(card.distanceKm).toBeCloseTo(2, 1);
      expect(card.deliveryMinutes).toBeCloseTo(14, 0);
    });
  });

  it('keeps a menu item priced exactly at the price filter', async () => {
    const { menuItems } = await regex('ไก่ทอด', { maxPrice: 65 });
    expect(ids(menuItems)).toContain('fried-chicken-65');
    for (const m of menuItems) expect(m.price).toBeLessThanOrEqual(65);
  });

  it('applies the filters to every food type when the query names none', async () => {
    const { menuItems } = await regex('อยากกินอะไรก็ได้', { maxPrice: 100, maxMinutes: 20 });
    expect(menuItems.length).toBeGreaterThan(0);
    expect(ids(menuItems)).not.toContain('shabu-599');
    for (const m of menuItems) {
      expect(m.price).toBeLessThanOrEqual(100);
      expect(m.deliveryMinutes).toBeLessThanOrEqual(20);
    }
  });

  it.each([-1, NaN])('rejects a filter of %s', async (bad) => {
    await expect(regex('ไก่ทอด', { maxPrice: bad })).rejects.toThrow('maxPrice must be a number ≥ 0');
    await expect(regex('ไก่ทอด', { maxMinutes: bad })).rejects.toThrow('maxMinutes must be a number ≥ 0');
  });

  it('answers the unwanted food type question with ไม่มี at 100% when the query has no negation word', async () => {
    const { unwanted } = (await regex('ไก่ทอด')).answers;
    expect(Object.keys(unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    expect(unwanted.chosen).toEqual(['none']);
    expect(unwanted).not.toHaveProperty('confidence');
    for (const [k, p] of Object.entries(unwanted.probabilities)) expect(p).toBe(k === 'none' ? 1 : 0);
  });

  it('answers the wanted food type question with the food types found and no confidence', async () => {
    const { type } = (await regex('ข้าวขาหมู')).answers;
    expect(type.chosen).toEqual(['pork_leg_rice']);
    expect(type).not.toHaveProperty('confidence');
  });

  it('asks no relatedness question: relatednessRaw is null and no menu item or recommended restaurant has relatedness', async () => {
    const result = await regex('เครื่องดื่ม');
    expect(result.relatednessRaw).toBeNull();
    expect(result.menuItems).toHaveLength(17);
    for (const m of result.menuItems) expect(m).not.toHaveProperty('relatedness');
    expect(result.restaurants).toHaveLength(5);
    for (const r of result.restaurants) expect(r).not.toHaveProperty('relatedness');
  });

  it('gives every menu item an exclusion factor of 1', async () => {
    const { menuItems } = await regex('อยากกินอะไรก็ได้');
    expect(menuItems).toHaveLength(95);
    for (const m of menuItems) {
      expect(m.factors).toEqual({ type: 1, exclusion: 1 });
      expect(m.confidence).toBe(1);
    }
  });

  it('breaks a full tie in match confidence and price by the faster delivery time', async () => {
    // The four น้ำเก๊กฮวย are 20 บาท each; the seed lists far-fried-chicken (the slowest) first.
    const kekHuay = (await regex('เครื่องดื่ม')).menuItems.filter((m) => m.name === 'น้ำเก๊กฮวย');
    expect(kekHuay).toHaveLength(4);
    const minutes = kekHuay.map((m) => m.deliveryMinutes);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
  });

  it('"อะไรก็ได้ที่ไม่ใช่ไก่ทอด" hides every ไก่ทอด menu item', async () => {
    const { split, answers, menuItems } = await regex('อะไรก็ได้ที่ไม่ใช่ไก่ทอด');
    expect(split).toEqual({ outside: 'อะไรก็ได้ที่', inside: 'ไก่ทอด' });
    expect(answers.type.chosen).toEqual(['unspecified']);
    expect(answers.unwanted.chosen).toEqual(['fried_chicken']);
    expect(answers.unwanted.probabilities).toMatchObject({ fried_chicken: 1, none: 0 });
    // 95 seed menu items, less the 14 with ไก่ทอด.
    expect(menuItems).toHaveLength(81);
    expect(shownTypes(menuItems)).not.toContain('fried_chicken');
  });

  describe('recommended restaurants', () => {
    it('break a tie in match confidence by the faster delivery time', async () => {
      const { restaurants } = await regex('ข้าวขาหมู');
      expect(restaurants).toHaveLength(2);
      expect(restaurants[0]).toMatchObject({ id: 'kha-moo-fast', name: 'ข้าวขาหมูเจ้าเก่าอารีย์', categories: ['made_to_order'], confidence: 1 });
      expect(restaurants[0].deliveryMinutes).toBeCloseTo(13, 0);
      expect(restaurants[0].distanceKm).toBeCloseTo(1, 1);
      expect(restaurants[1]).toMatchObject({ id: 'kha-moo-slow', confidence: 1 });
      expect(restaurants[1].deliveryMinutes).toBeCloseTo(18, 0);
    });

    it('rank a restaurant by its best menu item, even when its others are hidden', async () => {
      const recommended = ids((await regex('ข้าวไก่ทอด', { maxMinutes: 30 })).restaurants);
      expect(recommended).toContain('near-fried-chicken');
      // Its only ไก่ทอด is 40 min away.
      expect(recommended).not.toContain('far-fried-chicken');
    });

    it('show at most 5, fastest first among equal matches', async () => {
      const { restaurants } = await regex('ไก่ทอด');
      expect(restaurants).toHaveLength(5);
      const minutes = restaurants.map((r) => r.deliveryMinutes);
      expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    });
  });
});

// The split and the Regex parser's reading of it, through the real tokenizer server. `wanted` and `unwanted` are the two
// answers' chosen options; `shown` and `hidden` are planted menu items.
describe('negation scopes, with the Regex parser', () => {
  const dessert = ['bua-loy-1', 'cafe-tai-ton-mai-1'];
  const drink = ['cafe-tai-ton-mai-4', 'burger-baan-suan-5'];
  const friedChicken = ['fried-chicken-65', 'khao-man-kai-tod-55'];
  const pizza = ['pizza-tao-tan-1', 'burger-baan-suan-1'];
  const friedRice = ['krua-pa-nid-3'];

  it.each([
    {
      query: 'ของหวานไม่เอาเครื่องดื่ม', outside: 'ของหวาน', inside: 'เครื่องดื่ม',
      wanted: ['dessert'], unwanted: ['drink'], shown: dessert, hidden: [...drink, ...friedChicken],
    },
    {
      query: 'ของหวาน ไม่เอาเครื่องดื่ม', outside: 'ของหวาน', inside: 'เครื่องดื่ม',
      wanted: ['dessert'], unwanted: ['drink'], shown: dessert, hidden: [...drink, ...friedChicken],
    },
    {
      query: 'ไม่เอาไก่ทอดเอาข้าวผัด', outside: 'เอาข้าวผัด', inside: 'ไก่ทอด',
      wanted: ['fried_rice'], unwanted: ['fried_chicken'], shown: friedRice, hidden: [...friedChicken, ...dessert],
    },
    {
      query: 'ไม่เอาไก่ทอดขอข้าวผัด', outside: 'ขอข้าวผัด', inside: 'ไก่ทอด',
      wanted: ['fried_rice'], unwanted: ['fried_chicken'], shown: friedRice, hidden: [...friedChicken, ...dessert],
    },
    {
      query: 'ไม่อยากกินไก่ทอดอยากกินข้าวผัด', outside: 'อยากกินข้าวผัด', inside: 'ไก่ทอด',
      wanted: ['fried_rice'], unwanted: ['fried_chicken'], shown: friedRice, hidden: [...friedChicken, ...dessert],
    },
    {
      query: 'ไม่เอาไก่ทอดพิซซ่า', outside: '', inside: 'ไก่ทอดพิซซ่า',
      wanted: ['unspecified'], unwanted: ['fried_chicken', 'burger_pizza'],
      shown: ['near-chicken-rice-2', ...dessert], hidden: [...friedChicken, ...pizza],
    },
    // ของ starts with ขอ, a scope-ending word: only a whole word ends a negation scope.
    {
      query: 'ไม่เอาของหวาน', outside: '', inside: 'ของหวาน',
      wanted: ['unspecified'], unwanted: ['dessert'], shown: [...friedChicken, ...drink], hidden: dessert,
    },
    {
      query: 'อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่', outside: 'อะไรก็ได้ที่', inside: 'พิซซ่ากับข้าวมันไก่',
      wanted: ['unspecified'], unwanted: ['chicken_rice', 'burger_pizza'],
      shown: ['fried-chicken-65'], hidden: [...pizza, 'near-chicken-rice-2', 'khao-man-kai-tod-55'],
    },
    {
      query: 'ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า', outside: 'ข้าวอะไรก็ได้ที่', inside: 'เครื่องดื่มไก่ทอดพิซซ่า',
      wanted: ['unspecified'], unwanted: ['fried_chicken', 'burger_pizza', 'drink'],
      // ส้มตำไทย and a ก๋วยเตี๋ยว.
      shown: ['near-fried-chicken-6', 'boat-noodle-1'], hidden: [...drink, ...friedChicken, ...pizza],
    },
    // ยกเว้น and ไม่กิน; two negation scopes are joined with a space.
    {
      query: 'ยกเว้นพิซซ่าไม่กินส้มตำ', outside: '', inside: 'พิซซ่า ส้มตำ',
      wanted: ['unspecified'], unwanted: ['som_tam', 'burger_pizza'],
      shown: friedChicken.slice(0, 1), hidden: [...pizza, 'near-fried-chicken-6'],
    },
    // ไม่ on its own is not a negation word.
    {
      query: 'ไก่ทอดไม่รีบ', outside: 'ไก่ทอดไม่รีบ', inside: '',
      wanted: ['fried_chicken'], unwanted: ['none'], shown: friedChicken, hidden: [...dessert, ...drink],
    },
    {
      query: 'เครื่องดื่มที่ไม่ซ่า', outside: 'เครื่องดื่มที่ไม่ซ่า', inside: '',
      wanted: ['drink'], unwanted: ['none'], shown: drink, hidden: [...dessert, ...friedChicken],
    },
  ])('"$query"', async ({ query, outside, inside, wanted, unwanted, shown, hidden }) => {
    const { split, answers, menuItems } = await regex(query);
    expect(split).toEqual({ outside, inside });
    expect(answers.type.chosen).toEqual(wanted);
    expect(answers.unwanted.chosen).toEqual(unwanted);
    expect(ids(menuItems)).toEqual(expect.arrayContaining(shown));
    for (const id of hidden) expect(ids(menuItems)).not.toContain(id);
  });

  // Food type is the finest thing the search filters on: unwanted บิงซู is unwanted ของหวาน (PIPELINE.md Known issues).
  it('"ขอของหวานแต่ไม่เอาบิงซู" wants and rejects ของหวาน, so it shows nothing', async () => {
    const { split, answers, menuItems } = await regex('ขอของหวานแต่ไม่เอาบิงซู');
    expect(split).toEqual({ outside: 'ขอของหวานแต่', inside: 'บิงซู' });
    expect(answers.type.chosen).toEqual(['dessert']);
    expect(answers.unwanted.chosen).toEqual(['dessert']);
    expect(menuItems).toEqual([]);
  });
});

describe('a failing tokenizer server', () => {
  let server;
  afterEach(() => server?.close());

  // An address on this machine that answers every request with `status` and `body`.
  const serve = async (status, body) => {
    server = createServer((req, res) => res.writeHead(status).end(body));
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    return `http://127.0.0.1:${server.address().port}`;
  };

  it.each(['regex', 'jev'])('makes a %s search reject, naming the address where nothing listens', async (parser) => {
    const url = await serve(200, '');
    await new Promise((done) => server.close(done));
    await expect(search(db, 'ไก่ทอด', parser, { apiKey: 'dummy', tokenizerUrl: url })).rejects.toThrow(url);
  });

  it.each([
    [500, '{"words":["ไก่ทอด"]}'],
    [200, 'not JSON'],
    [200, 'null'],
    [200, '{"words":"ไก่ทอด"}'],
    [200, '{"words":[1]}'],
  ])('makes a search reject, naming the address, when it answers %s %s', async (status, body) => {
    const url = await serve(status, body);
    await expect(search(db, 'ไก่ทอด', 'regex', { tokenizerUrl: url })).rejects.toThrow(url);
  });
});

// Canned Jev responses: the call to Jev is stubbed, so these run without the key. They check the 0.5 rule (A13) on
// both questions, the error on a missing or non-number noul, and what each of the two parser requests holds.
describe('Jev parser search (canned responses)', () => {
  afterEach(() => vi.unstubAllGlobals());

  // Text on both sides of a negation word, so both parser requests are sent.
  const bothParts = 'อะไรก็ได้ที่ไม่ใช่ไก่ทอด';
  // The parser requests of the last search, as sent: every Jev call but the relatedness one, whose keys are m0, m1, …
  let sent;
  // Answers every Jev call. `wanted` and `unwanted` are { food type: noul }, every other noul is 0.1.
  // A noul of undefined is left out of the response. No answer goes out before `hold()` resolves.
  const jev = ({ wanted = {}, unwanted = {}, query = bothParts, hold = () => {} } = {}) => {
    sent = [];
    const given = Object.fromEntries([
      ...Object.entries(wanted).map(([t, p]) => [`type_${t}`, p]),
      ...Object.entries(unwanted).map(([t, p]) => [`unwanted_${t}`, p]),
    ]);
    // Only Jev's URL is stubbed: the split still goes to the real tokenizer server.
    vi.stubGlobal('fetch', async (url, init) => {
      if (url !== 'https://api.typesafe.ai/v1/systemone') return realFetch(url, init);
      const request = JSON.parse(init.body);
      if (!('m0' in request.questions)) sent.push(request);
      await hold();
      const answers = Object.fromEntries(
        Object.keys(request.questions).map((key) => [key, { noul: key in given ? given[key] : 0.1 }]),
      );
      return new Response(JSON.stringify({ answers }));
    });
    return search(db, query, 'jev', { apiKey: 'dummy', tokenizerUrl });
  };

  it('does not choose an unwanted food type at exactly 0.5, and does at 0.51', async () => {
    const { answers, menuItems } = await jev({ unwanted: { fried_chicken: 0.5, drink: 0.51 } });
    expect(answers.unwanted.chosen).toEqual(['drink']);
    expect(shownTypes(menuItems)).toContain('fried_chicken');
    expect(shownTypes(menuItems)).not.toContain('drink');
    expect(answers.unwanted).not.toHaveProperty('confidence');
  });

  it('chooses every unwanted food type over 0.5 and hides all their menu items', async () => {
    const { answers, menuItems } = await jev({ unwanted: { burger_pizza: 0.9, chicken_rice: 0.78 } });
    expect(answers.unwanted.chosen).toEqual(['chicken_rice', 'burger_pizza']);
    expect(answers.unwanted.probabilities).toMatchObject({ burger_pizza: 0.9, chicken_rice: 0.78, none: 0 });
    expect(shownTypes(menuItems)).not.toContain('chicken_rice');
    expect(shownTypes(menuItems)).not.toContain('burger_pizza');
    expect(shownTypes(menuItems)).toContain('fried_chicken');
    for (const m of menuItems) expect(m.factors.exclusion).toBe(1);
  });

  it('chooses ไม่มี with P 1 when no food type is over 0.5, and a leak below 0.5 hides nothing', async () => {
    const { answers, menuItems } = await jev({ unwanted: { fried_chicken: 0.49 } });
    expect(answers.unwanted.chosen).toEqual(['none']);
    expect(Object.keys(answers.unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    expect(answers.unwanted.probabilities).toMatchObject({ fried_chicken: 0.49, drink: 0.1, none: 1 });
    expect(menuItems).toHaveLength(95);
  });

  it('hides a menu item with two food types when one of them is unwanted', async () => {
    const { menuItems } = await jev({ unwanted: { chicken_rice: 0.9 } });
    // ข้าวมันไก่ทอด is ข้าวมันไก่ and ไก่ทอด.
    expect(ids(menuItems)).not.toContain('khao-man-kai-tod-55');
    expect(ids(menuItems)).toContain('fried-chicken-65');
  });

  it('does not choose a wanted food type at exactly 0.5, and does at 0.51', async () => {
    const { answers, menuItems } = await jev({ wanted: { fried_chicken: 0.5, drink: 0.51 } });
    expect(answers.type.chosen).toEqual(['drink']);
    expect(menuItems).toHaveLength(17);
    for (const m of menuItems) expect(m.foodTypes).toContain('drink');
    expect(answers.type).not.toHaveProperty('confidence');
  });

  it('chooses every wanted food type over 0.5 and shows all their menu items with match confidence 1', async () => {
    const { answers, menuItems } = await jev({ wanted: { fried_chicken: 0.59, chicken_rice: 0.9 } });
    expect(answers.type.chosen).toEqual(['fried_chicken', 'chicken_rice']);
    expect(answers.type.probabilities).toMatchObject({ fried_chicken: 0.59, chicken_rice: 0.9, unspecified: 0 });
    expect(shownTypes(menuItems)).toEqual(expect.arrayContaining(['fried_chicken', 'chicken_rice']));
    for (const m of menuItems) {
      expect(m.foodTypes.some((t) => ['fried_chicken', 'chicken_rice'].includes(t))).toBe(true);
      expect(m.factors).toEqual({ type: 1, exclusion: 1 });
      expect(m.confidence).toBe(1);
    }
  });

  it('chooses ไม่ระบุ with P 1 when no food type is wanted, and shows everything that is not unwanted', async () => {
    const { answers, menuItems } = await jev({ wanted: { fried_chicken: 0.49 }, unwanted: { drink: 0.9 } });
    expect(answers.type.chosen).toEqual(['unspecified']);
    expect(Object.keys(answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    expect(answers.type.probabilities).toMatchObject({ fried_chicken: 0.49, drink: 0.1, unspecified: 1 });
    // 95 seed menu items, less the 17 drinks.
    expect(menuItems).toHaveLength(78);
    expect(shownTypes(menuItems)).not.toContain('drink');
  });

  it('hides a food type that is both wanted and unwanted', async () => {
    const { menuItems } = await jev({ wanted: { fried_chicken: 0.9 }, unwanted: { fried_chicken: 0.9 } });
    expect(menuItems).toEqual([]);
  });

  it.each([
    ['type_tom_yum', 'wanted', undefined],
    ['type_tom_yum', 'wanted', '0.9'],
    ['unwanted_tom_yum', 'unwanted', undefined],
    ['unwanted_tom_yum', 'unwanted', '0.9'],
  ])('throws an error naming %s when the %s noul is %s', async (key, side, bad) => {
    await expect(jev({ [side]: { tom_yum: bad } })).rejects.toThrow(`"${key}"`);
  });

  it('asks the 15 wanted nouls about the text outside negation and the 15 unwanted ones about the text inside', async () => {
    const { raw } = await jev();
    const { wanted, unwanted } = raw;
    expect(sent).toEqual([wanted.request, unwanted.request]);
    expect(wanted.request).toMatchObject({ state: { query: 'อะไรก็ได้ที่' }, model: 'jev-1.13.0' });
    expect(unwanted.request).toMatchObject({ state: { query: 'ไก่ทอด' }, model: 'jev-1.13.0' });
    expect(Object.keys(wanted.request.questions)).toEqual(WANTED_KEYS);
    expect(Object.keys(unwanted.request.questions)).toEqual(UNWANTED_KEYS);
    for (const q of Object.values(wanted.request.questions)) expect(q.type).toBe('noul');
    expect(wanted.request.questions.type_burger_pizza.instructions).toContain('เบอร์เกอร์/พิซซ่า');
    // One wording for both: the part it is asked about is what makes a food wanted or unwanted.
    expect(Object.values(unwanted.request.questions)).toEqual(Object.values(wanted.request.questions));
    expect(wanted.response.answers.type_drink).toEqual({ noul: 0.1 });
  });

  // A search that waits for one answer before sending the other request never gets past hold(), and times out.
  it('sends the two parser requests at the same time', async () => {
    let calls = 0;
    let release;
    const bothSent = new Promise((done) => (release = done));
    const { raw } = await jev({ hold: () => (++calls === 2 && release(), bothSent) });
    expect(raw.unwanted.request.state).toEqual({ query: 'ไก่ทอด' });
  });

  it('sends one parser request for a query with no negation word, and answers ไม่มี with P 1', async () => {
    const { answers, raw } = await jev({ query: 'อะไรก็ได้', unwanted: { drink: 0.9 } });
    expect(sent).toEqual([raw.wanted.request]);
    expect(raw.unwanted).toBeNull();
    expect(answers.unwanted.chosen).toEqual(['none']);
    expect(Object.keys(answers.unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    for (const [k, p] of Object.entries(answers.unwanted.probabilities)) expect(p).toBe(k === 'none' ? 1 : 0);
  });

  it('sends no wanted request for a query that is only a negation scope, and answers ไม่ระบุ with P 1', async () => {
    const { answers, raw } = await jev({ query: 'ไม่เอาไก่ทอด', wanted: { drink: 0.9 } });
    expect(sent).toEqual([raw.unwanted.request]);
    expect(raw.wanted).toBeNull();
    expect(answers.type.chosen).toEqual(['unspecified']);
    expect(Object.keys(answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    for (const [k, p] of Object.entries(answers.type.probabilities)) expect(p).toBe(k === 'unspecified' ? 1 : 0);
  });
});

// Live Jev API, no mocks (the canned tests above stub the network): each test spends credits, so they run only
// when TYPESAFE_API_KEY is exported.
// Jev's probabilities can move, so these assert loosely: which planted menu items are shown or hidden.
// A search makes its parser calls (in parallel) and then the relatedness call, each with a 10 s timeout.
describe.skipIf(!process.env.TYPESAFE_API_KEY)('Jev parser search (live API)', { timeout: 30_000 }, () => {
  const jev = (query) => search(db, query, 'jev', { apiKey: process.env.TYPESAFE_API_KEY, tokenizerUrl });

  // All 14 are shown only while wanted ไก่ทอด goes over 0.5 (or no food type does) and unwanted ไก่ทอด stays at or
  // under 0.5 (see PIPELINE.md Known issues).
  it('"ไก่ทอด" asks only the wanted question and shows all 14 ไก่ทอด menu items', async () => {
    const result = await jev('ไก่ทอด');
    expect(result.raw.unwanted).toBeNull();
    expect(Object.keys(result.answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    expect(result.menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
  });

  it('"ข้าวไก่ทอด" wants both ข้าวมันไก่ and ไก่ทอด and shows both, ordered by relatedness', async () => {
    const { answers, menuItems } = await jev('ข้าวไก่ทอด');
    expect(answers.type.chosen).toEqual(expect.arrayContaining(['chicken_rice', 'fried_chicken']));
    expect(shownTypes(menuItems)).toEqual(expect.arrayContaining(['chicken_rice', 'fried_chicken']));
    for (const m of menuItems) expect(m.confidence).toBe(1);
    const relatedness = menuItems.map((m) => m.relatedness);
    expect(relatedness).toEqual([...relatedness].sort((a, b) => b - a));
  });

  // A ไม่ about speed or price is not a negation word: the whole query is wanted text.
  it.each(['ไก่ทอดไม่รีบ', 'ไก่ทอดราคาไม่แพง'])('"%s" still shows all 14 ไก่ทอด menu items', async (query) => {
    const { menuItems } = await jev(query);
    expect(menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
  });

  describe('relatedness', () => {
    const fizzy = ['น้ำมะนาวโซดา', 'น้ำแดงโซดา', 'โคล่า'];
    // Each pair of neighbours is in order: the first key whose values differ is higher for the earlier one.
    const expectSortedBy = (list, ...keys) => {
      for (let i = 1; i < list.length; i++) {
        const key = keys.find((k) => k(list[i - 1]) !== k(list[i]));
        if (key) expect(key(list[i - 1])).toBeGreaterThan(key(list[i]));
      }
    };

    // All 17 drinks, and nothing else, are shown only while เครื่องดื่ม is the one wanted food type over 0.5 and unwanted
    // เครื่องดื่ม stays at or under 0.5 (see PIPELINE.md Known issues).
    it.each([
      ['เครื่องดื่มซ่าๆ', 'first', (names) => names.slice(0, 3)],
      ['เครื่องดื่มที่ไม่ซ่า', 'last', (names) => names.slice(-3)],
    ])('"%s" shows all 17 drink menu items, the 3 fizzy drinks %s', async (query, _, pick) => {
      const { menuItems, relatednessRaw, restaurants } = await jev(query);
      expect(menuItems).toHaveLength(17);
      for (const m of menuItems) expect(m.foodTypes).toContain('drink');
      expect(pick(menuItems.map((m) => m.name)).sort()).toEqual([...fizzy].sort());

      // One call: state is the query, the model is pinned, one noul per unique drink name.
      expect(relatednessRaw.request).toMatchObject({ state: { query }, model: 'jev-1.13.0' });
      const questions = Object.values(relatednessRaw.request.questions);
      expect(questions).toHaveLength(12);
      for (const q of questions) expect(q.type).toBe('noul');

      const kekHuay = menuItems.filter((m) => m.name === 'น้ำเก๊กฮวย');
      expect(kekHuay).toHaveLength(4);
      expect(new Set(kekHuay.map((m) => m.relatedness)).size).toBe(1);

      for (const m of menuItems) {
        expect(m.confidence).toBe(1);
        expect(m.relatedness).toBeGreaterThanOrEqual(0);
        expect(m.relatedness).toBeLessThanOrEqual(1);
      }
      // Relatedness highest first, then match confidence highest first, then cheapest, then fastest.
      expectSortedBy(menuItems, (m) => m.relatedness, (m) => m.confidence, (m) => -m.price, (m) => -m.deliveryMinutes);

      // Recommended restaurants follow the menu item order: the first one sells the first menu item, with its relatedness.
      expect(ids(restaurants)).toEqual([...new Set(menuItems.map((m) => m.restaurant.id))].slice(0, 5));
      expect(restaurants[0].relatedness).toBe(menuItems[0].relatedness);
    });
  });

  describe('unwanted food types', () => {
    it('asks the two questions in two pinned-model calls, one per part, with P for every food type plus ไม่มี', async () => {
      const { raw, answers } = await jev('อะไรก็ได้ที่ไม่ใช่ไก่ทอด');
      expect(raw.wanted.request).toMatchObject({ state: { query: 'อะไรก็ได้ที่' }, model: 'jev-1.13.0' });
      expect(raw.unwanted.request).toMatchObject({ state: { query: 'ไก่ทอด' }, model: 'jev-1.13.0' });
      expect(Object.keys(raw.wanted.request.questions)).toEqual(WANTED_KEYS);
      expect(Object.keys(raw.unwanted.request.questions)).toEqual(UNWANTED_KEYS);
      // The pinned model is still served.
      for (const { response } of [raw.wanted, raw.unwanted]) expect(response.model).toBe('jev-1.13.0');
      expect(Object.keys(answers.unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    });

    it('"ของหวานไม่เอาเครื่องดื่ม" shows dessert menu items and no drinks', async () => {
      const { menuItems } = await jev('ของหวานไม่เอาเครื่องดื่ม');
      expect(ids(menuItems)).toEqual(expect.arrayContaining(['bua-loy-1', 'cafe-tai-ton-mai-1']));
      expect(shownTypes(menuItems)).not.toContain('drink');
    });

    it('"ไม่เอาของหวาน" shows no dessert menu items', async () => {
      const { menuItems } = await jev('ไม่เอาของหวาน');
      expect(menuItems.length).toBeGreaterThan(0);
      expect(shownTypes(menuItems)).not.toContain('dessert');
    });

    it('"ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" hides all three food types and still shows ก๋วยเตี๋ยว and ส้มตำ', async () => {
      const types = shownTypes((await jev('ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า')).menuItems);
      for (const t of ['fried_chicken', 'burger_pizza', 'drink']) expect(types).not.toContain(t);
      expect(types).toEqual(expect.arrayContaining(['noodles', 'som_tam']));
    });

    it('"อะไรก็ได้ที่ไม่ใช่ไก่ทอด" hides every ไก่ทอด menu item, even ข้าวมันไก่ทอด, and shows ข้าวมันไก่ต้ม', async () => {
      const { menuItems } = await jev('อะไรก็ได้ที่ไม่ใช่ไก่ทอด');
      expect(shownTypes(menuItems)).not.toContain('fried_chicken');
      expect(ids(menuItems)).not.toContain('khao-man-kai-tod-55');
      expect(ids(menuItems)).toContain('near-chicken-rice-2');
    });

    it('"อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" hides เบอร์เกอร์/พิซซ่า and ข้าวมันไก่ and still shows ไก่ทอด', async () => {
      const types = shownTypes((await jev('อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่')).menuItems);
      for (const t of ['burger_pizza', 'chicken_rice']) expect(types).not.toContain(t);
      expect(types).toContain('fried_chicken');
    });

    it('"ไม่เอาไก่ทอด เอาข้าวผัด" shows only ข้าวผัด menu items, none with ไก่ทอด', async () => {
      const { menuItems } = await jev('ไม่เอาไก่ทอด เอาข้าวผัด');
      expect(menuItems.length).toBeGreaterThan(0);
      for (const m of menuItems) {
        expect(m.foodTypes).toContain('fried_rice');
        expect(m.foodTypes).not.toContain('fried_chicken');
      }
    });
  });
});

it('Jev parser search with no API key says to set TYPESAFE_API_KEY, and the Regex parser still works', async () => {
  await expect(search(db, 'ไก่ทอด', 'jev', { tokenizerUrl })).rejects.toThrow('TYPESAFE_API_KEY');
  await expect(search(db, 'ไก่ทอด', 'jev', { apiKey: ' ', tokenizerUrl })).rejects.toThrow('TYPESAFE_API_KEY');
  expect((await regex('ไก่ทอด')).menuItems).toHaveLength(14);
});
