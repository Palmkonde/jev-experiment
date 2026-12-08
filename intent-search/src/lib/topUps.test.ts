import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { rebuildDb } from '../server/db.ts';
import { menu } from './menu.ts';
import { search } from './search.ts';
import { pickTopUps, topUps } from './topUps.ts';

const db = rebuildDb(':memory:');

const item = (id, price) => ({ id, price });

describe('top-up picker', () => {
  it('returns only minimal sets that bring the basket total to the minimum spend', () => {
    const menuItems = [item('in', 40), item('a', 50), item('b', 25), item('c', 20)];
    expect(pickTopUps({ menuItems, basket: ['in'] })).toEqual([
      { menuItemIds: ['b', 'c'], total: 85 },
      { menuItemIds: ['a'], total: 90 },
    ]);
  });

  it('counts a set that reaches exactly the minimum spend, 80', () => {
    const menuItems = [item('in', 40), item('a', 40), item('b', 39)];
    expect(pickTopUps({ menuItems, basket: ['in'] })).toEqual([{ menuItemIds: ['a'], total: 80 }]);
  });

  it('gives none to a basket exactly at the minimum spend, and none to an empty basket', () => {
    const menuItems = [item('in', 80), item('a', 90)];
    expect(pickTopUps({ menuItems, basket: ['in'] })).toEqual([]);
    expect(pickTopUps({ menuItems, basket: [] })).toEqual([]);
  });

  it('orders by lower total, then fewer menu items, then menu order', () => {
    const menuItems = [item('in', 30), item('a', 70), item('b', 20), item('c', 40), item('d', 60), item('e', 60)];
    expect(pickTopUps({ menuItems, basket: ['in'] })).toEqual([
      { menuItemIds: ['d'], total: 90 },
      { menuItemIds: ['e'], total: 90 },
      { menuItemIds: ['b', 'c'], total: 90 },
      { menuItemIds: ['a'], total: 100 },
    ].slice(0, 3));
  });

  it('with probabilities, orders by mean goes-with probability × 80 ÷ the basket total after the top-up', () => {
    const menuItems = [item('in', 40), item('a', 45), item('b', 120), item('c', 60), item('d', 20), item('e', 25)];
    const probabilities = { a: 0.5, b: 0.7, c: 0.6, d: 0.8, e: 0.1 };
    expect(pickTopUps({ menuItems, basket: ['in'], probabilities })).toEqual([
      { menuItemIds: ['c'], total: 100 },
      { menuItemIds: ['a'], total: 85 },
      { menuItemIds: ['d', 'e'], total: 85 },
    ]);
  });

  it('breaks a score tie by lower total', () => {
    const menuItems = [item('in', 40), item('x', 120), item('y', 40)];
    expect(pickTopUps({ menuItems, basket: ['in'], probabilities: { x: 1, y: 0.5 } }).map((t) => t.menuItemIds)).toEqual([
      ['y'],
      ['x'],
    ]);
  });

  it('breaks a tie in score and total by fewer menu items, then menu order', () => {
    const menuItems = [item('in', 40), item('b', 20), item('c', 20), item('y', 40), item('z', 40)];
    const probabilities = { b: 0.5, c: 0.5, y: 0.5, z: 0.5 };
    expect(pickTopUps({ menuItems, basket: ['in'], probabilities }).map((t) => t.menuItemIds)).toEqual([
      ['y'],
      ['z'],
      ['b', 'c'],
    ]);
  });

  it('treats scores that differ only by rounding as a tie', () => {
    const menuItems = [item('in', 40), item('b', 20), item('c', 20), item('y', 40)];
    const probabilities = { b: 0.1, c: 0.2, y: 0.15 };
    expect(pickTopUps({ menuItems, basket: ['in'], probabilities }).map((t) => t.menuItemIds)).toEqual([['y'], ['b', 'c']]);
  });

  it('applies no probability cut: a top-up at probability 0 is still given', () => {
    const menuItems = [item('in', 40), item('a', 40)];
    expect(pickTopUps({ menuItems, basket: ['in'], probabilities: { a: 0 } })).toEqual([{ menuItemIds: ['a'], total: 80 }]);
  });

  it('gives at most 3', () => {
    const menuItems = [item('in', 40), item('a', 44), item('b', 43), item('c', 42), item('d', 41), item('e', 40)];
    expect(pickTopUps({ menuItems, basket: ['in'] }).map((t) => t.total)).toEqual([80, 81, 82]);
  });

  it('never uses a menu item that is in the basket', () => {
    const menuItems = [item('in', 40), item('a', 40)];
    expect(pickTopUps({ menuItems, basket: ['in', 'a'] })).toEqual([]);
  });

  it('gives none when no set can reach the minimum spend', () => {
    const menuItems = [item('in', 20), item('a', 25), item('b', 30)];
    expect(pickTopUps({ menuItems, basket: ['in'] })).toEqual([]);
  });
});

