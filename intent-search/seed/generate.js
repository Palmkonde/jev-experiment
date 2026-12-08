import { writeFileSync } from 'node:fs';
import { USER_LOCATION } from '../src/lib/constants.ts';

// Each menu item name's tags, kept by hand from Jev's suggested tags, blind to Jev's order.
// Size variants of a dish share a name's tags. A name with no kept tag has [].
const TAGS_BY_NAME = {
  'ไก่ทอดหาดใหญ่ (เล็ก)': ['ทอด', 'ไก่'],
  'ไก่ทอดหาดใหญ่ (ใหญ่)': ['ทอด', 'ไก่'],
  'ไก่ทอดหาดใหญ่ (ครอบครัว)': ['ทอด', 'ไก่'],
  'ข้าวไก่ทอดกระเทียม': ['ทอด', 'ไก่'],
  'ไก่ทอดกับข้าวสวย': ['ทอด', 'ไก่'],
  'ส้มตำไทย': ['เผ็ด'],
  'ข้าวมันไก่ทอด': ['ทอด', 'ไก่'],
  'ข้าวมันไก่ต้ม': ['ต้ม', 'ไก่'],
  'ข้าวมันไก่ (พิเศษ)': ['ต้ม', 'ไก่'],
  'น้ำกระเจี๊ยบ': ['หวาน', 'เย็น'],
  'ไก่ทอดน้ำปลา': ['ทอด', 'ไก่'],
  'น้ำเก๊กฮวย': ['หวาน', 'เย็น'],
  'ข้าวขาหมู': ['ต้ม', 'หมู'],
  'ข้าวขาหมู (พิเศษ)': ['ต้ม', 'หมู'],
  'ชาเย็น': ['หวาน', 'เย็น'],
  'สุกี้ชุดเล็ก': ['ต้ม', 'หมู'],
  'ชาบูชุดหมู': ['ต้ม', 'หมู'],
  'ชาบูชุดเนื้อ': ['ต้ม', 'เนื้อ'],
  'ชาบูชุดวากิว': ['ต้ม', 'เนื้อ'],
  'ไอศกรีมกะทิ': ['หวาน', 'เย็น'],
  'ชาเขียวเย็น': ['หวาน', 'เย็น'],
  'ส้มตำปูปลาร้า': ['ปู', 'เผ็ด'],
  'ลาบหมู': ['หมู', 'เผ็ด'],
  'น้ำตกหมู': ['หมู', 'เผ็ด'],
  'ต้มแซ่บกระดูกอ่อน': ['ต้ม', 'หมู', 'เผ็ด'],
  'ลาบเป็ด': ['เป็ด', 'เผ็ด'],
  'น้ำตกเนื้อ': ['เนื้อ', 'เผ็ด'],
  'ส้มตำลาว': ['เผ็ด'],
  'ไก่ทอดสมุนไพร': ['ทอด', 'ไก่'],
  'ก๋วยเตี๋ยวเรือหมู': ['ต้ม', 'หมู'],
  'ก๋วยเตี๋ยวเรือเนื้อ': ['ต้ม', 'เนื้อ'],
  'ก๋วยเตี๋ยวต้มยำ': ['ต้ม', 'กุ้ง', 'เผ็ด'],
  'บะหมี่หมูแดง': ['ต้ม', 'หมู'],
  'บะหมี่เกี๊ยว': ['ต้ม'],
  'ข้าวหมูแดง': ['หมู'],
  'ข้าวหมูกรอบ': ['ทอด', 'หมู'],
  'ข้าวหมูแดงหมูกรอบ': ['ทอด', 'หมู'],
  'กะเพราหมูสับไข่ดาว': ['ผัด', 'หมู', 'ไข่'],
  'กะเพราไก่': ['ไก่'],
  'ข้าวผัดหมู': ['หมู'],
  'ข้าวผัดกุ้ง': ['กุ้ง'],
  'ต้มยำกุ้งน้ำข้น': ['ต้ม', 'กุ้ง'],
  'สุกี้น้ำทะเล': ['ต้ม', 'กุ้ง', 'ปลา', 'ปู', 'ทะเล'],
  'กะเพราหมูกรอบ': ['ทอด', 'หมู'],
  'กะเพราทะเล': ['กุ้ง', 'ปลา', 'ปู', 'ทะเล'],
  'ข้าวผัดปู': ['ผัด', 'ปู'],
  'ต้มยำไก่': ['ต้ม', 'ไก่'],
  'ปีกไก่ทอดน้ำปลา': ['ทอด', 'ไก่'],
  'ชีสเบอร์เกอร์': ['เนื้อ'],
  'ดับเบิ้ลชีสเบอร์เกอร์': ['เนื้อ'],
  'ไก่ป๊อป': ['ทอด', 'ไก่'],
  'ไก่ทอด 2 ชิ้น': ['ทอด', 'ไก่'],
  'โคล่า': ['หวาน', 'เย็น'],
  'พิซซ่ามาร์เกอริต้า (ถาดเล็ก)': [],
  'พิซซ่ามาร์เกอริต้า (ถาดใหญ่)': [],
  'พิซซ่าฮาวายเอี้ยน (ถาดเล็ก)': [],
  'ปีกไก่ทอด 6 ชิ้น': ['ทอด', 'ไก่'],
  'น้ำมะนาวโซดา': ['หวาน', 'เย็น'],
  'ไก่ทอดเกาหลี (เล็ก)': ['ทอด', 'ไก่'],
  'ไก่ทอดเกาหลี (ใหญ่)': ['ทอด', 'ไก่'],
  'รามยอน': ['ต้ม', 'ไก่'],
  'ชานมไข่มุก': ['หวาน', 'เย็น'],
  'ซูชิแซลมอน (2 ชิ้น)': ['ดิบ', 'ปลา'],
  'ซาชิมิแซลมอน': ['ดิบ', 'ปลา'],
  'ข้าวหน้าปลาไหล': ['ปลา'],
  'ราเมงทงคตสึ': ['ต้ม', 'หมู'],
  'ชาเขียวร้อน': ['หวาน'],
  'โมจิ': ['หวาน', 'เย็น'],
  'ข้าวหน้าหมูทงคัตสึ': ['หมู'],
  'ข้าวหน้าไก่เทริยากิ': ['ไก่'],
  'ข้าวผัดญี่ปุ่น': ['ผัด'],
  'บิงซูมะม่วง': ['หวาน', 'เย็น'],
  'โทสต์เนยน้ำตาล': ['หวาน', 'เย็น'],
  'ครัวซองต์': ['หวาน'],
  'ลาเต้เย็น': ['หวาน', 'เย็น'],
  'ชาไทยเย็น': ['หวาน', 'เย็น'],
  'บัวลอยไข่หวาน': ['หวาน'],
  'ทับทิมกรอบ': ['หวาน', 'เย็น'],
  'ลอดช่องสิงคโปร์': ['หวาน', 'เย็น'],
  'น้ำมะพร้าวปั่น': ['หวาน', 'เย็น'],
  'ชาบูหม้อเดี่ยวหมู': ['ต้ม', 'หมู'],
  'ชาบูหม้อเดี่ยวทะเล': ['ต้ม', 'กุ้ง', 'ปลา', 'ปู', 'ทะเล'],
  'ชาบูหม้อเดี่ยวเนื้อพรีเมียม': ['ต้ม', 'เนื้อ'],
  'ไอศกรีมวานิลลา': ['หวาน', 'เย็น'],
  'น้ำแดงโซดา': ['หวาน', 'เย็น'],
};

