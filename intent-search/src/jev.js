// The Jev module: the TypeSafe system-one calls. Server only: they need the API key.
// The Jev parser: one call per part of the split, mapped into the answers shape the Regex parser returns.
// The relatedness call: after the Jev parser, one call with a relatedness question per menu item name.
import {
  FOOD_TYPES,
  JEV_MODEL,
  JEV_QUESTIONS,
  MIN_NOUL_PROBABILITY,
  relatednessQuestion,
  TYPE_OPTIONS,
  UNWANTED_OPTIONS,
} from './constants.js';

const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
const TIMEOUT_MS = 10_000;

// The wanted questions are asked about the text outside negation and the unwanted ones about the text inside, as two
// calls in parallel; an empty part is not sent.
// Returns { answers, raw: { wanted, unwanted } }, each { request, response } (the exact JSON sent and received) or null.
// Throws an Error the page can show on no key, network error, timeout, a non-2xx status or a malformed answer.
export async function parseJev({ outside, inside }, apiKey) {
  const [wanted, unwanted] = await Promise.all([
    askPart(outside, JEV_QUESTIONS.type, apiKey),
    askPart(inside, JEV_QUESTIONS.unwanted, apiKey),
  ]);
  const answers = {
    type: noulAnswer(wanted, 'type', TYPE_OPTIONS, 'unspecified'),
    unwanted: noulAnswer(unwanted, 'unwanted', UNWANTED_OPTIONS, 'none'),
  };
  return { answers, raw: { wanted, unwanted } };
}

// { request, response } for one part, or null for an empty one (split.js trims, so spaces alone are empty).
async function askPart(text, questions, apiKey) {
  if (!text) return null;
  const request = { state: { query: text }, model: JEV_MODEL, questions };
  return { request, response: await askJev(request, apiKey) };
}

// The relatedness call: one relatedness question per name, all in one call.
// Returns { relatedness: { name: P(yes) }, raw: { request, response } }. Throws like parseJev, and when a name has no answer.
export async function askRelatedness(query, names, apiKey) {
  // Short ASCII keys, mapped back to names by position: names never go into keys.
  const questions = Object.fromEntries(names.map((name, i) => [`m${i}`, relatednessQuestion(name)]));
  const request = { state: { query }, model: JEV_MODEL, questions };
  const response = await askJev(request, apiKey);
  const relatedness = Object.fromEntries(
    names.map((name, i) => {
      const p = response?.answers?.[`m${i}`]?.noul;
      if (typeof p !== 'number') throw new Error(`Jev's response has no relatedness for "${name}"`);
      return [name, p];
    }),
  );
  return { relatedness, raw: { request, response } };
}

// One POST to Jev with `request` as the body; returns the parsed response.
// A 2xx body that is not JSON comes back as its raw text (null when empty): the caller then throws on the missing answer.
// Throws an Error the page can show on no key, network error, timeout or a non-2xx status.
async function askJev(request, apiKey) {
  const key = apiKey?.trim();
  if (!key) throw new Error('The Jev parser needs an API key: set TYPESAFE_API_KEY in intent-search/.env');
  let res, text;
  try {
    res = await fetch(JEV_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await res.text();
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error(`Jev did not answer within ${TIMEOUT_MS / 1000} s`);
    throw new Error(`Could not reach Jev: ${err.cause?.message ?? err.message}`);
  }
  let response = null;
  try {
    response = text ? JSON.parse(text) : null;
  } catch {
    response = text;
  }
  if (!res.ok) {
    const hint = res.status === 401 ? ' Check TYPESAFE_API_KEY in intent-search/.env.' : '';
    const id = res.headers.get('x-typesafe-request-id');
    throw new Error(`Jev error ${res.status}: ${errorMessage(response)}.${hint}${id ? ` (request_id=${id})` : ''}`);
  }
  return response;
}

// One answer in the shape both parsers return (see search.js): the chosen option(s) and P for every key of `options`, in order.
export function makeAnswer(options, probabilityOf, chosen) {
  return { chosen, probabilities: Object.fromEntries(Object.keys(options).map((k) => [k, probabilityOf(k)])) };
}

// One question's answer from its nouls, keyed <prefix>_<food type key>. `noFoodTypeKey` (ไม่ระบุ or ไม่มี) is not asked
// of Jev: it is chosen, at P = 1, when no food type is. A part that was not sent (null) names no food: every P is 0.
function noulAnswer(part, prefix, options, noFoodTypeKey) {
  const probabilityByType = Object.fromEntries(
    Object.keys(FOOD_TYPES).map((t) => {
      const p = part ? part.response?.answers?.[`${prefix}_${t}`]?.noul : 0;
      if (typeof p !== 'number') throw new Error(`Jev's response has no answer for "${prefix}_${t}"`);
      return [t, p];
    }),
  );
  const chosen = Object.keys(FOOD_TYPES).filter((t) => probabilityByType[t] > MIN_NOUL_PROBABILITY);
  const noFoodTypeP = Number(!chosen.length);
  const probabilityOf = (k) => (k === noFoodTypeKey ? noFoodTypeP : probabilityByType[k]);
  return makeAnswer(options, probabilityOf, noFoodTypeP ? [noFoodTypeKey] : chosen);
}

// The TypeSafe SDK's order for finding a message in an error body; the raw body (cut to 200 chars) otherwise.
function errorMessage(body) {
  const d = body?.detail;
  const list = Array.isArray(d) && d.map((e) => `${(e.loc ?? []).filter((l) => l !== 'body').join('.')}: ${e.msg}`).join('; ');
  const found = [body?.error, body?.error?.message, body?.message, d, d?.message, list].find((m) => typeof m === 'string' && m);
  return found ?? (body == null ? 'no body' : (typeof body === 'string' ? body : JSON.stringify(body)).slice(0, 200));
}
