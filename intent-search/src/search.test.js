import { describe, expect, it } from 'vitest';
import { TYPE_OPTIONS, UNWANTED_OPTIONS } from './constants.js';
import { loadDb } from './db.js';
import { search } from './search.js';

const db = loadDb(':memory:');
const regex = (query, filters) => search(db, query, 'regex', filters);
const ids = (items) => items.map((m) => m.id);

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

  it('answers the unwanted food type question with ไม่มี at 100%: the Regex parser reads no negation', async () => {
    const { unwanted } = (await regex('อะไรก็ได้ที่ไม่ใช่ไก่ทอด')).answers;
    expect(Object.keys(unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    expect(unwanted).toMatchObject({ chosen: ['none'], confidence: 1 });
    for (const [k, p] of Object.entries(unwanted.probabilities)) expect(p).toBe(k === 'none' ? 1 : 0);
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

  it('"อะไรก็ได้ที่ไม่ใช่ไก่ทอด" still shows the ไก่ทอด menu items: no negation in the Regex parser', async () => {
    const { menuItems } = await regex('อะไรก็ได้ที่ไม่ใช่ไก่ทอด');
    expect(menuItems).toHaveLength(14);
    for (const m of menuItems) expect(m.foodTypes).toContain('fried_chicken');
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

// Live Jev API, no mocks: each test spends credits, so they run only when TYPESAFE_API_KEY is exported.
// Jev's probabilities can move, so these assert loosely: which planted menu items are shown or hidden.
// A search makes two Jev calls in a row (parser, then relatedness), each with a 10 s timeout.
describe.skipIf(!process.env.TYPESAFE_API_KEY)('Jev parser search (live API)', { timeout: 30_000 }, () => {
  const jev = (query) => search(db, query, 'jev', { apiKey: process.env.TYPESAFE_API_KEY });

  // Not "ข้าวไก่ทอด": Jev splits it between ข้าวมันไก่ and ไก่ทอด (.59 / .41), the two-wanted-food-types limit.
  // Known issue (PIPELINE.md): fails every run, unwanted ไก่ทอด .27 to .29 puts all 14 at .71 to .73, under the gate.
  // Do not loosen the test.
  it('"ไก่ทอด" asks the two questions in one pinned-model call and shows all 14 ไก่ทอด menu items', async () => {
    const query = 'ไก่ทอด';
    const result = await jev(query);
    expect(result.raw.request).toMatchObject({ state: { query }, model: 'jev-1.13.0' });
    // The pinned model is still served.
    expect(result.raw.response.model).toBe('jev-1.13.0');
    expect(Object.keys(result.raw.request.questions)).toEqual(['type', 'unwanted']);
    expect(Object.keys(result.answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    expect(result.menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
  });

  // The unwanted question's ไม่มี criterion names ไม่รีบ and ไม่แพง: a ไม่ about speed or price is not an unwanted food type.
  // Known issue (PIPELINE.md): "ไก่ทอดไม่รีบ" sits at .82 to .84, just over the gate, and failed 1 run in 5.
  it.each(['ไก่ทอดไม่รีบ', 'ไก่ทอดราคาไม่แพง'])('"%s" still shows all 14 ไก่ทอด menu items', async (query) => {
    const { menuItems } = await jev(query);
    expect(menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
  });

  describe('relatedness', () => {
    const fizzy = ['น้ำมะนาวโซดา', 'น้ำแดงโซดา', 'โคล่า'];

    // Known issue (PIPELINE.md): "เครื่องดื่มซ่าๆ" sits at .78 to .83, on the gate. "เครื่องดื่มที่ไม่ซ่า" fails every run:
    // the unwanted question reads ไม่ซ่า as unwanted เครื่องดื่ม (.80) and hides every drink. Do not loosen the test.
    it.each([
      ['เครื่องดื่มซ่าๆ', 'first', (names) => names.slice(0, 3)],
      ['เครื่องดื่มที่ไม่ซ่า', 'last', (names) => names.slice(-3)],
    ])('"%s" shows all 17 drink menu items, the 3 fizzy drinks %s', async (query, _, pick) => {
      const { menuItems, relatednessRaw } = await jev(query);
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
        expect(m.confidence).toBeGreaterThanOrEqual(0.8);
        expect(m.relatedness).toBeGreaterThanOrEqual(0);
        expect(m.relatedness).toBeLessThanOrEqual(1);
      }
      // Relatedness highest first, then match confidence highest first, then cheapest.
      for (let i = 1; i < menuItems.length; i++) {
        const [a, b] = [menuItems[i - 1], menuItems[i]];
        if (a.relatedness !== b.relatedness) expect(a.relatedness).toBeGreaterThan(b.relatedness);
        else if (a.confidence !== b.confidence) expect(a.confidence).toBeGreaterThan(b.confidence);
        else expect(a.price).toBeLessThanOrEqual(b.price);
      }
    });

    it('"เครื่องดื่มซ่าๆ" recommends first the restaurant of the first menu item, with its relatedness', async () => {
      const { menuItems, restaurants } = await jev('เครื่องดื่มซ่าๆ');
      expect(fizzy).toContain(menuItems[0].name);
      expect(restaurants[0]).toMatchObject({ id: menuItems[0].restaurant.id, relatedness: menuItems[0].relatedness });
      // Relatedness highest first, then fastest.
      for (let i = 1; i < restaurants.length; i++) {
        const [a, b] = [restaurants[i - 1], restaurants[i]];
        if (a.relatedness !== b.relatedness) expect(a.relatedness).toBeGreaterThan(b.relatedness);
        else expect(a.deliveryMinutes).toBeLessThanOrEqual(b.deliveryMinutes);
      }
    });
  });

  describe('unwanted food types', () => {
    const shownTypes = (menuItems) => menuItems.flatMap((m) => m.foodTypes);

    it('answers unwanted with P for every food type plus ไม่มี', async () => {
      const result = await jev('อะไรก็ได้ที่ไม่ใช่ไก่ทอด');
      expect(Object.keys(result.answers.unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    });

    // The A11 gate hides เบอร์เกอร์/พิซซ่า (0.35 to 0.60 over 8 calls), which used to land on either side of the 0.5 cut.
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
  await expect(search(db, 'ไก่ทอด', 'jev')).rejects.toThrow('TYPESAFE_API_KEY');
  await expect(search(db, 'ไก่ทอด', 'jev', { apiKey: ' ' })).rejects.toThrow('TYPESAFE_API_KEY');
  expect((await regex('ไก่ทอด')).menuItems).toHaveLength(14);
});
