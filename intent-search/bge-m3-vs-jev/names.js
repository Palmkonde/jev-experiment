// Writes names.json: every name the arms order, as the product's relatedness question names it (identical ones once).
// Also writes generated-names.json (not committed): the names of a larger menu, for latency and cost only. Its first
// n names are the menu of size n: the real names, then copies of them marked as further sets, as jev-check.js made them.
// Run: node bge-m3-vs-jev/names.js (from intent-search).
import { writeFileSync } from 'node:fs';
import { nameWithTags } from '../src/lib/constants.ts';
import { rebuildDb } from '../src/server/db.ts';
import { readMenuItems } from '../src/lib/search.ts';

const names = [...new Set(readMenuItems(rebuildDb(':memory:')).map(nameWithTags))];
writeFileSync(new URL('names.json', import.meta.url), JSON.stringify(names, null, 1) + '\n');
console.log(`${names.length} names`);

const generated = Array.from({ length: 10_000 }, (_, i) => (i < names.length ? names[i] : `${names[i % names.length]} ชุดที่ ${Math.floor(i / names.length) + 1}`));
if (new Set(generated).size !== generated.length) throw new Error('Generated names repeat');
writeFileSync(new URL('generated-names.json', import.meta.url), JSON.stringify(generated) + '\n');
