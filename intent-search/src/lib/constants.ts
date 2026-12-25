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

// What a review is labelled with. FIELDS: the overall polarity, then each aspect, which can also be not mentioned.
export const POLARITIES = ['positive', 'neutral', 'negative', 'mixed'] as const;
export const ASPECTS = ['taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy'] as const;
export const NOT_MENTIONED = 'not_mentioned';
export const FIELDS = ['overall', ...ASPECTS] as const;

// The labeller's Jev version, pinned so the report can name what it scored. Search stays on JEV_MODEL.
export const LABEL_MODEL = 'jev-1.14.0';

// Adjust point A21: a field whose top label is under this probability is for a person to label by hand.
export const LABEL_CUT = 0.6;

// The labeller's wording, from review-sentiment/labelling-guide.md. Frozen before the first scored run: never tune it against the answer key.
const LABEL_RULES = `Rules:
1. The text decides. Judge from what the review says, even where a star rating would disagree with it.
2. Label sarcasm by what it means. "Great, only two hours late" is negative.
3. "mixed" needs one clearly positive and one clearly negative point. A weak aside does not count: "Delicious, could be a tiny bit hotter, will order again" is positive. "Delicious, but the box leaked everywhere" is mixed.
4. A plain "okay" is neutral. So is a review that gives only facts or a question, with no opinion.`;

const polarityCriteria = {
  positive: 'Positive: it is clearly good, and no clearly negative point counts against it.',
  neutral: 'Neutral: a plain "okay", or only facts or a question, with no opinion.',
  negative: 'Negative: it is clearly bad, and no clearly positive point counts for it.',
  mixed: 'Mixed: one clearly positive point and one clearly negative point.',
};

// What an aspect's question covers, by the aspect's name in the question.
const ASPECT_COVERS = {
  taste: 'It covers flavour, texture, freshness, and food arriving hot or cold. It does not cover how much food came.',
  delivery_speed: 'It covers how fast the order really came. It does not cover wrong or missing items.',
  packaging: 'It covers the box, the bag, sealing and spills.',
  price: 'It covers money: cost and value for money. It does not cover how much food came, with no word about money.',
  portion: 'It covers how much food came: amount, size of pieces, whether it is filling enough. It does not cover price with no word about the amount.',
  order_accuracy:
    'It covers whether what came matches the order: wrong, missing or complete items, and requests such as "less spicy" followed or ignored. It does not cover spills and damage (that is packaging), or a wrong address.',
};
const REVIEW_IS = '`review` is a Thai review of a food delivery order.';
const ASPECT_RULE = `Pick a polarity only when the text says something about this aspect. Do not guess from the overall feeling: "Loved it!" says nothing about any aspect. A fact with no opinion ("it cost 60 baht") is neutral. "Too little for this price" is about both portion and price.`;
const OVERALL_QUESTION = "What is its overall polarity? Everything it says counts, including things such as the shop's service.";

const aspectQuestion = (field: keyof typeof ASPECT_COVERS): Question => {
  const aspect = field.replace('_', ' ');
  return {
    type: 'choice',
    instructions: `${REVIEW_IS} What is its polarity about one aspect, ${aspect}? ${ASPECT_COVERS[field]}
${ASPECT_RULE}
${LABEL_RULES}`,
    criteria: { ...polarityCriteria, not_mentioned: `Not mentioned: the text says nothing about ${aspect}.` },
  };
};

export const LABEL_QUESTIONS: Record<string, Question> = {
  overall: { type: 'choice', instructions: `${REVIEW_IS} ${OVERALL_QUESTION}\n${LABEL_RULES}`, criteria: polarityCriteria },
  ...Object.fromEntries(ASPECTS.map((aspect) => [aspect, aspectQuestion(aspect)])),
};

// The order of the keys in the combined prompt's reply.
export const COMBINED_FIELDS = [...ASPECTS, 'overall'] as const;

// The same questions as one prompt for a model that writes text (#56): the shared parts once, the six aspects first and overall last.
// Frozen before its first scored run too: never tune it against the answer key.
export const COMBINED_PROMPT = `\`review\`:
{review}

${REVIEW_IS} Give it 7 labels: its polarity about each of six aspects, then its overall polarity.

What is its polarity about each aspect?
${ASPECTS.map((aspect) => `${aspect}: ${ASPECT_COVERS[aspect]}`).join('\n')}
${ASPECT_RULE}

overall: ${OVERALL_QUESTION}

${LABEL_RULES}

Use one of these words only for each label:
${Object.entries(polarityCriteria).map(([answer, meaning]) => `${answer}: ${meaning}`).join('\n')}
not_mentioned: Not mentioned: the text says nothing about this aspect. For the six aspects only, never for overall.

Reply with one JSON object only, with no other text and no code fence. Its keys are, in this order: ${COMBINED_FIELDS.join(', ')}. Each value is one of the words above.`;