describe('top-up request', () => {
  const ask = (params?: object) =>
    topUps(db, { restaurantId: 'near-fried-chicken', parser: 'regex', basket: ['near-fried-chicken-6'], unwanted: [], ...params });

  it('gives the Regex parser the cheapest top-ups, with no probabilities and no raw call', async () => {
    expect(await ask()).toEqual({
      probabilities: null,
      unwantedProbabilities: null,
      topUps: [
        { menuItemIds: ['fried-chicken-with-rice-60'], total: 105 },
        { menuItemIds: ['fried-chicken-65'], total: 110 },
        { menuItemIds: ['garlic-fried-chicken-rice-70'], total: 115 },
      ],
      hiddenMenuItemIds: [],
      raw: null,
    });
  });

  it('planted case: ส้มตำไทย with ไก่ทอด unwanted gets no top-ups', async () => {
    expect((await ask({ unwanted: ['fried_chicken'] })).topUps).toEqual([]);
  });

  it('counts a basket menu item with an unwanted food type in the basket total', async () => {
    const reply = await ask({ basket: ['fried-chicken-65'], unwanted: ['fried_chicken'] });
    expect(reply.topUps).toEqual([{ menuItemIds: ['near-fried-chicken-6'], total: 110 }]);
  });

  it.each([
    ['an empty basket', []],
    ['a basket below the minimum spend', ['near-fried-chicken-6']],
  ])('hides the menu items with an unwanted food type for %s, in menu order', async (_, basket) => {
    expect((await ask({ basket, unwanted: ['fried_chicken'] })).hiddenMenuItemIds).toEqual([
      'fried-chicken-65',
      'fried-chicken-95',
      'fried-chicken-139',
      'garlic-fried-chicken-rice-70',
      'fried-chicken-with-rice-60',
    ]);
  });

  it('never hides a basket menu item, and still hides the others once the basket reaches the minimum spend', async () => {
    const reply = await ask({ basket: ['near-fried-chicken-6', 'fried-chicken-65'], unwanted: ['fried_chicken'] });
    expect(reply.hiddenMenuItemIds).toEqual([
      'fried-chicken-95',
      'fried-chicken-139',
      'garlic-fried-chicken-rice-70',
      'fried-chicken-with-rice-60',
    ]);
  });

  it.each([
    ['an empty basket', []],
    ['a basket at or above the minimum spend', ['fried-chicken-95']],
  ])('gives %s no top-ups', async (_, basket) => {
    expect((await ask({ basket })).topUps).toEqual([]);
  });

  it.each([
    [{ parser: 'gpt' }, 'Unknown parser "gpt"'],
    [{ parser: null }, 'Unknown parser "null"'],
    [{ restaurantId: 'no-such-restaurant' }, 'Unknown restaurant "no-such-restaurant"'],
    [{ unwanted: ['none'] }, 'Unknown food type "none"'],
    [{ basket: ['near-fried-chicken-6', 'near-fried-chicken-6'] }, 'Repeated basket id "near-fried-chicken-6"'],
    [{ basket: ['shabu-ari-5'] }, 'Basket id "shabu-ari-5" is not on this restaurant\'s menu'],
  ])('rejects %j', async (params, message) => {
    await expect(ask(params)).rejects.toThrow(message);
  });
});

