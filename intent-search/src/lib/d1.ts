// LiquidAI/d1-2B on the company server, for the offline test jobs only. It takes Jev's request format.
// The address is private: no error or saved result may hold it, nor the reply's `routed_worker`.
import { relatednessQuestion } from './constants.ts';
import type { JevRequest, JevResponse } from './types.ts';

// The file name in the model path that the server reports: a 4-bit version.
export const D1_MODEL = 'd1-2B-Q4_K_M.gguf';
// The first 85-name request took 15.6 s.
const TIMEOUT_MS = 120_000;

export function d1Access() {
  const read = (name: string) => {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`d1-2B needs its address and key: set ${name} in intent-search/.env`);
    return value;
  };
  return { url: read('LOCAL_DECITION_API_URL'), key: read('LOCAL_DECITION_API_KEY') };
}

export async function askD1(request: Omit<JevRequest, 'model'>) {
  const { url, key } = d1Access();
  let status: number;
  let response: JevResponse;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = res.status;
    response = res.ok ? await res.json() : {};
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    // Not the message: it can name the server.
    throw new Error(`Could not reach d1-2B: ${err.cause?.code ?? err.name}`);
  }
  if (status !== 200) throw new Error(`d1-2B error ${status}`);
  const model = response?.model?.split('/').at(-1);
  if (model !== D1_MODEL) throw new Error(`Asked ${D1_MODEL}, answered by ${model}`);
  return { model, answers: response.answers, usage: response.usage };
}

// The product's relatedness question for each name, in one request, as Jev gets it.
export async function askD1Relatedness(query: string, names: string[]): Promise<Record<string, number>> {
  const { answers } = await askD1({ state: { query }, questions: Object.fromEntries(names.map((n, i) => [`m${i}`, relatednessQuestion(n)])) });
  return Object.fromEntries(
    names.map((name, i) => {
      const p = answers?.[`m${i}`]?.noul;
      if (typeof p !== 'number') throw new Error(`d1-2B's response has no relatedness for "${name}"`);
      return [name, p];
    }),
  );
}
