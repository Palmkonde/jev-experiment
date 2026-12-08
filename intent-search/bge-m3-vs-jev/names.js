// Writes names.json: every name the arms order, as the product's relatedness question names it (identical ones once).
// Run: node bge-m3-vs-jev/names.js (from intent-search).
import { writeFileSync } from 'node:fs';
import { nameWithTags } from '../src/constants.js';
import { rebuildDb } from '../src/db.js';
import { readMenuItems } from '../src/search.js';

const names = [...new Set(readMenuItems(rebuildDb(':memory:')).map(nameWithTags))];
writeFileSync(new URL('names.json', import.meta.url), JSON.stringify(names, null, 1) + '\n');
console.log(`${names.length} names`);
