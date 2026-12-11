import { createServer } from 'node:http';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { TAGS, TYPE_OPTIONS, UNWANTED_OPTIONS } from './constants.ts';
import { rebuildDb } from '../server/db.ts';
import { search } from './search.ts';

const db = rebuildDb(':memory:');
const realFetch = fetch;
const tokenizerUrl = inject('tokenizerUrl');
const regex = (query, filters?: object) => search(db, query, 'regex', { tokenizerUrl, ...filters });
const ids = (items) => items.map((m) => m.id);
const shownTypes = (menuItems) => menuItems.flatMap((m) => m.foodTypes);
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

describe('Regex parser search', () => {
  it('"ไก่ทอด" with no filters shows all 14 ไก่ทอด menu items, even the priciest and the 40 min one', async () => {
    const result = await regex('ไก่ทอด');
    expect(result.menuItems).toHaveLength(14);
    expect(ids(result.menuItems)).toEqual(expect.arrayContaining(['fried-chicken-139', 'fried-chicken-far-85']));
    for (const m of result.menuItems) {
      expect(m.factors).toEqual({ type: 1, tag: 1, exclusion: 1 });
      expect(m.confidence).toBe(1);
    }
  });

  it('reads no price or speed words from the query: only the filters limit price and delivery time', async () => {
    const result = await regex('อยากกินไก่ทอดเร็วๆ ราคาไม่แพง ไม่เกิน 90 บาท');
    expect(Object.keys(result.answers)).toEqual(['type', 'unwanted', 'wantedTags', 'unwantedTags']);
    expect(result.answers.wantedTags.chosen).toEqual(['none']);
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

  it('asks no relatedness question: relatednessAndUnwantedRaw is null and no menu item or recommended restaurant has relatedness', async () => {
    const result = await regex('เครื่องดื่ม');
    expect(result.relatednessAndUnwantedRaw).toBeNull();
    expect(result.menuItems).toHaveLength(17);
    for (const m of result.menuItems) expect(m).not.toHaveProperty('relatedness');
    expect(result.restaurants).toHaveLength(5);
    for (const r of result.restaurants) expect(r).not.toHaveProperty('relatedness');
  });

  it('gives every menu item an exclusion factor of 1', async () => {
    const { menuItems } = await regex('อยากกินอะไรก็ได้');
    expect(menuItems).toHaveLength(95);
    for (const m of menuItems) {
      expect(m.factors).toEqual({ type: 1, tag: 1, exclusion: 1 });
      expect(m.confidence).toBe(1);
    }
  });

  it('breaks a full tie in match confidence and price by the faster delivery time', async () => {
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
      shown: ['near-fried-chicken-6', 'boat-noodle-1'], hidden: [...drink, ...friedChicken, ...pizza],
    },
    {
      query: 'ยกเว้นพิซซ่าไม่กินส้มตำ', outside: '', inside: 'พิซซ่า ส้มตำ',
      wanted: ['unspecified'], unwanted: ['som_tam', 'burger_pizza'],
      shown: friedChicken.slice(0, 1), hidden: [...pizza, 'near-fried-chicken-6'],
    },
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

  it('lists the menu items it hides, with their match confidence and factors, each of the 95 in exactly one list', async () => {
    const { menuItems, hiddenMenuItems } = await regex('อะไรก็ได้ที่ไม่ใช่ไก่ทอด', { maxPrice: 50 });
    const all = [...ids(menuItems), ...ids(hiddenMenuItems)];
    expect(all).toHaveLength(95);
    expect(new Set(all).size).toBe(95);
    const friedChicken = hiddenMenuItems.find((m) => m.foodTypes.includes('fried_chicken'));
    expect(friedChicken).toMatchObject({ confidence: 0, factors: { type: 1, exclusion: 0 } });
    const pricey = hiddenMenuItems.find((m) => m.price > 50 && !m.foodTypes.includes('fried_chicken'));
    expect(pricey).toMatchObject({ confidence: 1, factors: { type: 1, exclusion: 1 } });
  });

  it('"ขอของหวานแต่ไม่เอาบิงซู" wants and rejects ของหวาน, so it shows nothing', async () => {
    const { split, answers, menuItems } = await regex('ขอของหวานแต่ไม่เอาบิงซู');
    expect(split).toEqual({ outside: 'ขอของหวานแต่', inside: 'บิงซู' });
    expect(answers.type.chosen).toEqual(['dessert']);
    expect(answers.unwanted.chosen).toEqual(['dessert']);
    expect(menuItems).toEqual([]);
  });
});

describe('tags, with the Regex parser', () => {
  const shrimp = ['krua-pa-nid-4', 'krua-pa-nid-5', 'krua-pa-nid-6', 'tam-sang-lung-wang-2', 'shabu-mor-diew-2', 'boat-noodle-3'];

  it.each([
    { query: 'ไก่ทอดไม่เผ็ด', outside: 'ไก่ทอด', inside: 'เผ็ด', wantedTags: ['none'], unwantedTags: ['เผ็ด'] },
    { query: 'ไม่เผ็ดไม่หวาน', outside: '', inside: 'เผ็ด หวาน', wantedTags: ['none'], unwantedTags: ['เผ็ด', 'หวาน'] },
    { query: 'ไม่เอาหมูไม่เผ็ด', outside: '', inside: 'หมู เผ็ด', wantedTags: ['none'], unwantedTags: ['หมู', 'เผ็ด'] },
    { query: 'ไก่ทอดไม่รีบ', outside: 'ไก่ทอดไม่รีบ', inside: '', wantedTags: ['none'], unwantedTags: ['none'] },
    { query: 'ข้าวผัดกุ้ง', outside: 'ข้าวผัดกุ้ง', inside: '', wantedTags: ['กุ้ง'], unwantedTags: ['none'] },
    { query: 'ของหวานเย็นๆ', outside: 'ของหวานเย็นๆ', inside: '', wantedTags: ['เย็น'], unwantedTags: ['none'] },
    { query: 'ชานมไข่มุก', outside: 'ชานมไข่มุก', inside: '', wantedTags: ['none'], unwantedTags: ['none'] },
    { query: 'ข้าวมันไก่ทอด', outside: 'ข้าวมันไก่ทอด', inside: '', wantedTags: ['none'], unwantedTags: ['none'] },
    { query: 'อะไรก็ได้ที่ไม่ใช่ของทอด', outside: 'อะไรก็ได้ที่', inside: 'ของทอด', wantedTags: ['none'], unwantedTags: ['ทอด'] },
  ])('"$query" splits and reads tags outside food type keywords', async ({ query, outside, inside, wantedTags, unwantedTags }) => {
    const { split, answers } = await regex(query);
    expect(split).toEqual({ outside, inside });
    expect(answers.wantedTags.chosen).toEqual(wantedTags);
    expect(answers.unwantedTags.chosen).toEqual(unwantedTags);
  });

  it('"ชานมไข่มุก" wants เครื่องดื่ม: ไข่มุก is a เครื่องดื่ม keyword', async () => {
    expect((await regex('ชานมไข่มุก')).answers.type.chosen).toEqual(['drink']);
  });

  it('"อยากกินกุ้ง" shows only the กุ้ง menu items, of every food type', async () => {
    const { menuItems } = await regex('อยากกินกุ้ง');
    expect(ids(menuItems).sort()).toEqual([...shrimp].sort());
    for (const m of menuItems) expect(m.factors).toEqual({ type: 1, tag: 1, exclusion: 1 });
  });

  it('"อยากกินกุ้งทอด" shows กุ้ง menu items and ทอด menu items at 0.5, those with both first', async () => {
    const { menuItems, hiddenMenuItems } = await regex('อยากกินกุ้งทอด');
    expect(menuItems.every((m) => m.confidence === 0.5)).toBe(true);
    expect(ids(menuItems)).toEqual(expect.arrayContaining([...shrimp, 'fried-chicken-65']));
    expect(hiddenMenuItems.find((m) => m.id === 'krua-pa-nid-3')).toMatchObject({ confidence: 0, factors: { type: 1, tag: 0, exclusion: 1 } });
  });

  it('"ข้าวผัดกุ้ง" shows ข้าวผัดกุ้ง and hides ข้าวผัด without กุ้ง by its tag factor', async () => {
    const { menuItems, hiddenMenuItems } = await regex('ข้าวผัดกุ้ง');
    expect(ids(menuItems)).toEqual(['krua-pa-nid-4']);
    expect(hiddenMenuItems.find((m) => m.id === 'krua-pa-nid-3').factors).toEqual({ type: 1, tag: 0, exclusion: 1 });
  });

  it('"ไก่ทอดไม่เผ็ด" hides no ไก่ทอด menu item, since none has เผ็ด, and hides ส้มตำไทย', async () => {
    const { menuItems, hiddenMenuItems } = await regex('ไก่ทอดไม่เผ็ด');
    expect(menuItems).toHaveLength(14);
    expect(hiddenMenuItems.find((m) => m.id === 'near-fried-chicken-6').factors.type).toBe(0);
  });

  it('"อะไรก็ได้ที่ไม่ใช่ของทอด" hides every ทอด menu item by the exclusion factor', async () => {
    const { menuItems, hiddenMenuItems } = await regex('อะไรก็ได้ที่ไม่ใช่ของทอด');
    for (const m of menuItems) expect(m.tags).not.toContain('ทอด');
    expect(hiddenMenuItems.length).toBeGreaterThan(0);
    for (const m of hiddenMenuItems) expect(m).toMatchObject({ tags: expect.arrayContaining(['ทอด']), factors: { exclusion: 0 } });
  });

  it('gives every menu item its tags in tag list order', async () => {
    const { menuItems } = await regex('อยากกินอะไรก็ได้');
    expect(menuItems.find((m) => m.id === 'krua-pa-nid-6').tags).toEqual(['ต้ม', 'กุ้ง', 'ปลา', 'ปู', 'ทะเล']);
    expect(menuItems.find((m) => m.id === 'pizza-tao-tan-1').tags).toEqual([]);
  });
});

describe('a failing tokenizer server', () => {
  let server;
  afterEach(() => server?.close());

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

describe('Jev parser search (canned responses)', () => {
  afterEach(() => vi.unstubAllGlobals());

  const DESSERT_NAMES = ['บัวลอยไข่หวาน', 'ทับทิมกรอบ', 'ลอดช่องสิงคโปร์', 'บิงซูมะม่วง', 'โทสต์เนยน้ำตาล', 'ครัวซองต์', 'ไอศกรีมกะทิ', 'ไอศกรีมวานิลลา', 'โมจิ'];
  const given = (values, key) => (Object.hasOwn(values, key) ? values[key] : 0.1);
  // A menu item name as asked, with its tags beside it, back to the bare name.
  const tagList = `(?:${TAGS.join('|')})`;
  const bare = (asked) => asked.replace(new RegExp(` \\(${tagList}(?:, ${tagList})*\\)$`), '');
  let sent;
  // wanted: { food type: P }, related and unwanted: { menu item name: P }; anything not given answers 0.1.
  type Canned = Record<string, unknown>;
  type Given = { query?: string; wanted?: Canned; related?: Canned; unwanted?: Canned; maxPrice?: number; maxMinutes?: number };
  const jev = ({ query = 'ของหวานไม่เอาบิงซู', wanted = { dessert: 0.9 }, related = {}, unwanted = {}, ...filters }: Given = {}) => {
    sent = [];
    vi.stubGlobal('fetch', async (url, init) => {
      if (url !== 'https://api.typesafe.ai/v1/systemone') return realFetch(url, init);
      const request = JSON.parse(init.body);
      sent.push(request);
      const answers = Object.fromEntries(
        Object.entries(request.questions).map(([key, q]: [string, any]) => {
          if (key.startsWith('type_')) return [key, { noul: given(wanted, key.slice('type_'.length)) }];
          if (/^u\d+$/.test(key)) return [key, { noul: given(unwanted, bare(q.instructions.candidate)) }];
          if (/^m\d+$/.test(key)) return [key, { noul: given(related, bare(q.instructions.match(/"(.+)"/)[1])) }];
          throw new Error(`The stub does not know the question key "${key}"`);
        }),
      );
      return new Response(JSON.stringify({ answers }));
    });
    return search(db, query, 'jev', { apiKey: 'dummy', tokenizerUrl, ...filters });
  };
  const askedNames = (request, prefix) =>
    Object.entries(request.questions)
      .filter(([key]) => key.startsWith(prefix))
      .map(([, q]: [string, any]) => bare(q.instructions.candidate ?? q.instructions.match(/"(.+)"/)[1]));

  it('sends one parser request, the 15 wanted nouls about the text outside negation, and gives no unwanted answer', async () => {
    const { answers, raw } = await jev();
    expect(sent[0]).toEqual(raw.wanted.request);
    expect(raw.wanted.request).toMatchObject({ state: { query: 'ของหวาน' }, model: 'jev-latest' });
    expect(Object.keys(raw.wanted.request.questions)).toEqual(WANTED_KEYS);
    for (const q of Object.values(raw.wanted.request.questions)) expect(q.type).toBe('noul');
    expect(raw.wanted.request.questions.type_burger_pizza.instructions).toContain('เบอร์เกอร์/พิซซ่า');
    expect(raw.wanted.response.answers.type_drink).toEqual({ noul: 0.1 });
    expect(raw).not.toHaveProperty('unwanted');
    expect(answers).not.toHaveProperty('unwanted');
    expect(answers.type.chosen).toEqual(['dessert']);
    expect(sent).toHaveLength(2);
  });

  it('does not choose a wanted food type at exactly 0.5, and does at 0.51', async () => {
    const { answers, menuItems } = await jev({ query: 'อะไรก็ได้', wanted: { fried_chicken: 0.5, drink: 0.51 } });
    expect(answers.type.chosen).toEqual(['drink']);
    expect(menuItems).toHaveLength(17);
    for (const m of menuItems) expect(m.foodTypes).toContain('drink');
    expect(answers.type).not.toHaveProperty('confidence');
  });

  it('chooses every wanted food type over 0.5 and shows all their menu items', async () => {
    const { answers, menuItems } = await jev({ query: 'อะไรก็ได้', wanted: { fried_chicken: 0.59, chicken_rice: 0.9 } });
    expect(answers.type.chosen).toEqual(['fried_chicken', 'chicken_rice']);
    expect(answers.type.probabilities).toMatchObject({ fried_chicken: 0.59, chicken_rice: 0.9, unspecified: 0 });
    expect(shownTypes(menuItems)).toEqual(expect.arrayContaining(['fried_chicken', 'chicken_rice']));
    for (const m of menuItems) expect(m.foodTypes.some((t) => ['fried_chicken', 'chicken_rice'].includes(t))).toBe(true);
  });

  it('chooses ไม่ระบุ with P 1 when no food type is wanted, and asks about all 85 menu item names', async () => {
    const { answers, menuItems, relatednessAndUnwantedRaw } = await jev({ query: 'อะไรก็ได้', wanted: { fried_chicken: 0.49 } });
    expect(answers.type.chosen).toEqual(['unspecified']);
    expect(Object.keys(answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    expect(answers.type.probabilities).toMatchObject({ fried_chicken: 0.49, drink: 0.1, unspecified: 1 });
    expect(menuItems).toHaveLength(95);
    expect(askedNames(relatednessAndUnwantedRaw.request, 'm')).toHaveLength(85);
  });

  it.each([undefined, '0.9'])('throws an error naming type_tom_yum when its noul is %s', async (bad) => {
    await expect(jev({ wanted: { tom_yum: bad } })).rejects.toThrow('"type_tom_yum"');
  });

  it('sends no wanted request for a query that is only a negation scope, answers ไม่ระบุ with P 1, and asks about every name', async () => {
    const { answers, raw, relatednessAndUnwantedRaw } = await jev({ query: 'ไม่เอาบิงซู', wanted: { drink: 0.9 } });
    expect(raw.wanted).toBeNull();
    expect(sent).toEqual([relatednessAndUnwantedRaw.request]);
    expect(answers.type.chosen).toEqual(['unspecified']);
    for (const [k, p] of Object.entries(answers.type.probabilities)) expect(p).toBe(k === 'unspecified' ? 1 : 0);
    expect(relatednessAndUnwantedRaw.request.state).toEqual({ query: 'ไม่เอาบิงซู', unwanted: 'บิงซู' });
    expect(askedNames(relatednessAndUnwantedRaw.request, 'm')).toHaveLength(85);
    expect(askedNames(relatednessAndUnwantedRaw.request, 'u')).toHaveLength(85);
  });

  describe('the unwanted question', () => {
    it('is asked once per unique name, in the relatedness request, with the text inside negation in its state', async () => {
      const { relatednessAndUnwantedRaw } = await jev();
      const { request } = relatednessAndUnwantedRaw;
      expect(sent[1]).toEqual(request);
      expect(request).toMatchObject({ state: { query: 'ของหวานไม่เอาบิงซู', unwanted: 'บิงซู' }, model: 'jev-latest' });
      expect(askedNames(request, 'm').sort()).toEqual([...DESSERT_NAMES].sort());
      expect(askedNames(request, 'u').sort()).toEqual([...DESSERT_NAMES].sort());
      expect(Object.keys(request.questions)).toHaveLength(18);
      const candidates = Object.values(request.questions).map((q: any) => q.instructions.candidate ?? q.instructions.match(/"(.+)"/)[1]);
      expect(candidates.filter((c) => c === 'บิงซูมะม่วง (หวาน, เย็น)')).toHaveLength(2);
      const name = (request.questions.u0.instructions as any).candidate;
      expect(request.questions.m0.instructions).toContain(`"${name}"`);
      expect(request.questions.u0).toEqual({
        type: 'noul',
        instructions: { candidate: name, question: 'เมนู `candidate` เป็นอาหารที่ `unwanted` เอ่ยถึงไหม' },
        criteria: {
          true: 'ใช่ `candidate` คืออาหารที่ระบุใน `unwanted` หรือเป็นอาหารชนิดนั้น',
          false: 'ไม่ใช่ `candidate` ไม่ใช่อาหารที่ระบุใน `unwanted` และไม่ใช่อาหารชนิดนั้น',
        },
      });
    });

    it('is not asked, and unwanted is left out of the state, when there is no text inside negation', async () => {
      const { relatednessAndUnwantedRaw, menuItems } = await jev({ query: 'ของหวาน' });
      expect(sent).toHaveLength(2);
      expect(relatednessAndUnwantedRaw.request.state).toEqual({ query: 'ของหวาน' });
      expect(askedNames(relatednessAndUnwantedRaw.request, 'm')).toHaveLength(9);
      expect(Object.keys(relatednessAndUnwantedRaw.request.questions)).toHaveLength(9);
      expect(menuItems).toHaveLength(9);
      for (const m of menuItems) expect(m).not.toHaveProperty('unwantedProbability');
    });

    it('hides a menu item whose unwanted probability is over 0.5 and shows one at exactly 0.5', async () => {
      const { menuItems } = await jev({ unwanted: { บิงซูมะม่วง: 0.51, โมจิ: 0.5 } });
      expect(ids(menuItems)).not.toContain('cafe-tai-ton-mai-1');
      expect(menuItems).toHaveLength(8);
      expect(menuItems.find((m) => m.name === 'โมจิ').unwantedProbability).toBe(0.5);
      expect(menuItems.find((m) => m.name === 'ครัวซองต์').unwantedProbability).toBe(0.1);
    });

    it('lists the menu item over 0.5 as hidden, with its relatedness and unwanted probability', async () => {
      const { hiddenMenuItems } = await jev({ unwanted: { บิงซูมะม่วง: 0.9 } });
      expect(hiddenMenuItems.find((m) => m.id === 'cafe-tai-ton-mai-1')).toMatchObject({
        name: 'บิงซูมะม่วง',
        price: expect.any(Number),
        restaurant: { id: 'cafe-tai-ton-mai' },
        relatedness: 0.1,
        unwantedProbability: 0.9,
      });
    });

    it('puts every one of the 95 menu items in exactly one of the shown and hidden lists; one hidden before the call has no Jev values', async () => {
      const { menuItems, hiddenMenuItems } = await jev({ unwanted: { บิงซูมะม่วง: 0.9 }, maxPrice: 50 });
      const all = [...ids(menuItems), ...ids(hiddenMenuItems)];
      expect(all).toHaveLength(95);
      expect(new Set(all).size).toBe(95);
      const pricey = hiddenMenuItems.find((m) => m.name === 'ครัวซองต์');
      expect(pricey).not.toHaveProperty('relatedness');
      expect(pricey).not.toHaveProperty('unwantedProbability');
      expect(hiddenMenuItems.find((m) => m.foodTypes.includes('fried_chicken'))).not.toHaveProperty('relatedness');
    });

    it.each([undefined, '0.9'])('makes the search throw, naming the menu item, when its answer is %s', async (bad) => {
      await expect(jev({ unwanted: { โมจิ: bad } })).rejects.toThrow('unwanted probability for "โมจิ (หวาน, เย็น)"');
    });
  });

  it('asks only about menu items with a wanted food type within the filters', async () => {
    const { relatednessAndUnwantedRaw, menuItems } = await jev({ maxPrice: 50 });
    const cheap = ['บัวลอยไข่หวาน', 'ทับทิมกรอบ', 'ลอดช่องสิงคโปร์', 'ไอศกรีมกะทิ', 'ไอศกรีมวานิลลา', 'โมจิ'];
    expect(askedNames(relatednessAndUnwantedRaw.request, 'u').sort()).toEqual(cheap.sort());
    expect(menuItems.map((m) => m.name).sort()).toEqual(cheap.sort());
  });

  it('makes no relatedness call and shows nothing when no menu item is left after the filters', async () => {
    const { relatednessAndUnwantedRaw, menuItems, restaurants } = await jev({ maxMinutes: 0 });
    expect(sent).toHaveLength(1);
    expect(relatednessAndUnwantedRaw).toBeNull();
    expect(menuItems).toEqual([]);
    expect(restaurants).toEqual([]);
  });

  it('gives menu items no match confidence or factors, and sorts them by relatedness, then cheapest, then fastest', async () => {
    const related = { ชาเย็น: 0.9, ข้าวมันไก่ต้ม: 0.9, ส้มตำไทย: 0.8 };
    const { menuItems, restaurants } = await jev({ query: 'อะไรก็ได้', wanted: {}, related });
    expect(ids(menuItems.slice(0, 6))).toEqual([
      'kha-moo-fast-4',
      'kha-moo-slow-4',
      'far-fried-chicken-2',
      'near-chicken-rice-2',
      'near-fried-chicken-6',
      'isan-nua-1',
    ]);
    expect(menuItems[0].relatedness).toBe(0.9);
    for (const m of menuItems) {
      expect(m).not.toHaveProperty('confidence');
      expect(m).not.toHaveProperty('factors');
    }
    expect(ids(restaurants)).toEqual(['kha-moo-fast', 'kha-moo-slow', 'far-fried-chicken', 'near-chicken-rice', 'near-fried-chicken']);
    for (const r of restaurants) expect(r).not.toHaveProperty('confidence');
    expect(restaurants[0].relatedness).toBe(0.9);
  });
});

describe.skipIf(!process.env.TYPESAFE_API_KEY)('Jev parser search (live API)', { timeout: 30_000 }, () => {
  const jev = (query) => search(db, query, 'jev', { apiKey: process.env.TYPESAFE_API_KEY, tokenizerUrl });

  it('"ไก่ทอด" asks no unwanted question and shows all 14 ไก่ทอด menu items', async () => {
    const result = await jev('ไก่ทอด');
    expect(result.relatednessAndUnwantedRaw.request.state).toEqual({ query: 'ไก่ทอด' });
    expect(Object.keys(result.answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    expect(result.menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
  });

  it('"ข้าวไก่ทอด" wants both ข้าวมันไก่ and ไก่ทอด and shows both, ordered by relatedness', async () => {
    const { answers, menuItems } = await jev('ข้าวไก่ทอด');
    expect(answers.type.chosen).toEqual(expect.arrayContaining(['chicken_rice', 'fried_chicken']));
    expect(shownTypes(menuItems)).toEqual(expect.arrayContaining(['chicken_rice', 'fried_chicken']));
    const relatedness = menuItems.map((m) => m.relatedness);
    expect(relatedness).toEqual([...relatedness].sort((a, b) => b - a));
  });

  it.each(['ไก่ทอดไม่รีบ', 'ไก่ทอดราคาไม่แพง'])('"%s" still shows all 14 ไก่ทอด menu items', async (query) => {
    const { menuItems } = await jev(query);
    expect(menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
  });

  describe('relatedness', () => {
    const fizzy = ['น้ำมะนาวโซดา', 'น้ำแดงโซดา', 'โคล่า'];
    const expectSortedBy = (list, ...keys) => {
      for (let i = 1; i < list.length; i++) {
        const key = keys.find((k) => k(list[i - 1]) !== k(list[i]));
        if (key) expect(key(list[i - 1])).toBeGreaterThan(key(list[i]));
      }
    };

    it.each([
      ['เครื่องดื่มซ่าๆ', 'first', (names) => names.slice(0, 3)],
      ['เครื่องดื่มที่ไม่ซ่า', 'last', (names) => names.slice(-3)],
    ])('"%s" shows all 17 drink menu items, the 3 fizzy drinks %s', async (query, _, pick) => {
      const { menuItems, relatednessAndUnwantedRaw, restaurants } = await jev(query);
      expect(menuItems).toHaveLength(17);
      for (const m of menuItems) expect(m.foodTypes).toContain('drink');
      expect(pick(menuItems.map((m) => m.name)).sort()).toEqual([...fizzy].sort());

      expect(relatednessAndUnwantedRaw.request).toMatchObject({ state: { query }, model: 'jev-latest' });
      const questions = Object.values(relatednessAndUnwantedRaw.request.questions);
      expect(questions).toHaveLength(12);
      for (const q of questions) expect(q.type).toBe('noul');

      const kekHuay = menuItems.filter((m) => m.name === 'น้ำเก๊กฮวย');
      expect(kekHuay).toHaveLength(4);
      expect(new Set(kekHuay.map((m) => m.relatedness)).size).toBe(1);

      for (const m of menuItems) {
        expect(m.relatedness).toBeGreaterThanOrEqual(0);
        expect(m.relatedness).toBeLessThanOrEqual(1);
      }
      expectSortedBy(menuItems, (m) => m.relatedness, (m) => -m.price, (m) => -m.deliveryMinutes);

      expect(ids(restaurants)).toEqual([...new Set(menuItems.map((m) => m.restaurant.id))].slice(0, 5));
      expect(restaurants[0].relatedness).toBe(menuItems[0].relatedness);
    });
  });

  describe('negation', () => {
    it('"ของหวานไม่เอาบิงซู" hides บิงซูมะม่วง as unwanted and shows every other dessert', async () => {
      const { raw, relatednessAndUnwantedRaw, menuItems, hiddenMenuItems } = await jev('ของหวานไม่เอาบิงซู');
      expect(raw.wanted.request).toMatchObject({ state: { query: 'ของหวาน' }, model: 'jev-latest' });
      expect(relatednessAndUnwantedRaw.request.state).toEqual({ query: 'ของหวานไม่เอาบิงซู', unwanted: 'บิงซู' });
      expect(ids(menuItems).sort()).toEqual(
        ['bua-loy-1', 'bua-loy-2', 'bua-loy-3', 'cafe-tai-ton-mai-2', 'cafe-tai-ton-mai-3', 'shabu-ari-5', 'shabu-mor-diew-4', 'sushi-oto-6'].sort(),
      );
      expect(hiddenMenuItems.find((m) => m.id === 'cafe-tai-ton-mai-1').unwantedProbability).toBeGreaterThan(0.5);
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

    // Expected to fail: the unwanted question misreads foods written without spaces, see PIPELINE.md Known issues.
    it.fails('"ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" hides all three food types and still shows ก๋วยเตี๋ยว and ส้มตำ', async () => {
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

    it('"อะไรก็ได้ที่ไม่ใช่ของทอด" hides ไก่ป๊อป as unwanted, though its name does not say ทอด', async () => {
      const { menuItems, hiddenMenuItems } = await jev('อะไรก็ได้ที่ไม่ใช่ของทอด');
      expect(ids(menuItems)).not.toContain('burger-baan-suan-3');
      expect(hiddenMenuItems.find((m) => m.id === 'burger-baan-suan-3').unwantedProbability).toBeGreaterThan(0.5);
    });

    it('"อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่" hides พิซซ่า and ข้าวมันไก่, and still shows ไก่ทอด and, rejecting by name, burgers', async () => {
      const { menuItems } = await jev('อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่');
      const names = menuItems.map((m) => m.name);
      expect(names.filter((n) => n.includes('พิซซ่า') || n.includes('ข้าวมันไก่'))).toEqual([]);
      expect(shownTypes(menuItems)).toContain('fried_chicken');
      expect(names).toContain('ชีสเบอร์เกอร์');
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

describe('recommended restaurant ratings', () => {
  it('carries each restaurant\'s average stars and review count over all its reviews', async () => {
    const { restaurants } = await regex('บัวลอย');
    expect(restaurants.find((r) => r.id === 'bua-loy')).toMatchObject({ averageStars: 4, reviewCount: 3 });
    for (const r of restaurants) expect(r.reviewCount).toBeGreaterThan(0);
  });

  it('carries no average and a count of 0 for a restaurant with no reviews', async () => {
    const empty = rebuildDb(':memory:');
    empty.exec("DELETE FROM review WHERE restaurant_id = 'bua-loy'");
    const { restaurants } = await search(empty, 'บัวลอย', 'regex', { tokenizerUrl });
    expect(restaurants.find((r) => r.id === 'bua-loy')).toMatchObject({ averageStars: null, reviewCount: 0 });
  });
});
