// The split: the text outside every negation scope and the text inside them, from the tokenizer server's words.
// A negation scope runs from a negation word (A14) to the next scope-ending word (A15) or the end of the query.
import { NEGATION_WORDS, SCOPE_ENDING_WORDS } from './constants.js';

const TIMEOUT_MS = 10_000;

// Returns { outside, inside }. Throws an Error the page can show, naming the tokenizer server's address, on a network
// error, timeout, non-2xx status or malformed body. There is no fallback: a search never reads a query unsplit.
export async function splitQuery(query, tokenizerUrl) {
  return splitWords(await tokenize(query, tokenizerUrl));
}

async function tokenize(text, url) {
  const fail = (why) => new Error(`The word tokenizer at ${url} ${why}`);
  let res, body;
  try {
    res = await fetch(`${url}/tokenize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await res.text();
  } catch (err) {
    if (err.name === 'TimeoutError') throw fail(`did not answer within ${TIMEOUT_MS / 1000} s`);
    throw fail(`could not be reached: ${err.cause?.message ?? err.message}`);
  }
  if (!res.ok) throw fail(`answered with error ${res.status}`);
  let words;
  try {
    words = JSON.parse(body)?.words;
  } catch {
    // Not JSON: words stays undefined.
  }
  if (!Array.isArray(words) || !words.every((w) => typeof w === 'string')) throw fail('sent a malformed answer');
  return words;
}

// How many words from words[i] join to exactly a negation word, or 0: tokenizers cut ไม่ใช่ differently.
function negationWordAt(words, i) {
  let joined = '';
  for (let j = i; j < words.length; j++) {
    joined += words[j];
    if (NEGATION_WORDS.includes(joined)) return j - i + 1;
    if (!NEGATION_WORDS.some((w) => w.startsWith(joined))) break;
  }
  return 0;
}

// Each side is a list of unbroken stretches of the query, joined with a space.
function splitWords(words) {
  const stretches = { outside: [''], inside: [''] };
  let side = 'outside';
  for (let i = 0; i < words.length; ) {
    const n = negationWordAt(words, i);
    if (n) {
      side = 'inside';
      stretches.inside.push('');
      i += n;
      continue;
    }
    if (side === 'inside' && SCOPE_ENDING_WORDS.includes(words[i])) {
      side = 'outside';
      stretches.outside.push('');
    }
    stretches[side][stretches[side].length - 1] += words[i];
    i++;
  }
  const join = (list) => list.map((s) => s.trim()).filter(Boolean).join(' ');
  return { outside: join(stretches.outside), inside: join(stretches.inside) };
}
