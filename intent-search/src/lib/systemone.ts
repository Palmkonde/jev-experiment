// OpenThai-SystemOne through Ollama on this machine, for the offline test jobs only. It takes Jev's request format.
import { relatednessFrom } from './relatedness.ts';
import type { JevRequest, JevResponse } from './types.ts';

export const OLLAMA_URL = 'http://127.0.0.1:11434';
// The model that review-sentiment/systemone.Modelfile creates.
export const SYSTEMONE_MODEL = 'openthai-systemone:0.8b-q8_0';
// Ollama takes 64 questions at most. The 85 names go as 43 and 42, so that both halves have about as many neighbours. Fixed before any score was seen.
export const SYSTEMONE_NAMES_PER_REQUEST = 43;
const TIMEOUT_MS = 120_000;

async function askSystemOne(request: Omit<JevRequest, 'model'>): Promise<JevResponse> {
  const res = await fetch(`${OLLAMA_URL}/v1/systemone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: SYSTEMONE_MODEL, ...request }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Ollama error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const response = (await res.json()) as JevResponse;
  if (response.model !== SYSTEMONE_MODEL) throw new Error(`Asked ${SYSTEMONE_MODEL}, answered by ${response.model}`);
  return response;
}

export const askSystemOneRelatedness = (query: string, names: string[]) => relatednessFrom(askSystemOne, 'SystemOne', query, names, SYSTEMONE_NAMES_PER_REQUEST);
