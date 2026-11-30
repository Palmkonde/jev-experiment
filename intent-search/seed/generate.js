// Writes seed/restaurants.jsonl. Run by hand (`bun run generate`), then commit the JSONL.
// Planted restaurants have hand-set km, bearing and prep minutes so the spec's planted
// outcomes hold (delivery time = prep + 3 min per km). The rest get random positions within
// 10 km and random prep minutes from a fixed seed, so a rerun gives the same file.
import { writeFileSync } from 'node:fs';
import { USER_LOCATION } from '../src/constants.js';

const FRIED_CHICKEN = ['fried_chicken'];
// Menu items are [name, price, food types, id?]. Without an id, the id is `<restaurant id>-<n>`.
const RESTAURANTS = [
  // Planted: "ข้าวไก่ทอด" with the filters ราคาไม่เกิน 90 บาท and ส่งภายใน 30 นาที. 2 km + 8 prep = 14 min.
  { id: 'near-fried-chicken', name: 'ไก่ทอดหาดใหญ่ป้าแดง', categories: ['chicken_rice_fried_chicken'], km: 2, bearing: 30, prep: 8, menu: [
    ['ไก่ทอดหาดใหญ่ (เล็ก)', 65, FRIED_CHICKEN, 'fried-chicken-65'],
    ['ไก่ทอดหาดใหญ่ (ใหญ่)', 95, FRIED_CHICKEN, 'fried-chicken-95'],
    ['ไก่ทอดหาดใหญ่ (ครอบครัว)', 139, FRIED_CHICKEN, 'fried-chicken-139'],
    ['ข้าวไก่ทอดกระเทียม', 70, FRIED_CHICKEN, 'garlic-fried-chicken-rice-70'],
    ['ไก่ทอดกับข้าวสวย', 60, FRIED_CHICKEN, 'fried-chicken-with-rice-60'],
    ['ส้มตำไทย', 45, ['som_tam']],
  ] },
  // Planted: a menu item with two food types. 3 km + 7 prep = 16 min.
  { id: 'near-chicken-rice', name: 'ข้าวมันไก่เฮียตี๋', categories: ['chicken_rice_fried_chicken'], km: 3, bearing: 120, prep: 7, menu: [
    ['ข้าวมันไก่ทอด', 55, ['chicken_rice', 'fried_chicken'], 'khao-man-kai-tod-55'],
    ['ข้าวมันไก่ต้ม', 50, ['chicken_rice']],
    ['ข้าวมันไก่ (พิเศษ)', 70, ['chicken_rice']],
    ['น้ำกระเจี๊ยบ', 20, ['drink']],
  ] },
  // Planted: hidden by a ส่งภายใน 30 นาที filter, shown for "ไก่ทอดไม่รีบ". 9 km + 13 prep = 40 min.
  { id: 'far-fried-chicken', name: 'ไก่ทอดเจ๊หมวย', categories: ['chicken_rice_fried_chicken'], km: 9, bearing: 250, prep: 13, menu: [
    ['ไก่ทอดน้ำปลา', 85, FRIED_CHICKEN, 'fried-chicken-far-85'],
    ['ข้าวมันไก่ต้ม', 45, ['chicken_rice']],
    ['ข้าวมันไก่ (พิเศษ)', 60, ['chicken_rice']],
    ['น้ำเก๊กฮวย', 20, ['drink']],
  ] },
  // Planted recommended restaurant tie: the only ข้าวขาหมู sellers, same menu and prices,
  // 13 vs 18 min (both ≤ 20, so a ส่งภายใน filter of 20 min or more keeps both). The faster ranks first.
  { id: 'kha-moo-fast', name: 'ข้าวขาหมูเจ้าเก่าอารีย์', categories: ['made_to_order'], km: 1, bearing: 300, prep: 10, menu: [
    ['ข้าวขาหมู', 60, ['pork_leg_rice'], 'kha-moo-fast-60'],
    ['ข้าวขาหมู (พิเศษ)', 80, ['pork_leg_rice'], 'kha-moo-fast-80'],
    ['น้ำเก๊กฮวย', 20, ['drink']],
    ['ชาเย็น', 30, ['drink']],
  ] },
  { id: 'kha-moo-slow', name: 'ข้าวขาหมูตาโต', categories: ['made_to_order'], km: 2, bearing: 200, prep: 12, menu: [
    ['ข้าวขาหมู', 60, ['pork_leg_rice'], 'kha-moo-slow-60'],
    ['ข้าวขาหมู (พิเศษ)', 80, ['pork_leg_rice'], 'kha-moo-slow-80'],
    ['น้ำเก๊กฮวย', 20, ['drink']],
    ['ชาเย็น', 30, ['drink']],
  ] },
  // Planted: two สุกี้/ชาบู prices far apart, for the price filter. 1.5 km + 10 prep = 14.5 min.
  { id: 'shabu-ari', name: 'ชาบูซอยอารีย์', categories: ['shabu_mookata', 'japanese'], km: 1.5, bearing: 80, prep: 10, menu: [
    ['สุกี้ชุดเล็ก', 159, ['suki_shabu']],
    ['ชาบูชุดหมู', 199, ['suki_shabu'], 'shabu-199'],
    ['ชาบูชุดเนื้อ', 399, ['suki_shabu']],
    ['ชาบูชุดวากิว', 599, ['suki_shabu'], 'shabu-599'],
    ['ไอศกรีมกะทิ', 39, ['dessert']],
    ['ชาเขียวเย็น', 45, ['drink']],
  ] },
  // Random positions and prep minutes from here on.
  { id: 'isan-nua', name: 'ส้มตำนัวอารีย์', categories: ['isan'], menu: [
    ['ส้มตำไทย', 50, ['som_tam']],
    ['ส้มตำปูปลาร้า', 55, ['som_tam']],
    ['ลาบหมู', 70, ['larb']],
    ['น้ำตกหมู', 80, ['larb']],
    ['ต้มแซ่บกระดูกอ่อน', 90, ['tom_yum']],
  ] },
  { id: 'larb-lung-chan', name: 'ลาบเป็ดลุงชาญ', categories: ['isan'], menu: [
    ['ลาบเป็ด', 80, ['larb']],
    ['น้ำตกเนื้อ', 90, ['larb']],
    ['ส้มตำลาว', 50, ['som_tam']],
    ['ไก่ทอดสมุนไพร', 89, FRIED_CHICKEN],
  ] },
  { id: 'boat-noodle', name: 'ก๋วยเตี๋ยวเรือป้าศรี', categories: ['noodles'], menu: [
    ['ก๋วยเตี๋ยวเรือหมู', 50, ['noodles']],
    ['ก๋วยเตี๋ยวเรือเนื้อ', 60, ['noodles']],
    ['ก๋วยเตี๋ยวต้มยำ', 60, ['noodles', 'tom_yum']],
    ['น้ำเก๊กฮวย', 20, ['drink']],
  ] },
  { id: 'bamee-moo-daeng', name: 'บะหมี่หมูแดงเจ๊เล็ก', categories: ['noodles'], menu: [
    ['บะหมี่หมูแดง', 60, ['noodles', 'red_crispy_pork']],
    ['บะหมี่เกี๊ยว', 55, ['noodles']],
    ['ข้าวหมูแดง', 60, ['red_crispy_pork']],
    ['ข้าวหมูกรอบ', 65, ['red_crispy_pork']],
    ['ข้าวหมูแดงหมูกรอบ', 75, ['red_crispy_pork']],
  ] },
  { id: 'krua-pa-nid', name: 'ครัวป้านิดตามสั่ง', categories: ['made_to_order'], menu: [
    ['กะเพราหมูสับไข่ดาว', 60, ['kaphrao']],
    ['กะเพราไก่', 55, ['kaphrao']],
    ['ข้าวผัดหมู', 55, ['fried_rice']],
    ['ข้าวผัดกุ้ง', 70, ['fried_rice']],
    ['ต้มยำกุ้งน้ำข้น', 120, ['tom_yum']],
    ['สุกี้น้ำทะเล', 89, ['suki_shabu']],
  ] },
  { id: 'tam-sang-lung-wang', name: 'ตามสั่งลุงหวัง', categories: ['made_to_order'], menu: [
    ['กะเพราหมูกรอบ', 70, ['kaphrao', 'red_crispy_pork']],
    ['กะเพราทะเล', 80, ['kaphrao']],
    ['ข้าวผัดปู', 90, ['fried_rice']],
    ['ต้มยำไก่', 80, ['tom_yum']],
    ['ปีกไก่ทอดน้ำปลา', 45, FRIED_CHICKEN],
  ] },
  { id: 'burger-baan-suan', name: 'เบอร์เกอร์บ้านสวน', categories: ['fast_food'], menu: [
    ['ชีสเบอร์เกอร์', 129, ['burger_pizza']],
    ['ดับเบิ้ลชีสเบอร์เกอร์', 189, ['burger_pizza']],
    ['ไก่ป๊อป', 39, FRIED_CHICKEN],
    ['ไก่ทอด 2 ชิ้น', 79, FRIED_CHICKEN],
    ['โคล่า', 25, ['drink']],
  ] },
  { id: 'pizza-tao-tan', name: 'พิซซ่าเตาถ่านอารีย์', categories: ['fast_food'], menu: [
    ['พิซซ่ามาร์เกอริต้า (ถาดเล็ก)', 199, ['burger_pizza']],
    ['พิซซ่ามาร์เกอริต้า (ถาดใหญ่)', 329, ['burger_pizza']],
    ['พิซซ่าฮาวายเอี้ยน (ถาดเล็ก)', 219, ['burger_pizza']],
    ['ปีกไก่ทอด 6 ชิ้น', 99, FRIED_CHICKEN],
    ['น้ำมะนาวโซดา', 45, ['drink']],
  ] },
  { id: 'korean-chicken', name: 'ไก่ทอดเกาหลีบ้านโซล', categories: ['fast_food', 'chicken_rice_fried_chicken'], menu: [
    ['ไก่ทอดเกาหลี (เล็ก)', 75, FRIED_CHICKEN],
    ['ไก่ทอดเกาหลี (ใหญ่)', 119, FRIED_CHICKEN],
    ['รามยอน', 69, ['noodles']],
    ['ชานมไข่มุก', 55, ['drink']],
  ] },
  { id: 'sushi-oto', name: 'ซูชิโอโตะ', categories: ['japanese'], menu: [
    ['ซูชิแซลมอน (2 ชิ้น)', 59, ['sushi_japanese']],
    ['ซาชิมิแซลมอน', 199, ['sushi_japanese']],
    ['ข้าวหน้าปลาไหล', 259, ['sushi_japanese']],
    ['ราเมงทงคตสึ', 189, ['sushi_japanese', 'noodles']],
    ['ชาเขียวร้อน', 35, ['drink']],
    ['โมจิ', 49, ['dessert']],
  ] },
  { id: 'don-ten', name: 'ข้าวหน้าญี่ปุ่นเท็นจัง', categories: ['japanese'], menu: [
    ['ข้าวหน้าหมูทงคัตสึ', 129, ['sushi_japanese']],
    ['ข้าวหน้าไก่เทริยากิ', 109, ['sushi_japanese']],
    ['ข้าวผัดญี่ปุ่น', 99, ['fried_rice', 'sushi_japanese']],
    ['ชาเขียวเย็น', 45, ['drink']],
  ] },
  { id: 'cafe-tai-ton-mai', name: 'คาเฟ่ใต้ต้นไม้', categories: ['cafe_dessert'], menu: [
    ['บิงซูมะม่วง', 159, ['dessert']],
    ['โทสต์เนยน้ำตาล', 69, ['dessert']],
    ['ครัวซองต์', 75, ['dessert']],
    ['ลาเต้เย็น', 65, ['drink']],
    ['ชาไทยเย็น', 50, ['drink']],
  ] },
  { id: 'bua-loy', name: 'บัวลอยแม่ปราณี', categories: ['cafe_dessert'], menu: [
    ['บัวลอยไข่หวาน', 40, ['dessert']],
    ['ทับทิมกรอบ', 35, ['dessert']],
    ['ลอดช่องสิงคโปร์', 30, ['dessert']],
    ['น้ำมะพร้าวปั่น', 45, ['drink']],
  ] },
  { id: 'shabu-mor-diew', name: 'ชาบูหม้อเดี่ยวสุขใจ', categories: ['shabu_mookata'], menu: [
    ['ชาบูหม้อเดี่ยวหมู', 249, ['suki_shabu']],
    ['ชาบูหม้อเดี่ยวทะเล', 299, ['suki_shabu']],
    ['ชาบูหม้อเดี่ยวเนื้อพรีเมียม', 499, ['suki_shabu']],
    ['ไอศกรีมวานิลลา', 29, ['dessert']],
    ['น้ำแดงโซดา', 25, ['drink']],
  ] },
];

