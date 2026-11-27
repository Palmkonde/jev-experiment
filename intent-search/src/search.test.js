import { describe, expect, it } from 'vitest';
import { BUDGET_LEVELS, TYPE_OPTIONS, UNWANTED_OPTIONS, URGENCY_LEVELS } from './constants.js';
import { loadDb } from './db.js';
import { search } from './search.js';

const db = loadDb(':memory:');
const regex = (query) => search(db, query, 'regex');
const ids = (items) => items.map((m) => m.id);

describe('Regex parser search', () => {
  it('"ไก่ทอด" with no price or urgency words applies no budget cap and no delivery time limit', async () => {
    const result = await regex('ไก่ทอด');
    expect(result.priceCap).toBeNull();
    // All 14 ไก่ทอด menu items in the seed, including the priciest and the 40 min one.
    expect(result.menuItems).toHaveLength(14);
    expect(ids(result.menuItems)).toEqual(expect.arrayContaining(['fried-chicken-139', 'fried-chicken-far-85']));
    for (const m of result.menuItems) {
      expect(m.factors).toEqual({ type: 1, exclusion: 1, budget: 1, urgency: 1 });
      expect(m.confidence).toBe(1);
    }
  });

  describe('"ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท"', async () => {
    const result = await regex('ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท');
    const shown = ids(result.menuItems);

    it('caps the price at 90 บาท from the number', () => {
      expect(result.priceCap).toBe(90);
      expect(shown).not.toContain('fried-chicken-95');
    });

    it('hides the 85 บาท ไก่ทอด that is 40 min away (urgency รีบ, ≤ 30 min)', () => {
      expect(result.answers.urgency.chosen).toEqual(['urgent']);
      expect(shown).not.toContain('fried-chicken-far-85');
    });

    it('shows the planted ไก่ทอด menu items by food type, not name, cheapest first', () => {
      const planted = ['khao-man-kai-tod-55', 'fried-chicken-with-rice-60', 'fried-chicken-65', 'garlic-fried-chicken-rice-70'];
      expect(shown.filter((id) => planted.includes(id))).toEqual(planted);
      const prices = result.menuItems.map((m) => m.price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    it('shows the 65 บาท ไก่ทอด card: restaurant, about 2 km and 14 min, all factors 1', () => {
      const card = result.menuItems.find((m) => m.id === 'fried-chicken-65');
      expect(card).toMatchObject({
        price: 65,
        restaurant: { id: 'near-fried-chicken', name: 'ไก่ทอดหาดใหญ่ป้าแดง' },
        factors: { type: 1, exclusion: 1, budget: 1, urgency: 1 },
        confidence: 1,
      });
      expect(card.distanceKm).toBeCloseTo(2, 1);
      expect(card.deliveryMinutes).toBeCloseTo(14, 0);
    });
  });

  it.each(['ไก่ทอด ประมาณ 100', 'ไก่ทอดงบ 100', 'ไก่ทอดต่ำกว่า 100', 'ไก่ทอด 100 บาท'])(
    '"%s" is a cap of 100 บาท',
    async (query) => {
      const result = await regex(query);
      expect(result.priceCap).toBe(100);
      expect(ids(result.menuItems)).toContain('fried-chicken-95');
      expect(ids(result.menuItems)).not.toContain('fried-chicken-139');
    },
  );

  it('"ไก่ทอดไม่รีบ" reads ไม่รีบ as no urgency, so the ไก่ทอด 40 min away is shown', async () => {
    const result = await regex('ไก่ทอดไม่รีบ');
    expect(result.answers.urgency.chosen).toEqual(['unspecified']);
    const far = result.menuItems.find((m) => m.id === 'fried-chicken-far-85');
    expect(far.factors.urgency).toBe(1);
    expect(far.deliveryMinutes).toBeCloseTo(40, 0);
  });

  it('"ไก่ทอดไม่เร็ว" reads ไม่เร็ว as no urgency, never รีบ', async () => {
    const result = await regex('ไก่ทอดไม่เร็ว');
    expect(result.answers.urgency.chosen).toEqual(['unspecified']);
    expect(ids(result.menuItems)).toContain('fried-chicken-far-85');
  });

  it('"ไก่ทอดไม่ถูก" reads ไม่ถูก as no budget, never ประหยัด', async () => {
    const result = await regex('ไก่ทอดไม่ถูก');
    expect(result.answers.budget.chosen).toEqual(['unspecified']);
    expect(ids(result.menuItems)).toContain('fried-chicken-139');
  });

  it('"อยากกินไก่ทอดเร็วๆ ราคาไม่แพง" shows only ไก่ทอด in the cheaper half of ไก่ทอด prices, within 30 min', async () => {
    const result = await regex('อยากกินไก่ทอดเร็วๆ ราคาไม่แพง');
    const shown = ids(result.menuItems);
    expect(result.answers.budget.chosen).toEqual(['cheap']);
    expect(shown).toEqual(expect.arrayContaining(['fried-chicken-65', 'garlic-fried-chicken-rice-70', 'khao-man-kai-tod-55']));
    expect(shown).not.toContain('fried-chicken-95');
    expect(shown).not.toContain('fried-chicken-far-85');
    for (const m of result.menuItems) {
      expect(m.foodTypes).toContain('fried_chicken');
      // The 50% cap falls between 75 and 79 บาท in the seed's 14 ไก่ทอด prices.
      expect(m.price).toBeLessThanOrEqual(79);
      expect(m.deliveryMinutes).toBeLessThanOrEqual(30);
    }
  });

  it('"ชาบูราคาไม่แพง" shows the cheaper half of สุกี้/ชาบู, not nothing', async () => {
    const shown = ids((await regex('ชาบูราคาไม่แพง')).menuItems);
    expect(shown).toContain('shabu-199');
    expect(shown).not.toContain('shabu-599');
  });

  it('"ไก่ทอดไม่แพง" reads ไม่แพง as cheap, never expensive', async () => {
    const result = await regex('ไก่ทอดไม่แพง');
    expect(result.answers.budget.chosen).toEqual(['cheap']);
    expect(ids(result.menuItems)).toContain('fried-chicken-65');
    expect(ids(result.menuItems)).not.toContain('fried-chicken-139');
  });

  it('"ไก่ทอดถูกๆ ถูกที่สุด" uses the stricter budget word (ถูกมาก)', async () => {
    const result = await regex('ไก่ทอดถูกๆ ถูกที่สุด');
    expect(result.answers.budget.chosen).toEqual(['very_cheap']);
    const shown = ids(result.menuItems);
    // 70 บาท is in the cheapest 50% but not the cheapest 25% of ไก่ทอด prices.
    expect(shown).not.toContain('garlic-fried-chicken-rice-70');
    // Two food types: the looser cap of ข้าวมันไก่ and ไก่ทอด applies.
    expect(shown).toContain('khao-man-kai-tod-55');
  });

  it('"อยากกินอะไรก็ได้ถูกๆ" matches every food type, on a ประหยัด budget', async () => {
    const result = await regex('อยากกินอะไรก็ได้ถูกๆ');
    expect(result.answers.type.chosen).toEqual(['unspecified']);
    expect(result.answers.budget.chosen).toEqual(['cheap']);
    expect(new Set(result.menuItems.flatMap((m) => m.foodTypes)).size).toBeGreaterThanOrEqual(10);
    expect(ids(result.menuItems)).not.toContain('shabu-599');
  });

  it('answers the unwanted food type question with ไม่มี at 100%: the Regex parser reads no negation', async () => {
    const { unwanted } = (await regex('อะไรก็ได้ที่ไม่ใช่ไก่ทอด')).answers;
    expect(Object.keys(unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    expect(unwanted).toMatchObject({ chosen: ['none'], confidence: 1 });
    for (const [k, p] of Object.entries(unwanted.probabilities)) expect(p).toBe(k === 'none' ? 1 : 0);
  });

  it('gives every menu item an exclusion factor of 1', async () => {
    const { menuItems } = await regex('อยากกินอะไรก็ได้');
    expect(menuItems).toHaveLength(95);
    for (const m of menuItems) {
      expect(m.factors).toEqual({ type: 1, exclusion: 1, budget: 1, urgency: 1 });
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
      const recommended = ids((await regex('ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท')).restaurants);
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
describe.skipIf(!process.env.TYPESAFE_API_KEY)('Jev parser search (live API)', { timeout: 20_000 }, () => {
  const jev = (query) => search(db, query, 'jev', { apiKey: process.env.TYPESAFE_API_KEY });

  it('"ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท" shows the 65 บาท ไก่ทอด, not the 95 บาท one, from one pinned-model call', async () => {
    const query = 'ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท';
    const result = await jev(query);
    expect(result.raw.request).toMatchObject({ state: { query }, model: 'jev-1.13.0' });
    // The pinned model is still served (spec, Further Notes).
    expect(result.raw.response.model).toBe('jev-1.13.0');
    expect(Object.keys(result.answers.type.probabilities)).toEqual(Object.keys(TYPE_OPTIONS));
    expect(Object.keys(result.answers.budget.probabilities)).toEqual(Object.keys(BUDGET_LEVELS));
    expect(Object.keys(result.answers.urgency.probabilities)).toEqual(Object.keys(URGENCY_LEVELS));
    expect(result.priceCap).toBe(90);
    const shown = ids(result.menuItems);
    expect(shown).toEqual(expect.arrayContaining(['fried-chicken-65', 'fried-chicken-with-rice-60']));
    expect(shown).not.toContain('fried-chicken-95');
  });

  it('"ไก่ทอดไม่รีบ" shows the ไก่ทอด 40 min away', async () => {
    expect(ids((await jev('ไก่ทอดไม่รีบ')).menuItems)).toContain('fried-chicken-far-85');
  });

  it('"อยากกินไก่ทอดเร็วๆ ราคาไม่แพง" shows the cheap, near ไก่ทอด and hides the priciest and the far one', async () => {
    const shown = ids((await jev('อยากกินไก่ทอดเร็วๆ ราคาไม่แพง')).menuItems);
    expect(shown).toContain('fried-chicken-65');
    expect(shown).not.toContain('fried-chicken-139');
    expect(shown).not.toContain('fried-chicken-far-85');
  });

  it('"ชาบูราคาไม่แพง" shows the cheaper สุกี้/ชาบู, not nothing', async () => {
    expect(ids((await jev('ชาบูราคาไม่แพง')).menuItems)).toContain('shabu-199');
  });

  describe('unwanted food types', () => {
    const shownTypes = (menuItems) => menuItems.flatMap((m) => m.foodTypes);

    it('asks four questions in one request and answers unwanted with P for every food type plus ไม่มี', async () => {
      const result = await jev('อะไรก็ได้ที่ไม่ใช่ไก่ทอด');
      expect(Object.keys(result.raw.request.questions)).toEqual(['type', 'unwanted', 'budget', 'urgency']);
      expect(Object.keys(result.answers.unwanted.probabilities)).toEqual(Object.keys(UNWANTED_OPTIONS));
    });

    // Known issue (PIPELINE.md): fails about 2 runs in 5, เบอร์เกอร์/พิซซ่า hidden in about 7 of 12 calls. Do not loosen the test.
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

    it('"ไก่ทอด" still shows all 14 ไก่ทอด menu items', async () => {
      const { menuItems } = await jev('ไก่ทอด');
      expect(menuItems.filter((m) => m.foodTypes.includes('fried_chicken'))).toHaveLength(14);
    });
  });
});

it('Jev parser search with no API key says to set TYPESAFE_API_KEY, and the Regex parser still works', async () => {
  await expect(search(db, 'ไก่ทอด', 'jev')).rejects.toThrow('TYPESAFE_API_KEY');
  await expect(search(db, 'ไก่ทอด', 'jev', { apiKey: ' ' })).rejects.toThrow('TYPESAFE_API_KEY');
  expect((await regex('ไก่ทอด')).menuItems).toHaveLength(14);
});