describe('top-up request with unwanted tags', () => {
  it('hides the menu items with an unwanted tag, after the Regex parser', async () => {
    const reply = await topUps(db, { restaurantId: 'near-fried-chicken', parser: 'regex', basket: [], unwanted: [], unwantedTags: ['ไก่'] });
    expect(reply.hiddenMenuItemIds).toEqual(['fried-chicken-65', 'fried-chicken-95', 'fried-chicken-139', 'garlic-fried-chicken-rice-70', 'fried-chicken-with-rice-60']);
  });

  it('rejects an unknown tag', async () => {
    await expect(topUps(db, { restaurantId: 'near-fried-chicken', parser: 'regex', basket: [], unwanted: [], unwantedTags: ['ไก่ทอด'] })).rejects.toThrow(
      'Unknown tag "ไก่ทอด"',
    );
  });
});

describe('top-up request with the Jev parser (canned responses)', () => {
  afterEach(() => vi.unstubAllGlobals());

  let sent;
  const ask = (params, { nouls = {}, status = 200, body }: { nouls?: Record<string, unknown>; status?: number; body?: unknown } = {}) => {
    sent = [];
    vi.stubGlobal('fetch', async (url, init) => {
      const request = JSON.parse(init.body);
      sent.push({ url, request });
      const answers = Object.fromEntries(Object.keys(request.questions).map((id) => [id, { noul: id in nouls ? nouls[id] : 0.1 }]));
      return new Response(JSON.stringify(body ?? { answers }), { status });
    });
    return topUps(db, {
      restaurantId: 'near-fried-chicken',
      parser: 'jev',
      basket: ['near-fried-chicken-6'],
      unwanted: [],
      apiKey: 'dummy',
      ...params,
    });
  };

  const goesWith = (candidate) => ({
    type: 'noul',
    instructions: { candidate, question: 'คนที่สั่งอาหารใน `basket` แล้ว น่าจะสั่ง `candidate` เพิ่มเพื่อกินด้วยกันไหม' },
    criteria: {
      true: 'น่าสั่งเพิ่ม เพราะเป็นของคนละอย่างที่ช่วยเสริมมื้อ เช่น กับข้าว ของกินเล่น เครื่องดื่ม หรือของหวาน',
      false: 'ไม่น่าสั่งเพิ่ม เพราะเป็นอาหารอย่างเดียวกับที่มีใน `basket` แล้ว แม้ต่างขนาดหรือเสิร์ฟพร้อมข้าว หรือกินด้วยกันไม่เข้า',
    },
  });

  it('sends one request with a noul per menu item not in the basket, unwanted ones too, and basket names only', async () => {
    const { raw } = await ask({ unwanted: ['fried_chicken'] });
    const request = {
      model: 'jev-latest',
      state: { basket: ['ส้มตำไทย'] },
      questions: {
        'fried-chicken-65': goesWith('ไก่ทอดหาดใหญ่ (เล็ก)'),
        'fried-chicken-95': goesWith('ไก่ทอดหาดใหญ่ (ใหญ่)'),
        'fried-chicken-139': goesWith('ไก่ทอดหาดใหญ่ (ครอบครัว)'),
        'garlic-fried-chicken-rice-70': goesWith('ข้าวไก่ทอดกระเทียม'),
        'fried-chicken-with-rice-60': goesWith('ไก่ทอดกับข้าวสวย'),
      },
    };
    expect(sent).toEqual([{ url: 'https://api.typesafe.ai/v1/systemone', request }]);
    expect(raw.request).toEqual(request);
  });

  describe('with text inside negation', () => {
    const unwantedNoul = (candidate) => ({
      type: 'noul',
      instructions: { candidate, question: 'เมนู `candidate` เป็นอาหารที่ `unwanted` เอ่ยถึงไหม' },
      criteria: {
        true: 'ใช่ `candidate` คืออาหารที่ระบุใน `unwanted` หรือเป็นอาหารชนิดนั้น',
        false: 'ไม่ใช่ `candidate` ไม่ใช่อาหารที่ระบุใน `unwanted` และไม่ใช่อาหารชนิดนั้น',
      },
    });

    it('sends one unwanted noul per candidate, tags beside its name, beside its goes-with noul, with the text in the state', async () => {
      const { raw, unwantedProbabilities } = await ask({ inside: 'ไก่ ทอด' });
      expect(sent).toHaveLength(1);
      expect(raw.request).toEqual({
        model: 'jev-latest',
        state: { basket: ['ส้มตำไทย'], unwanted: 'ไก่ ทอด' },
        questions: {
          'fried-chicken-65': goesWith('ไก่ทอดหาดใหญ่ (เล็ก)'),
          'unwanted-fried-chicken-65': unwantedNoul('ไก่ทอดหาดใหญ่ (เล็ก) (ทอด, ไก่)'),
          'fried-chicken-95': goesWith('ไก่ทอดหาดใหญ่ (ใหญ่)'),
          'unwanted-fried-chicken-95': unwantedNoul('ไก่ทอดหาดใหญ่ (ใหญ่) (ทอด, ไก่)'),
          'fried-chicken-139': goesWith('ไก่ทอดหาดใหญ่ (ครอบครัว)'),
          'unwanted-fried-chicken-139': unwantedNoul('ไก่ทอดหาดใหญ่ (ครอบครัว) (ทอด, ไก่)'),
          'garlic-fried-chicken-rice-70': goesWith('ข้าวไก่ทอดกระเทียม'),
          'unwanted-garlic-fried-chicken-rice-70': unwantedNoul('ข้าวไก่ทอดกระเทียม (ทอด, ไก่)'),
          'fried-chicken-with-rice-60': goesWith('ไก่ทอดกับข้าวสวย'),
          'unwanted-fried-chicken-with-rice-60': unwantedNoul('ไก่ทอดกับข้าวสวย (ทอด, ไก่)'),
        },
      });
      expect(unwantedProbabilities).toMatchObject({ 'fried-chicken-65': 0.1, 'fried-chicken-with-rice-60': 0.1 });
    });

    it('leaves a candidate over 0.5 out of every top-up and keeps one at exactly 0.5', async () => {
      const nouls = { 'unwanted-fried-chicken-with-rice-60': 0.51, 'unwanted-fried-chicken-65': 0.5 };
      const reply = await ask({ inside: 'ไก่ ทอด' }, { nouls });
      expect(reply.unwantedProbabilities['fried-chicken-with-rice-60']).toBe(0.51);
      expect(reply.topUps).toEqual([
        { menuItemIds: ['fried-chicken-65'], total: 110 },
        { menuItemIds: ['garlic-fried-chicken-rice-70'], total: 115 },
        { menuItemIds: ['fried-chicken-95'], total: 140 },
      ]);
    });

    it('hides the candidate over 0.5 and not the one at 0.5', async () => {
      const nouls = { 'unwanted-fried-chicken-with-rice-60': 0.51, 'unwanted-fried-chicken-65': 0.5 };
      const { hiddenMenuItemIds } = await ask({ inside: 'ไก่ ทอด' }, { nouls });
      expect(hiddenMenuItemIds).toEqual(['fried-chicken-with-rice-60']);
    });

    it('still hides a candidate over 0.5 once the basket reaches the minimum spend', async () => {
      const nouls = { 'unwanted-fried-chicken-with-rice-60': 0.9 };
      const reply = await ask({ basket: ['near-fried-chicken-6', 'fried-chicken-65'], inside: 'ไก่ ทอด' }, { nouls });
      expect(reply.hiddenMenuItemIds).toEqual(['fried-chicken-with-rice-60']);
    });

    it.each([undefined, '0.9'])('makes the request fail, naming the menu item, when its unwanted answer is %s', async (bad) => {
      await expect(ask({ inside: 'ไก่ ทอด' }, { nouls: { 'unwanted-fried-chicken-139': bad } })).rejects.toThrow(
        'unwanted probability for "ไก่ทอดหาดใหญ่ (ครอบครัว)"',
      );
    });

    it('asks no unwanted question with the Regex parser', async () => {
      const reply = await ask({ parser: 'regex', inside: 'ไก่ ทอด' });
      expect(sent).toEqual([]);
      expect(reply.unwantedProbabilities).toBeNull();
    });
  });

  const nouls = {
    'fried-chicken-65': 0.2,
    'fried-chicken-95': 0.8,
    'fried-chicken-139': 0.9,
    'garlic-fried-chicken-rice-70': 0.1,
    'fried-chicken-with-rice-60': 0.1,
  };

  it('gives the probabilities by menu item id, the top-ups ranked from them, and the raw call', async () => {
    const reply = await ask({}, { nouls });
    expect(reply.probabilities).toEqual(nouls);
    expect(reply.topUps).toEqual([
      { menuItemIds: ['fried-chicken-95'], total: 140 },
      { menuItemIds: ['fried-chicken-139'], total: 184 },
      { menuItemIds: ['fried-chicken-65'], total: 110 },
    ]);
    expect(reply.raw.response.answers['fried-chicken-95']).toEqual({ noul: 0.8 });
  });

  it('still calls Jev for a basket at or above the minimum spend, with no top-ups', async () => {
    const { probabilities, topUps: found } = await ask({ basket: ['fried-chicken-95'] });
    expect(sent).toHaveLength(1);
    expect(Object.keys(probabilities)).toHaveLength(5);
    expect(found).toEqual([]);
  });

  it.each([
    ['the Regex parser', { parser: 'regex' }],
    ['an empty basket', { basket: [] }],
    [
      'a basket with every menu item',
      {
        basket: [
          'fried-chicken-65',
          'fried-chicken-95',
          'fried-chicken-139',
          'garlic-fried-chicken-rice-70',
          'fried-chicken-with-rice-60',
          'near-fried-chicken-6',
        ],
      },
    ],
  ])('does not call Jev with %s', async (_, params) => {
    const reply = await ask(params);
    expect(sent).toEqual([]);
    expect(reply).toMatchObject({ probabilities: null, raw: null, hiddenMenuItemIds: [] });
  });

  it.each([undefined, '0.9'])('throws an error naming the menu item when its noul is %s', async (bad) => {
    await expect(ask({}, { nouls: { 'fried-chicken-139': bad } })).rejects.toThrow('"ไก่ทอดหาดใหญ่ (ครอบครัว)"');
  });

  it('throws Jev\'s error', async () => {
    await expect(ask({}, { status: 529, body: { error: 'overloaded' } })).rejects.toThrow('Jev error 529: overloaded');
  });
});

