import { describe, expect, it } from 'vitest';
import { loadDb } from './db.js';
import { search } from './search.js';

const db = loadDb(':memory:');
const regex = (query) => search(db, query, 'regex');
const ids = (items) => items.map((m) => m.id);

describe('Regex parser search', () => {
  it('"ไก่ทอด" with no price or speed words applies no budget cap and no delivery time limit', async () => {
    const result = await regex('ไก่ทอด');
    expect(result.priceCap).toBeNull();
    // All 14 ไก่ทอด menu items in the seed, including the priciest and the 40 min one.
    expect(result.menuItems).toHaveLength(14);
    expect(ids(result.menuItems)).toEqual(expect.arrayContaining(['fried-chicken-139', 'fried-chicken-far-85']));
    for (const m of result.menuItems) {
      expect(m.factors).toEqual({ type: 1, budget: 1, urgency: 1 });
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
      expect(result.answers.urgency.chosen).toEqual(['hurry']);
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
        factors: { type: 1, budget: 1, urgency: 1 },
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

// Ticket 03 replaces this with the real Jev cases.
it('Jev parser search says it is not built yet', async () => {
  await expect(search(db, 'ไก่ทอด', 'jev', { apiKey: 'x' })).rejects.toThrow('Jev parser is not built yet');
});