// mulberry32: a tiny seeded PRNG, so the random part is the same on every run.
let s = 20261126;
const rand = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Equirectangular offset; within 0.01 km of the haversine distance at this range.
const KM_PER_DEGREE = 111.195;
const place = (km, bearing) => {
  const b = (bearing * Math.PI) / 180;
  const cosLat = Math.cos((USER_LOCATION.lat * Math.PI) / 180);
  return {
    lat: +(USER_LOCATION.lat + (km * Math.cos(b)) / KM_PER_DEGREE).toFixed(6),
    lng: +(USER_LOCATION.lng + (km * Math.sin(b)) / (KM_PER_DEGREE * cosLat)).toFixed(6),
  };
};

const lines = RESTAURANTS.map(({ id, name, categories, km, bearing, prep, menu }) => {
  const random = km === undefined;
  const { lat, lng } = random ? place(0.5 + rand() * 9.5, rand() * 360) : place(km, bearing);
  return JSON.stringify({
    id,
    name,
    lat,
    lng,
    prep_minutes: random ? 5 + Math.floor(rand() * 11) : prep,
    categories,
    menu_items: menu.map(([itemName, price, foodTypes, itemId], i) => ({
      id: itemId ?? `${id}-${i + 1}`,
      name: itemName,
      price,
      food_types: foodTypes,
    })),
  });
});

writeFileSync(new URL('./restaurants.jsonl', import.meta.url), lines.join('\n') + '\n');
console.log(`wrote ${lines.length} restaurants`);
