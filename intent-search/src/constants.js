// Shared by server code and the browser, so no Node imports here.
// Keys are English (Jev choice keys must be); values are the Thai labels the page shows.

export const USER_LOCATION = { label: 'BTS อารีย์ (จำลอง)', lat: 13.7797, lng: 100.5447 };

// The parsers: the key the search API takes (?parser=) and the label the page's toggle shows.
export const PARSERS = { regex: 'Regex', jev: 'Jev' };

export const FOOD_TYPES = {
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

export const CATEGORIES = {
  chicken_rice_fried_chicken: 'ข้าวมันไก่/ไก่ทอด',
  made_to_order: 'อาหารตามสั่ง',
  noodles: 'ก๋วยเตี๋ยว',
  isan: 'อาหารอีสาน',
  fast_food: 'ฟาสต์ฟู้ด',
  japanese: 'อาหารญี่ปุ่น',
  cafe_dessert: 'คาเฟ่/ของหวาน',
  shabu_mookata: 'ชาบู/หมูกระทะ',
};

// Answer options for the four questions. Budget and urgency run loosest first, strictest last.
export const TYPE_OPTIONS = { ...FOOD_TYPES, unspecified: 'ไม่ระบุ' };
export const UNWANTED_OPTIONS = { ...FOOD_TYPES, none: 'ไม่มี' };
export const BUDGET_LEVELS = { unspecified: 'ไม่ได้ระบุ', normal: 'ปกติ', cheap: 'ประหยัด', very_cheap: 'ถูกมาก' };
export const URGENCY_LEVELS = { unspecified: 'ไม่ได้ระบุ', normal: 'ปกติ', urgent: 'รีบ', very_urgent: 'ด่วนมาก' };
// Each question's answer options, in question order.
export const QUESTION_OPTIONS = { type: TYPE_OPTIONS, unwanted: UNWANTED_OPTIONS, budget: BUDGET_LEVELS, urgency: URGENCY_LEVELS };

// A1: Regex parser keywords per food type. Every food type whose keyword is in the query counts.
export const FOOD_TYPE_KEYWORDS = {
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
  // No bare 'ชา': it is inside 'ชาบู'.
  drink: ['เครื่องดื่ม', 'กาแฟ', 'ชานม', 'ชาเย็น', 'ชาไทย', 'น้ำปั่น'],
};

// A3: longest delivery time in minutes per urgency level; null means no limit.
export const URGENCY_MAX_MINUTES = { unspecified: null, normal: 45, urgent: 30, very_urgent: 20 };

// A4: price cap per budget level, as the cheapest share of the same food type's prices; null means no cap.
// A menu item with two or more food types uses the looser cap.
export const BUDGET_PRICE_SHARE = { unspecified: null, normal: 0.9, cheap: 0.5, very_cheap: 0.25 };

// A5: delivery time = prep minutes + this many minutes per km of straight-line distance to the user location.
export const MINUTES_PER_KM = 3;

// A6: lowest match confidence that is shown.
export const MIN_MATCH_CONFIDENCE = 0.5;

// A7: most recommended restaurants shown.
export const MAX_RECOMMENDED_RESTAURANTS = 5;

// A9: a number right before or after one of these words is a hard price cap (≤ N บาท) in both parsers.
export const PRICE_NUMBER_WORDS = ['ไม่เกิน', 'ต่ำกว่า', 'ไม่ถึง', 'ถูกกว่า', 'งบ', 'ประมาณ', 'บาท'];

// A10: Regex parser words per urgency level. The longest phrase matches first; the strictest level found wins.
// No word maps to 'normal', so the regex never picks it.
export const URGENCY_WORDS = {
  very_urgent: ['ด่วนมาก', 'ด่วนๆ', 'เดี๋ยวนี้'],
  urgent: ['เร็ว', 'เร็วๆ', 'รีบ', 'ด่วน', 'ใกล้', 'ใกล้ๆ', 'แถวนี้', 'ไม่ไกล', 'ส่งไว'],
  unspecified: ['ไม่รีบ', 'ไม่เร็ว', 'ช้าได้'],
};
// A10, budget: no bare 'แพง', so 'ไม่แพง' can only read as cheap.
export const BUDGET_WORDS = {
  very_cheap: ['ถูกที่สุด', 'ถูกมาก'],
  cheap: ['ถูก', 'ถูกๆ', 'ไม่แพง', 'ประหยัด'],
  normal: ['ราคากลางๆ'],
  unspecified: ['ไม่ถูก', 'แพงได้', 'ไม่จำกัดงบ'],
};

// A8: Jev model version, pinned so results don't change when TypeSafe releases a new model.
export const JEV_MODEL = 'jev-1.13.0';

// A2: the four Jev questions about state = { query }, in Thai. Choice keys stay English (TYPE_OPTIONS / UNWANTED_OPTIONS keys).
// Score criteria run in BUDGET_LEVELS / URGENCY_LEVELS order: index 0 is the loosest level.
export const JEV_QUESTIONS = {
  type: {
    type: 'choice',
    instructions: 'ผู้ค้นหาอยากกินอาหารประเภทใด?',
    criteria: { ...FOOD_TYPES, unspecified: 'ไม่ระบุ: ไม่ได้บอกว่าอยากกินประเภทใด กินอะไรก็ได้ หรือบอกแค่สิ่งที่ไม่ต้องการ' },
  },
  unwanted: {
    type: 'choice',
    // Tuned from the prototype wording. Without the ไม่รีบ example Jev read "ไก่ทอดไม่รีบ" as unwanted ไก่ทอด (.79).
    // The no-spaces sentence gave the most to the last of several food type names written together, of 18 wordings tried,
    // but พิซซ่า in "…ไก่ทอดพิซซ่า" still lands on either side of the 0.5 cut between calls.
    instructions: 'ผู้ค้นหาบอกว่าไม่ต้องการอาหารประเภทใด? ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค',
    criteria: {
      ...FOOD_TYPES,
      none: 'ไม่มี: ไม่ได้บอกว่าไม่ต้องการอาหารประเภทใด คำว่า ไม่ ที่ใช้กับเรื่องอื่น เช่น ไม่รีบ หรือไม่แพง ไม่นับ',
    },
  },
  budget: {
    type: 'score',
    instructions: 'ผู้ค้นหาอยากได้อาหารราคาแค่ไหน เมื่อเทียบกับราคาทั่วไปของอาหารประเภทนั้น?',
    criteria: [
      'ไม่ได้ระบุ: ข้อความค้นหาไม่ได้พูดถึงราคา หรือบอกว่าแพงได้',
      'ปกติ: ราคาทั่วไป ไม่เอาที่แพงเกินไป',
      'ประหยัด: อยากได้ราคาถูก ประหยัด หรือไม่แพง',
      'ถูกมาก: อยากได้ราคาถูกที่สุด',
    ],
  },
  urgency: {
    type: 'score',
    instructions: 'ผู้ค้นหาอยากได้อาหารเร็วแค่ไหน?',
    criteria: [
      'ไม่ได้ระบุ: ข้อความค้นหาไม่ได้พูดถึงความเร็ว หรือบอกว่าไม่รีบ',
      'ปกติ: รอเวลาส่งปกติได้',
      'รีบ: อยากได้เร็ว ส่งไว หรือร้านใกล้ๆ',
      'ด่วนมาก: ต้องการด่วนมาก เดี๋ยวนี้',
    ],
  },
};
