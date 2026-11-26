// Shared by server code and the browser, so no Node imports here.
// Keys are English (Jev choice keys must be); values are the Thai labels the page shows.

export const USER_LOCATION = { label: 'BTS อารีย์ (จำลอง)', lat: 13.7797, lng: 100.5447 };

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
