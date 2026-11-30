// Shared by server code and the browser, so no Node imports here.
// Keys are English; values are the Thai labels the page shows.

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

// A14: a negation word starts a negation scope.
export const NEGATION_WORDS = ['ไม่เอา', 'ไม่ใช่', 'ไม่อยากกิน', 'ไม่กิน', 'ยกเว้น'];

// A15: a scope-ending word ends a negation scope. Matched as a whole word only: ของ starts with ขอ.
export const SCOPE_ENDING_WORDS = ['เอา', 'อยาก', 'ขอ', 'แต่'];

// The tokenizer server: its default port (TOKENIZER_PORT overrides it) and its address on this machine.
export const TOKENIZER_PORT = 8765;
export const tokenizerAddress = (port) => `http://127.0.0.1:${port}`;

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

// A13: the Jev parser chooses a food type, wanted or unwanted, when its noul probability is strictly greater than this.
export const MIN_NOUL_PROBABILITY = 0.5;

// A2: the wanted question for one food type, named by its Thai label. Same pattern as the unwanted one below, without its
// whole-name sentence: "ข้าวไก่ทอด" has to fit both ข้าวมันไก่ and ไก่ทอด.
const wantedNoul = (label) => ({
  type: 'noul',
  instructions: `ผู้ค้นหาบอกว่าอยากกินอาหารอย่างน้อยหนึ่งอย่างในประเภท "${label}" ใช่ไหม? ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค`,
  criteria: {
    true: `ข้อความค้นหาบอกชื่ออาหารอย่างใดอย่างหนึ่งใน ${label} ที่อยากกิน โดยไม่มีคำปฏิเสธนำหน้าชื่ออาหาร`,
    false: `ไม่ได้บอกว่าอยากกินอาหารใดใน ${label} ชื่ออาหารที่ตามหลังคำอย่าง ไม่ใช่ ไม่เอา ไม่อยากกิน หรือยกเว้น ไม่นับว่าอยากกิน การบอกว่ากินอะไรก็ได้ก็ไม่นับ ส่วนคำว่า ไม่ ที่ใช้กับเรื่องอื่น เช่น ไม่รีบ ไม่แพง ไม่เผ็ด หรือไม่ซ่า ไม่ใช่การปฏิเสธอาหาร`,
  },
});

// A2: the unwanted question for one food type, named by its Thai label: question keys are not sent to the model.
// From wording 2 of research/jev-multi-answer.md ("at least one food in the food type"), with the hints the
// earlier unwanted choice was tuned with. The whole-name sentence and the two examples stop unwanted ข้าวมันไก่
// leaking from the ไก่ in "ไม่เอาไก่ทอด": measured numbers in PIPELINE.md Known issues.
const unwantedNoul = (label) => ({
  type: 'noul',
  instructions: `ผู้ค้นหาบอกว่าไม่ต้องการอาหารอย่างน้อยหนึ่งอย่างในประเภท "${label}" ใช่ไหม? ชื่ออาหารในข้อความค้นหาอาจเขียนติดกันโดยไม่เว้นวรรค นับเฉพาะชื่ออาหารเต็มคำ ไม่นับอาหารอื่นที่แค่มีคำบางคำเหมือนกัน`,
  criteria: {
    true: `ข้อความค้นหาปฏิเสธอาหารอย่างใดอย่างหนึ่งใน ${label} ด้วยคำอย่าง ไม่ใช่ ไม่เอา ไม่อยากกิน หรือยกเว้น นำหน้าชื่ออาหาร`,
    false: `ไม่ได้บอกว่าไม่ต้องการอาหารใดใน ${label} ชื่ออาหารที่อยากกิน และคำว่า ไม่ ที่ใช้กับเรื่องอื่น เช่น ไม่รีบ ไม่แพง ไม่เผ็ด หรือไม่ซ่า ไม่นับ อาหารอื่นที่ชื่อคล้ายกันไม่นับ เช่น ไก่ทอดไม่ใช่ข้าวมันไก่ และข้าวผัดไม่ใช่ข้าวมันไก่`,
  },
});

// A2: the Jev parser's questions about state = { query }, in Thai: one wanted and one unwanted noul per food type,
// keyed type_<food type key> and unwanted_<food type key>.
const noulEntries = (prefix, noul) => Object.entries(FOOD_TYPES).map(([k, label]) => [`${prefix}_${k}`, noul(label)]);
export const JEV_QUESTIONS = Object.fromEntries([...noulEntries('type', wantedNoul), ...noulEntries('unwanted', unwantedNoul)]);
