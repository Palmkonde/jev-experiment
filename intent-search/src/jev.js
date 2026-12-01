import {
  FOOD_TYPES,
  goesWithQuestion,
  JEV_MODEL,
  JEV_QUESTIONS,
  MIN_NOUL_PROBABILITY,
  relatednessQuestion,
  TYPE_OPTIONS,
  UNWANTED_OPTIONS,
} from './constants.js';

const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
const TIMEOUT_MS = 10_000;
const relatednessKey = (i) => `m${i}`;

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

async function askPart(text, questions, apiKey) {
  if (!text) return null;
  const request = { state: { query: text }, model: JEV_MODEL, questions };
  return { request, response: await askJev(request, apiKey) };
}

export async function askRelatedness(query, names, apiKey) {
  const asked = names.map((name, i) => [relatednessKey(i), name]);
  const { nouls, raw } = await askNouls({ state: { query }, model: JEV_MODEL }, asked, relatednessQuestion, 'relatedness', apiKey);
  return { relatedness: Object.fromEntries(names.map((name, i) => [name, nouls[i]])), raw };
}

export async function askGoesWith(basketNames, candidates, apiKey) {
  const request = { model: JEV_MODEL, state: { basket: basketNames } };
  const asked = candidates.map((m) => [m.id, m.name]);
  const { nouls, raw } = await askNouls(request, asked, goesWithQuestion, 'goes-with probability', apiKey);
  return { probabilities: Object.fromEntries(candidates.map((m, i) => [m.id, nouls[i]])), raw };
}

async function askNouls(requestWithoutQuestions, asked, question, what, apiKey) {
  const questions = Object.fromEntries(asked.map(([key, name]) => [key, question(name)]));
  const request = { ...requestWithoutQuestions, questions };
  const response = await askJev(request, apiKey);
  const nouls = asked.map(([key, name]) => {
    const p = response?.answers?.[key]?.noul;
    if (typeof p !== 'number') throw new Error(`Jev's response has no ${what} for "${name}"`);
    return p;
  });
  return { nouls, raw: { request, response } };
}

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

export function makeAnswer(options, probabilityOf, chosen) {
  return { chosen, probabilities: Object.fromEntries(Object.keys(options).map((k) => [k, probabilityOf(k)])) };
}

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
