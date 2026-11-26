// The Jev parser: one TypeSafe system-one call per query, mapped into the answers shape the Regex parser returns.
// Server only: it needs the API key.
import { BUDGET_LEVELS, JEV_MODEL, JEV_QUESTIONS, TYPE_OPTIONS, URGENCY_LEVELS } from './constants.js';

const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
const TIMEOUT_MS = 10_000;

// Returns { answers, raw: { request, response } }, raw being the exact JSON sent and received.
// Throws an Error the page can show on no key, network error, timeout, a non-2xx status or a malformed answer.
export async function parseJev(query, apiKey) {
  const key = apiKey?.trim();
  if (!key) throw new Error('The Jev parser needs an API key: set TYPESAFE_API_KEY in intent-search/.env');
  const request = { state: { query }, model: JEV_MODEL, questions: JEV_QUESTIONS };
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
  return { answers: toAnswers(response), raw: { request, response } };
}

function toAnswers(response) {
  const answer = (q) => {
    const a = response?.answers?.[q];
    if (!a?.probabilities) throw new Error(`Jev's response has no answer for "${q}"`);
    return a;
  };
  const type = answer('type');
  return {
    type: {
      chosen: [type.choice],
      confidence: type.confidence,
      probabilities: Object.fromEntries(Object.keys(TYPE_OPTIONS).map((k) => [k, type.probabilities[k] ?? 0])),
    },
    budget: fromScore(answer('budget'), BUDGET_LEVELS),
    urgency: fromScore(answer('urgency'), URGENCY_LEVELS),
  };
}

// A score answer keys its probabilities by level index ("0", "1", ...), in the order of the criteria sent.
function fromScore({ confidence, probabilities }, levels) {
  const keys = Object.keys(levels);
  const p = Object.fromEntries(keys.map((k, i) => [k, probabilities[i] ?? 0]));
  return { chosen: [keys.reduce((best, k) => (p[k] > p[best] ? k : best))], confidence, probabilities: p };
}

// The TypeSafe SDK's order for finding a message in an error body; the raw body (cut to 200 chars) otherwise.
function errorMessage(body) {
  const d = body?.detail;
  const list = Array.isArray(d) && d.map((e) => `${(e.loc ?? []).filter((l) => l !== 'body').join('.')}: ${e.msg}`).join('; ');
  const found = [body?.error, body?.error?.message, body?.message, d, d?.message, list].find((m) => typeof m === 'string' && m);
  return found ?? (body == null ? 'no body' : (typeof body === 'string' ? body : JSON.stringify(body)).slice(0, 200));
}