describe.skipIf(!process.env.TYPESAFE_API_KEY)('planted top-up cases (live API)', { timeout: 30_000 }, () => {
  it.each([
    ['ไก่ทอดหาดใหญ่ (เล็ก)', 'near-fried-chicken', 'fried-chicken-65', [['near-fried-chicken-6']]],
    ['ไอศกรีมกะทิ', 'shabu-ari', 'shabu-ari-5', [['shabu-ari-6']]],
    ['บัวลอยไข่หวาน', 'bua-loy', 'bua-loy-1', [['bua-loy-4'], ['bua-loy-2', 'bua-loy-3']]],
  ])('%s at %s gets the planted top-ups first', async (name, restaurantId, id, first) => {
    const apiKey = process.env.TYPESAFE_API_KEY;
    const reply = await topUps(db, { restaurantId, parser: 'jev', basket: [id], unwanted: [], apiKey });
    expect(reply.topUps.slice(0, first.length).map((t) => t.menuItemIds)).toEqual(first);
    const { request } = reply.raw;
    expect(request).toMatchObject({ model: 'jev-latest', state: { basket: [name] } });
    expect(Object.keys(request.questions)).toEqual(menu(db, restaurantId).menuItems.map((m) => m.id).filter((m) => m !== id));
    for (const q of Object.values(request.questions)) expect(q.type).toBe('noul');
  });

  it('after a Jev search for "ของหวานไม่เอาเครื่องดื่ม", บัวลอยไข่หวาน at bua-loy gets no top-up with the drink', async () => {
    const apiKey = process.env.TYPESAFE_API_KEY;
    const { split } = await search(db, 'ของหวานไม่เอาเครื่องดื่ม', 'jev', { apiKey, tokenizerUrl: inject('tokenizerUrl') });
    const inside = split.inside;
    const reply = await topUps(db, { restaurantId: 'bua-loy', parser: 'jev', basket: ['bua-loy-1'], unwanted: [], inside, apiKey });
    expect(reply.raw.request.state.unwanted).toBe(split.inside);
    expect(reply.unwantedProbabilities['bua-loy-4']).toBeGreaterThan(0.5);
    expect(reply.topUps.length).toBeGreaterThan(0);
    for (const t of reply.topUps) expect(t.menuItemIds).not.toContain('bua-loy-4');
    expect(reply.hiddenMenuItemIds).toContain('bua-loy-4');
  });
});
