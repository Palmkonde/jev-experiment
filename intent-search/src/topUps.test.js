import { describe, expect, it } from 'vitest';
import { rebuildDb } from './db.js';
import { pickTopUps, topUps } from './topUps.js';

const db = rebuildDb(':memory:');

const item = (id, price, foodTypes = []) => ({ id, price, foodTypes });

describe('top-up picker', () => {
  it('returns only minimal sets that bring the basket total to the minimum spend', () => {
    // 40 short: a is enough alone, so no set may add to it.
    const menuItems = [item('in', 40), item('a', 50), item('b', 25), item('c', 20)];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: [] })).toEqual([
      { menuItemIds: ['b', 'c'], total: 85 },
      { menuItemIds: ['a'], total: 90 },
    ]);
  });

  it('counts a set that reaches exactly the minimum spend, 80', () => {
    const menuItems = [item('in', 40), item('a', 40), item('b', 39)];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: [] })).toEqual([{ menuItemIds: ['a'], total: 80 }]);
  });

  it('gives none to a basket exactly at the minimum spend, and none to an empty basket', () => {
    const menuItems = [item('in', 80), item('a', 90)];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: [] })).toEqual([]);
    expect(pickTopUps({ menuItems, basket: [], unwanted: [] })).toEqual([]);
  });

  it('orders by lower total, then fewer menu items, then menu order', () => {
    // 50 short. In menu order the two-item set b+c comes before d, which has the same total.
    const menuItems = [item('in', 30), item('a', 70), item('b', 20), item('c', 40), item('d', 60), item('e', 60)];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: [] })).toEqual([
      { menuItemIds: ['d'], total: 90 },
      { menuItemIds: ['e'], total: 90 },
      { menuItemIds: ['b', 'c'], total: 90 },
      { menuItemIds: ['a'], total: 100 },
    ].slice(0, 3));
  });

  it('gives at most 3', () => {
    const menuItems = [item('in', 40), item('a', 44), item('b', 43), item('c', 42), item('d', 41), item('e', 40)];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: [] }).map((t) => t.total)).toEqual([80, 81, 82]);
  });

  it('never uses a menu item that is in the basket or has any unwanted food type', () => {
    const menuItems = [
      item('in', 40, ['drink']),
      item('both', 40, ['dessert', 'fried_chicken']),
      item('chicken', 41, ['fried_chicken']),
      item('ok', 60, ['dessert']),
    ];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: ['fried_chicken'] })).toEqual([{ menuItemIds: ['ok'], total: 100 }]);
  });

  it('gives none when no set can reach the minimum spend', () => {
    const menuItems = [item('in', 20), item('a', 25), item('b', 30)];
    expect(pickTopUps({ menuItems, basket: ['in'], unwanted: [] })).toEqual([]);
  });
});

describe('top-up request', () => {
  const ask = (params) =>
    topUps(db, { restaurantId: 'near-fried-chicken', parser: 'regex', basket: ['near-fried-chicken-6'], unwanted: [], ...params });

  it('gives the Regex parser the cheapest top-ups, with no probabilities and no raw call', () => {
    expect(ask()).toEqual({
      probabilities: null,
      topUps: [
        { menuItemIds: ['fried-chicken-with-rice-60'], total: 105 },
        { menuItemIds: ['fried-chicken-65'], total: 110 },
        { menuItemIds: ['garlic-fried-chicken-rice-70'], total: 115 },
      ],
      raw: null,
    });
  });

  it('planted case: ส้มตำไทย with ไก่ทอด unwanted gets no top-ups', () => {
    expect(ask({ unwanted: ['fried_chicken'] }).topUps).toEqual([]);
  });

  it.each([
    ['an empty basket', []],
    ['a basket at or above the minimum spend', ['fried-chicken-95']],
  ])('gives %s no top-ups', (_, basket) => {
    expect(ask({ basket }).topUps).toEqual([]);
  });

  it.each([
    [{ parser: 'gpt' }, 'Unknown parser "gpt"'],
    [{ parser: null }, 'Unknown parser "null"'],
    [{ restaurantId: 'no-such-restaurant' }, 'Unknown restaurant "no-such-restaurant"'],
    [{ unwanted: ['none'] }, 'Unknown food type "none"'],
    [{ basket: ['near-fried-chicken-6', 'near-fried-chicken-6'] }, 'Repeated basket id "near-fried-chicken-6"'],
    [{ basket: ['shabu-ari-5'] }, 'Basket id "shabu-ari-5" is not on this restaurant\'s menu'],
  ])('rejects %j', (params, message) => {
    expect(() => ask(params)).toThrow(message);
  });
});
