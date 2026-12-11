import {
  FOOD_TYPES,
  goesWithQuestion,
  JEV_MODEL,
  JEV_QUESTIONS,
  MIN_NOUL_PROBABILITY,
  nameWithTags,
  relatednessQuestion,
  TYPE_OPTIONS,
  unwantedQuestion,
} from './constants.ts';
import type { Answer, JevCall, JevRequest, JevResponse, Question, Split } from './types.ts';

// A kind of noul asked once per name.
type Kind = { key: (i: number) => string; question: (name: string, i: number) => Question; what: string };

const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
const TIMEOUT_MS = 10_000;

export async function parseJev({ outside }: Split, apiKey: string | undefined) {
  const wanted = await askPart(outside, JEV_QUESTIONS.type, apiKey);
  return { answers: { type: noulAnswer(wanted, 'type', TYPE_OPTIONS, 'unspecified') }, raw: { wanted } };
}

async function askPart(text: string, questions: Record<string, Question>, apiKey: string | undefined): Promise<JevCall | null> {
  if (!text) return null;
  const request = { state: { query: text }, model: JEV_MODEL, questions };
  return { request, response: await askJev(request, apiKey) };
}

// Asks relatedness, and the unwanted question when the text inside negation is not empty, in one request.
// names are menu item names with their tags beside them (nameWithTags); both questions ask about them as given.
export async function askRelatednessAndUnwanted(query: string, inside: string, names: string[], apiKey: string | undefined) {
  const relatedness: Kind = { key: (i) => `m${i}`, question: relatednessQuestion, what: 'relatedness' };
  const { state, kinds } = withUnwanted({ query }, relatedness, inside, (i) => `u${i}`, (i) => names[i]!);
  const { nouls, raw } = await askNouls({ state, model: JEV_MODEL }, names, kinds, apiKey);
  const byName = (list: number[]) => Object.fromEntries(names.map((name, i) => [name, list[i]!]));
  return { relatedness: byName(nouls[0]!), unwanted: nouls[1] && byName(nouls[1]), raw };
}

// Asks goes-with, and the unwanted question when the text inside negation is not empty, in one request.
// candidates: [{ id, name, tags }]. The goes-with question names a candidate by name only, the unwanted question with its tags.
export async function askGoesWith(basketNames: string[], candidates: { id: string; name: string; tags: string[] }[], inside: string, apiKey: string | undefined) {
  const goesWith: Kind = { key: (i) => candidates[i]!.id, question: goesWithQuestion, what: 'goes-with probability' };
  const { state, kinds } = withUnwanted({ basket: basketNames }, goesWith, inside, (i) => `unwanted-${candidates[i]!.id}`, (i) =>
    nameWithTags(candidates[i]!),
  );
  const { nouls, raw } = await askNouls({ model: JEV_MODEL, state }, candidates.map((m) => m.name), kinds, apiKey);
  const byId = (list: number[] | undefined) => (list ? Object.fromEntries(candidates.map((m, i) => [m.id, list[i]!])) : null);
  return { probabilities: byId(nouls[0]), unwantedProbabilities: byId(nouls[1]), raw };
}

// The state and kinds of a call asking kind, plus the unwanted question (keys from unwantedKey, about the menu item
// unwantedName(i) gives) and the text inside negation in the state when that text is not empty.
function withUnwanted(state: JevRequest['state'], kind: Kind, inside: string, unwantedKey: Kind['key'], unwantedName: (i: number) => string) {
  if (!inside) return { state, kinds: [kind] };
  const unwanted: Kind = { key: unwantedKey, question: (_, i) => unwantedQuestion(unwantedName(i)), what: 'unwanted probability' };
  return { state: { ...state, unwanted: inside }, kinds: [kind, unwanted] };
}

// One request with a noul per name for each kind ({ key: (i) => question key, question: (name, i) => noul, what }),
// a name's nouls side by side. Returns one list of probabilities per kind, in names' order.
async function askNouls(requestWithoutQuestions: Omit<JevRequest, 'questions'>, names: string[], kinds: Kind[], apiKey: string | undefined) {
  const questions = Object.fromEntries(names.flatMap((name, i) => kinds.map(({ key, question }) => [key(i), question(name, i)])));
  const request = { ...requestWithoutQuestions, questions };
  const response = await askJev(request, apiKey);
  const nouls = kinds.map(({ key, what }) =>
    names.map((name, i) => {
      const p = response?.answers?.[key(i)]?.noul;
      if (typeof p !== 'number') throw new Error(`Jev's response has no ${what} for "${name}"`);
      return p;
    }),
  );
  return { nouls, raw: { request, response } };
}

export async function askJev(request: JevRequest, apiKey: string | undefined): Promise<JevResponse> {
  const key = apiKey?.trim();
  if (!key) throw new Error('The Jev parser needs an API key: set TYPESAFE_API_KEY in intent-search/.env');
  let res: Response;
  let text: string;
  try {
    res = await fetch(JEV_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await res.text();
  } catch (e) {
    const err = e as Error & { cause?: Error };
    if (err.name === 'TimeoutError') throw new Error(`Jev did not answer within ${TIMEOUT_MS / 1000} s`);
    throw new Error(`Could not reach Jev: ${err.cause?.message ?? err.message}`);
  }
  // An answer that is not JSON stays text: errorMessage shows it, and a reader of answers finds none.
  let response: any = null;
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

export function makeAnswer(options: Record<string, string>, probabilityOf: (key: string) => number, chosen: string[]): Answer {
  return { chosen, probabilities: Object.fromEntries(Object.keys(options).map((k) => [k, probabilityOf(k)])) };
}

function noulAnswer(part: JevCall | null, prefix: string, options: Record<string, string>, noFoodTypeKey: string) {
  const probabilityByType = Object.fromEntries(
    Object.keys(FOOD_TYPES).map((t) => {
      const p = part ? part.response?.answers?.[`${prefix}_${t}`]?.noul : 0;
      if (typeof p !== 'number') throw new Error(`Jev's response has no answer for "${prefix}_${t}"`);
      return [t, p];
    }),
  );
  const chosen = Object.keys(FOOD_TYPES).filter((t) => probabilityByType[t]! > MIN_NOUL_PROBABILITY);
  const noFoodTypeP = Number(!chosen.length);
  const probabilityOf = (k: string) => (k === noFoodTypeKey ? noFoodTypeP : probabilityByType[k]!);
  return makeAnswer(options, probabilityOf, noFoodTypeP ? [noFoodTypeKey] : chosen);
}

// The TypeSafe SDK's order for finding a message in an error body; the raw body (cut to 200 chars) otherwise.
// `body` is whatever came back: every field of it may be anything.
function errorMessage(body: any): string {
  const d = body?.detail;
  const list = Array.isArray(d) && d.map((e: { loc?: string[]; msg?: string }) => `${(e.loc ?? []).filter((l) => l !== 'body').join('.')}: ${e.msg}`).join('; ');
  const found = [body?.error, body?.error?.message, body?.message, d, d?.message, list].find((m) => typeof m === 'string' && m);
  return found ?? (body == null ? 'no body' : (typeof body === 'string' ? body : JSON.stringify(body)).slice(0, 200));
}
