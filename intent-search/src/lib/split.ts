import { NEGATION_WORDS, SCOPE_ENDING_WORDS, TAGS } from './constants.ts';
import type { Split } from './types.ts';

const TIMEOUT_MS = 10_000;

export async function splitQuery(query: string, tokenizerUrl: string): Promise<Split> {
  return splitWords(await tokenize(query, tokenizerUrl));
}

export async function tokenize(text: string, url: string): Promise<string[]> {
  const fail = (why: string) => new Error(`The word tokenizer at ${url} ${why}`);
  let res: Response;
  let body: string;
  try {
    res = await fetch(`${url}/tokenize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await res.text();
  } catch (e) {
    const err = e as Error & { cause?: Error };
    if (err.name === 'TimeoutError') throw fail(`did not answer within ${TIMEOUT_MS / 1000} s`);
    throw fail(`could not be reached: ${err.cause?.message ?? err.message}`);
  }
  if (!res.ok) throw fail(`answered with error ${res.status}`);
  let words: unknown;
  try {
    words = JSON.parse(body)?.words;
  } catch {}
  if (!Array.isArray(words) || !words.every((w: unknown) => typeof w === 'string')) throw fail('sent a malformed answer');
  return words;
}

// How many words from words[i] join to exactly a negation word, or 0: tokenizers cut ไม่ใช่ differently.
function negationWordAt(words: string[], i: number) {
  let joined = '';
  for (let j = i; j < words.length; j++) {
    joined += words[j];
    if (NEGATION_WORDS.includes(joined)) return j - i + 1;
    if (!NEGATION_WORDS.some((w) => w.startsWith(joined))) break;
  }
  return 0;
}

function splitWords(words: string[]): Split {
  const stretches = { outside: [''], inside: [''] };
  let side: keyof Split = 'outside';
  for (let i = 0; i < words.length; ) {
    const n = negationWordAt(words, i);
    if (n) {
      side = 'inside';
      stretches.inside.push('');
      i += n;
      continue;
    }
    // ไม่ directly before a tag is a negation scope of that one word (ADR 0004); the side it was on goes on after it.
    if (words[i] === 'ไม่' && TAGS.includes(words[i + 1])) {
      stretches.inside.push(words[i + 1], '');
      stretches[side].push('');
      i += 2;
      continue;
    }
    if (side === 'inside' && SCOPE_ENDING_WORDS.includes(words[i])) {
      side = 'outside';
      stretches.outside.push('');
    }
    stretches[side][stretches[side].length - 1] += words[i];
    i++;
  }
  const join = (list: string[]) => list.map((s) => s.trim()).filter(Boolean).join(' ');
  return { outside: join(stretches.outside), inside: join(stretches.inside) };
}