const FRIED_CHICKEN = ['fried_chicken'];
const RESTAURANTS = [
  { id: 'near-fried-chicken', name: 'ไก่ทอดหาดใหญ่ป้าแดง', categories: ['chicken_rice_fried_chicken'], km: 2, bearing: 30, prep: 8, menu: [
    ['ไก่ทอดหาดใหญ่ (เล็ก)', 65, FRIED_CHICKEN, 'fried-chicken-65'],
    ['ไก่ทอดหาดใหญ่ (ใหญ่)', 95, FRIED_CHICKEN, 'fried-chicken-95'],
    ['ไก่ทอดหาดใหญ่ (ครอบครัว)', 139, FRIED_CHICKEN, 'fried-chicken-139'],
    ['ข้าวไก่ทอดกระเทียม', 70, FRIED_CHICKEN, 'garlic-fried-chicken-rice-70'],
    ['ไก่ทอดกับข้าวสวย', 60, FRIED_CHICKEN, 'fried-chicken-with-rice-60'],
    ['ส้มตำไทย', 45, ['som_tam']],
  ] },
  { id: 'near-chicken-rice', name: 'ข้าวมันไก่เฮียตี๋', categories: ['chicken_rice_fried_chicken'], km: 3, bearing: 120, prep: 7, menu: [
    ['ข้าวมันไก่ทอด', 55, ['chicken_rice', 'fried_chicken'], 'khao-man-kai-tod-55'],
    ['ข้าวมันไก่ต้ม', 50, ['chicken_rice']],
    ['ข้าวมันไก่ (พิเศษ)', 70, ['chicken_rice']],
    ['น้ำกระเจี๊ยบ', 20, ['drink']],
  ] },
  { id: 'far-fried-chicken', name: 'ไก่ทอดเจ๊หมวย', categories: ['chicken_rice_fried_chicken'], km: 9, bearing: 250, prep: 13, menu: [
    ['ไก่ทอดน้ำปลา', 85, FRIED_CHICKEN, 'fried-chicken-far-85'],
    ['ข้าวมันไก่ต้ม', 45, ['chicken_rice']],
    ['ข้าวมันไก่ (พิเศษ)', 60, ['chicken_rice']],
    ['น้ำเก๊กฮวย', 20, ['drink']],
  ] },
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
  { id: 'shabu-ari', name: 'ชาบูซอยอารีย์', categories: ['shabu_mookata', 'japanese'], km: 1.5, bearing: 80, prep: 10, menu: [
    ['สุกี้ชุดเล็ก', 159, ['suki_shabu']],
    ['ชาบูชุดหมู', 199, ['suki_shabu'], 'shabu-199'],
    ['ชาบูชุดเนื้อ', 399, ['suki_shabu']],
    ['ชาบูชุดวากิว', 599, ['suki_shabu'], 'shabu-599'],
    ['ไอศกรีมกะทิ', 39, ['dessert']],
    ['ชาเขียวเย็น', 45, ['drink']],
  ] },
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

let s = 20261126;
const mulberry32 = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const KM_PER_DEGREE = 111.195;
const equirectangularOffset = (km, bearing) => {
  const b = (bearing * Math.PI) / 180;
  const cosLat = Math.cos((USER_LOCATION.lat * Math.PI) / 180);
  return {
    lat: +(USER_LOCATION.lat + (km * Math.cos(b)) / KM_PER_DEGREE).toFixed(6),
    lng: +(USER_LOCATION.lng + (km * Math.sin(b)) / (KM_PER_DEGREE * cosLat)).toFixed(6),
  };
};

const tagsOf = (name) => {
  if (!Object.hasOwn(TAGS_BY_NAME, name)) throw new Error(`No tags kept for "${name}"`);
  return TAGS_BY_NAME[name];
};

const lines = RESTAURANTS.map(({ id, name, categories, km, bearing, prep, menu }) => {
  const random = km === undefined;
  const { lat, lng } = random ? equirectangularOffset(0.5 + mulberry32() * 9.5, mulberry32() * 360) : equirectangularOffset(km, bearing);
  return JSON.stringify({
    id,
    name,
    lat,
    lng,
    prep_minutes: random ? 5 + Math.floor(mulberry32() * 11) : prep,
    categories,
    menu_items: menu.map(([itemName, price, foodTypes, itemId], i) => ({
      id: itemId ?? `${id}-${i + 1}`,
      name: itemName,
      price,
      food_types: foodTypes,
      tags: tagsOf(itemName),
    })),
  });
});

writeFileSync(new URL('./restaurants.jsonl', import.meta.url), lines.join('\n') + '\n');
console.log(`wrote ${lines.length} restaurants`);
