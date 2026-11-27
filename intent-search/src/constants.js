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

// Answer options for the two questions.
export const TYPE_OPTIONS = { ...FOOD_TYPES, unspecified: 'ไม่ระบุ' };
export const UNWANTED_OPTIONS = { ...FOOD_TYPES, none: 'ไม่มี' };
// Each question's answer options, in question order.
export const QUESTION_OPTIONS = { type: TYPE_OPTIONS, unwanted: UNWANTED_OPTIONS };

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

// A5: delivery time = prep minutes + this many minutes per km of straight-line distance to the user location.
export const MINUTES_PER_KM = 3;

// A6: lowest match confidence that is shown.
export const MIN_MATCH_CONFIDENCE = 0.5;

// A7: most recommended restaurants shown.
export const MAX_RECOMMENDED_RESTAURANTS = 5;

// A8: Jev model version, pinned so results don't change when TypeSafe releases a new model.
export const JEV_MODEL = 'jev-1.13.0';

// A11: the gate. After the Jev parser, the lowest match confidence a menu item needs before the relatedness question
// is asked about it; below it the menu item is hidden.
export const RELATEDNESS_GATE = 0.8;

// A12: the relatedness question about state = { query }, one per unique menu item name. The name only: no food types,
// restaurant, price or delivery time. The wording measured during design.
export const relatednessQuestion = (name) => ({
  type: 'noul',
  instructions: `เมนู "${name}" กับคำค้นหาเกี่ยวข้องกันไหม`,
  criteria: { true: 'เกี่ยวข้องกันมากที่สุด', false: 'ไม่เกี่ยวข้องกันเลย' },
});

// A2: the two Jev questions about state = { query }, in Thai. Choice keys stay English (TYPE_OPTIONS / UNWANTED_OPTIONS keys).
export const JEV_QUESTIONS = {
  type: {
    type: 'choice',
    instructions: 'ผู้ค้นหาอยากกินอาหารประเภทใด?',
    criteria: { ...FOOD_TYPES, unspecified: 'ไม่ระบุ: ไม่ได้บอกว่าอยากกินประเภทใด กินอะไรก็ได้ หรือบอกแค่สิ่งที่ไม่ต้องการ' },
  },
  unwanted: {
    type: 'choice',
    // Tuned from the prototype wording. Without the ไม่รีบ example Jev read "ไก่ทอดไม่รีบ" as unwanted ไก่ทอด (.79).
    // The no-spaces sentence gave the most to the last of several food type names written together, of 18 wordings tried.
    // Then 13 more for the A11 gate: "ผู้ค้นหาบอกว่าไม่ต้องการ…" put unwanted ไก่ทอด .27 on "ไก่ทอด" and unwanted
    // เครื่องดื่ม .81 on "เครื่องดื่มที่ไม่ซ่า", under the gate. Asking which food type the query rejects with a negation
    // word before its name, and saying a wanted food's name does not count, cut "ไก่ทอด" to .06 to .08. Only the
    // ไม่ซ่า example fixed "เครื่องดื่มที่ไม่ซ่า" (.07 to .09): ไม่เผ็ด or "ต้มยำที่ไม่เผ็ด" alone left it at .25.
    instructions:
      'ผู้ค้นหาปฏิเสธอาหารประเภทใด ด้วยคำอย่าง ไม่ใช่ ไม่เอา หรือยกเว้น นำหน้าชื่ออาหาร? ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค',
    criteria: {
      ...FOOD_TYPES,
      none: 'ไม่มี: ไม่ได้ปฏิเสธอาหารประเภทใด ชื่ออาหารที่อยากกิน และคำว่า ไม่ ที่ใช้กับเรื่องอื่น เช่น ไม่รีบ ไม่แพง ไม่เผ็ด หรือไม่ซ่า ไม่นับ',
    },
  },
};
