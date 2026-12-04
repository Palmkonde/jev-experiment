// The extra input tokens kept tags add to Jev's relatedness and unwanted questions (ticket 07).
// Asks both questions about all 85 seed names in one request, once with bare names and once with tags beside them,
// and compares the input tokens Jev reports. Run from intent-search/ with TYPESAFE_API_KEY set:
//   node ../docs/issues/menu-item-tags/assets/tag-token-cost.js
import { nameWithTags, relatednessQuestion, unwantedQuestion, JEV_MODEL } from '../../../../intent-search/src/constants.js';
import { rebuildDb } from '../../../../intent-search/src/db.js';
import { readMenuItems } from '../../../../intent-search/src/search.js';

const items = [...new Map(readMenuItems(rebuildDb(':memory:')).map((m) => [m.name, m])).values()];
const state = { query: 'อะไรก็ได้ที่ไม่ใช่ของทอด', unwanted: 'ของทอด' };

async function ask(label) {
  const questions = Object.fromEntries(items.flatMap((m, i) => [[`m${i}`, relatednessQuestion(label(m))], [`u${i}`, unwantedQuestion(label(m))]]));
  const t0 = performance.now();
  const res = await fetch('https://api.typesafe.ai/v1/systemone', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.TYPESAFE_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, model: JEV_MODEL, questions }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(body));
  const { answers, ...meta } = body;
  return { ms: Math.round(performance.now() - t0), questions: Object.keys(questions).length, meta };
}

const bare = await ask((m) => m.name);
const tagged = await ask(nameWithTags);
console.log(JSON.stringify({ names: items.length, keptTags: items.reduce((n, m) => n + m.tags.length, 0), bare, tagged }, null, 1));
