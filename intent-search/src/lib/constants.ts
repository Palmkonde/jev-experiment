import type { Question } from './types.ts';

export const USER_LOCATION = { label: 'BTS อารีย์ (จำลอง)', lat: 13.7797, lng: 100.5447 };

export const PARSERS: Record<string, string> = { regex: 'Regex', jev: 'Jev' };

export const FOOD_TYPES: Record<string, string> = {
  fried_chicken: 'ไก่ทอด',
  chicken_rice: 'ข้าวมันไก่',
  kaphrao: 'กะเพรา',
  fried_rice: 'ข้าวผัด',
  noodles: 'ก๋วยเตี๋ยว',
  som_tam: 'ส้มตำ',
  larb: 'ลาบ/น้ำตก',
  pork_leg_rice: 'ข้าวขาหมู',
  red_crispy_pork: 'หมูแดง/หมูกรอบ',
  suki_shabu: 'สุกี้/ชาบู',
  sushi_japanese: 'ซูชิ/ญี่ปุ่น',
  burger_pizza: 'เบอร์เกอร์/พิซซ่า',
  tom_yum: 'ต้มยำ',
  dessert: 'ของหวาน',
  drink: 'เครื่องดื่ม',
};

export const CATEGORIES: Record<string, string> = {
  chicken_rice_fried_chicken: 'ข้าวมันไก่/ไก่ทอด',
  made_to_order: 'อาหารตามสั่ง',
  noodles: 'ก๋วยเตี๋ยว',
  isan: 'อาหารอีสาน',
  fast_food: 'ฟาสต์ฟู้ด',
  japanese: 'อาหารญี่ปุ่น',
  cafe_dessert: 'คาเฟ่/ของหวาน',
  shabu_mookata: 'ชาบู/หมูกระทะ',
};

// The tag list: the 15 starter tags, then the tags added after them. A tag is its own word.
export const TAGS = ['ทอด', 'ผัด', 'ต้ม', 'ดิบ', 'หมู', 'ไก่', 'เนื้อ', 'เป็ด', 'กุ้ง', 'ปลา', 'ปู', 'ไข่', 'เผ็ด', 'หวาน', 'เย็น', 'ทะเล'];

export const TYPE_OPTIONS: Record<string, string> = { ...FOOD_TYPES, unspecified: 'ไม่ระบุ' };
export const UNWANTED_OPTIONS: Record<string, string> = { ...FOOD_TYPES, none: 'ไม่มี' };
export const TAG_OPTIONS: Record<string, string> = { ...Object.fromEntries(TAGS.map((t) => [t, t])), none: 'ไม่มี' };
export const QUESTION_OPTIONS: Record<string, Record<string, string>> = { type: TYPE_OPTIONS, unwanted: UNWANTED_OPTIONS, wantedTags: TAG_OPTIONS, unwantedTags: TAG_OPTIONS };

export const FOOD_TYPE_KEYWORDS: Record<string, string[]> = {
  fried_chicken: ['ไก่ทอด', 'ไก่ป๊อป'],
  chicken_rice: ['ข้าวมันไก่'],
  kaphrao: ['กะเพรา', 'กระเพรา'],
  fried_rice: ['ข้าวผัด'],
  noodles: ['ก๋วยเตี๋ยว', 'บะหมี่', 'ราเมง', 'รามยอน', 'เกาเหลา'],
  som_tam: ['ส้มตำ', 'ตำไทย', 'ตำปู'],
  larb: ['ลาบ', 'น้ำตก'],
  pork_leg_rice: ['ขาหมู'],
  red_crispy_pork: ['หมูแดง', 'หมูกรอบ'],
  suki_shabu: ['ชาบู', 'สุกี้'],
  sushi_japanese: ['ซูชิ', 'ซาชิมิ', 'ญี่ปุ่น', 'ข้าวหน้า'],
  burger_pizza: ['เบอร์เกอร์', 'พิซซ่า'],
  tom_yum: ['ต้มยำ', 'ต้มแซ่บ'],
  dessert: ['ของหวาน', 'ขนม', 'บิงซู', 'ไอศกรีม', 'บัวลอย'],
  drink: ['เครื่องดื่ม', 'กาแฟ', 'ชานม', 'ชาเย็น', 'ชาไทย', 'น้ำปั่น', 'ไข่มุก'],
};

