// Writes answer-keys.json from ticket 04's ## Answer, over the 95 seed menu items. Run: node answer-keys.js
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const SEED = new URL('../../../../intent-search/seed/restaurants.jsonl', import.meta.url);
const items = readFileSync(SEED, 'utf8').split('\n').filter(Boolean).flatMap((l) => JSON.parse(l).menu_items);
assert.equal(items.length, 95);

const notes = [];
// A ticket name maps to every id with that name; with no exact match, to names starting with it (noted).
const byName = (...names) =>
  names.flatMap((n) => {
    let ids = items.filter((m) => m.name === n).map((m) => m.id);
    if (!ids.length) {
      ids = items.filter((m) => m.name.startsWith(n)).map((m) => m.id);
      notes.push(`"${n}" matched no seed name exactly; matched by prefix: ${ids.join(', ') || 'nothing'}`);
    }
    assert.ok(ids.length, `"${n}" matches no seed menu item`);
    return ids;
  });
const ofType = (t) => items.filter((m) => m.food_types.includes(t)).map((m) => m.id);
const where = (f) => items.filter(f).map((m) => m.id);

// rest: the list every unlisted id falls into.
const KEYS = [
  { query: 'อยากกินกุ้ง', mustShow: byName('ข้าวผัดกุ้ง', 'ต้มยำกุ้งน้ำข้น'), either: byName('กะเพราทะเล', 'สุกี้น้ำทะเล', 'ชาบูหม้อเดี่ยวทะเล', 'ส้มตำไทย'), rest: 'mustHide' },
  {
    query: 'อะไรก็ได้ที่ไม่ใช่ของทอด',
    mustHide: [...ofType('fried_chicken'), ...byName('ข้าวมันไก่ทอด', 'ข้าวหมูกรอบ', 'ข้าวหมูแดงหมูกรอบ', 'กะเพราหมูกรอบ', 'ข้าวหน้าหมูทงคัตสึ')],
    either: byName('กะเพราหมูสับไข่ดาว'),
    rest: 'mustShow',
  },
  {
    query: 'ไม่เผ็ด',
    mustHide: byName('ส้มตำไทย', 'ส้มตำปูปลาร้า', 'ส้มตำลาว', 'ลาบหมู', 'ลาบเป็ด', 'น้ำตกหมู', 'น้ำตกเนื้อ', 'ต้มแซ่บกระดูกอ่อน', 'ก๋วยเตี๋ยวต้มยำ', 'ต้มยำกุ้งน้ำข้น', 'ต้มยำไก่', 'กะเพราหมูสับไข่ดาว', 'กะเพราไก่', 'กะเพราหมูกรอบ', 'กะเพราทะเล'),
    either: [...byName('ไก่ทอดเกาหลี (เล็ก)', 'ไก่ทอดเกาหลี (ใหญ่)', 'รามยอน'), ...ofType('suki_shabu')],
    rest: 'mustShow',
  },
  { query: 'ของหวานเย็นๆ', mustShow: byName('ไอศกรีมกะทิ', 'ไอศกรีมวานิลลา', 'บิงซูมะม่วง', 'ทับทิมกรอบ', 'ลอดช่องสิงคโปร์'), either: byName('โมจิ', 'น้ำมะพร้าวปั่น'), rest: 'mustHide' },
  { query: 'ข้าวผัดกุ้ง', mustShow: byName('ข้าวผัดกุ้ง'), either: byName('ข้าวผัดหมู', 'ข้าวผัดปู', 'ข้าวผัดญี่ปุ่น'), rest: 'mustHide' },
  (() => {
    const either = byName('ไก่ทอดเกาหลี (เล็ก)', 'ไก่ทอดเกาหลี (ใหญ่)', 'ไก่ทอดสมุนไพร');
    return { query: 'ไก่ทอดไม่เผ็ด', mustShow: ofType('fried_chicken').filter((id) => !either.includes(id)), either, rest: 'mustHide' };
  })(),
  { query: 'ไม่เอาหมู', mustHide: [...where((m) => m.name.includes('หมู')), ...byName('ราเมงทงคตสึ', 'ต้มแซ่บกระดูกอ่อน', 'พิซซ่าฮาวายเอี้ยน')], either: byName('บะหมี่เกี๊ยว'), rest: 'mustShow' },
  { query: 'ชานมไข่มุก', mustShow: byName('ชานมไข่มุก'), mustHide: where((m) => !m.food_types.includes('drink') && m.name.includes('ไข่')), rest: 'either' },
];

const keys = KEYS.map(({ query, rest, ...lists }) => {
  const out = { query, mustShow: [], mustHide: [], either: [] };
  for (const [k, ids] of Object.entries(lists)) out[k] = [...new Set(ids)];
  const listed = Object.values(out).slice(1).flat();
  assert.equal(new Set(listed).size, listed.length, `${query}: an id is in two lists`);
  out[rest].push(...items.map((m) => m.id).filter((id) => !listed.includes(id)));
  const all = [...out.mustShow, ...out.mustHide, ...out.either];
  assert.equal(all.length, 95, `${query}: not a partition`);
  assert.deepEqual(new Set(all), new Set(items.map((m) => m.id)), `${query}: not a partition`);
  return out;
});

writeFileSync(new URL('answer-keys.json', import.meta.url), JSON.stringify(keys, null, 2) + '\n');
for (const k of keys) console.log(k.query, 'show', k.mustShow.length, 'hide', k.mustHide.length, 'either', k.either.length);
for (const n of notes) console.log('NOTE', n);
