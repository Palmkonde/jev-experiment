import { relatednessQuestion } from './constants.ts';
import type { JevRequest, JevResponse } from './types.ts';

// The product's relatedness question for each name, to a typed-decision model under test, as Jev gets it: all in one request,
// or one request after another when the model takes only so many names at once.
export async function relatednessFrom(
  ask: (request: Omit<JevRequest, 'model'>) => Promise<Pick<JevResponse, 'answers'>>,
  who: string,
  query: string,
  names: string[],
  namesPerRequest = names.length,
): Promise<Record<string, number>> {
  const relatedness: Record<string, number> = {};
  for (let from = 0; from < names.length; from += namesPerRequest) {
    const asked = names.slice(from, from + namesPerRequest);
    const { answers } = await ask({ state: { query }, questions: Object.fromEntries(asked.map((n, i) => [`m${i}`, relatednessQuestion(n)])) });
    for (const [i, name] of asked.entries()) {
      const p = answers?.[`m${i}`]?.noul;
      if (typeof p !== 'number') throw new Error(`${who}'s response has no relatedness for "${name}"`);
      relatedness[name] = p;
    }
  }
  return relatedness;
}