export const NEGATION_WORDS = ['ไม่เอา', 'ไม่ใช่', 'ไม่อยากกิน', 'ไม่กิน', 'ยกเว้น'];

export const SCOPE_ENDING_WORDS = ['เอา', 'อยาก', 'ขอ', 'แต่'];

export const TOKENIZER_PORT = 8765;
export const tokenizerAddress = (port: number | string) => `http://127.0.0.1:${port}`;

export const MINUTES_PER_KM = 3;

export const MIN_MATCH_CONFIDENCE = 0.5;

export const MAX_RECOMMENDED_RESTAURANTS = 5;

export const MIN_SPEND = 80;

export const MAX_TOP_UPS = 3;

// Adjust point A23: a reviewer with this many reviews, all 1 star or all 5, carries the Reviewer flag.
export const MIN_REVIEWS_FOR_FLAG = 5;

// Adjust point A22: a restaurant with fewer reviews than this has too few to summarise.
export const MIN_REVIEWS_FOR_SUMMARY = 5;

export const JEV_MODEL = 'jev-latest';

// A menu item as Jev's relatedness and unwanted questions name it: its kept tags beside its name, no tag meanings.
export const nameWithTags = ({ name, tags }: { name: string; tags: string[] }) => (tags.length ? `${name} (${tags.join(', ')})` : name);

export const relatednessQuestion = (name: string): Question => ({
  type: 'noul',
  instructions: `เมนู "${name}" กับคำค้นหาเกี่ยวข้องกันไหม`,
  criteria: { true: 'เกี่ยวข้องกันมากที่สุด', false: 'ไม่เกี่ยวข้องกันเลย' },
});

export const goesWithQuestion = (name: string): Question => ({
  type: 'noul',
  instructions: { candidate: name, question: 'คนที่สั่งอาหารใน `basket` แล้ว น่าจะสั่ง `candidate` เพิ่มเพื่อกินด้วยกันไหม' },
  criteria: {
    true: 'น่าสั่งเพิ่ม เพราะเป็นของคนละอย่างที่ช่วยเสริมมื้อ เช่น กับข้าว ของกินเล่น เครื่องดื่ม หรือของหวาน',
    false: 'ไม่น่าสั่งเพิ่ม เพราะเป็นอาหารอย่างเดียวกับที่มีใน `basket` แล้ว แม้ต่างขนาดหรือเสิร์ฟพร้อมข้าว หรือกินด้วยกันไม่เข้า',
  },
});

export const MIN_NOUL_PROBABILITY = 0.5;

export const MAX_UNWANTED_PROBABILITY = 0.5;

export const unwantedQuestion = (name: string): Question => ({
  type: 'noul',
  instructions: { candidate: name, question: 'เมนู `candidate` เป็นอาหารที่ `unwanted` เอ่ยถึงไหม' },
  criteria: {
    true: 'ใช่ `candidate` คืออาหารที่ระบุใน `unwanted` หรือเป็นอาหารชนิดนั้น',
    false: 'ไม่ใช่ `candidate` ไม่ใช่อาหารที่ระบุใน `unwanted` และไม่ใช่อาหารชนิดนั้น',
  },
});

const foodNoul = (label: string): Question => ({
  type: 'noul',
  instructions: `ข้อความค้นหาบอกชื่ออาหารที่จัดอยู่ในประเภท "${label}" ใช่ไหม? จะเอ่ยชื่อประเภทเอง หรือชื่ออาหารอย่างใดอย่างหนึ่งในประเภทนี้ก็นับ ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค`,
  criteria: {
    true: `ข้อความค้นหามีคำว่า ${label} หรือชื่ออาหารอย่างใดอย่างหนึ่งในประเภท ${label}`,
    false: `ข้อความค้นหาไม่ได้เอ่ยถึง ${label} หรืออาหารใดในประเภทนี้`,
  },
});

export const JEV_QUESTIONS = { type: Object.fromEntries(Object.entries(FOOD_TYPES).map(([k, label]) => [`type_${k}`, foodNoul(label)])) };
