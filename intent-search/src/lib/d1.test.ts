import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { relatednessQuestion } from './constants.ts';
import { askD1Relatedness } from './d1.ts';

let sent: any;
const canned = (answers: object) =>
  vi.stubGlobal('fetch', async (_url: string, init: any) => {
    sent = JSON.parse(init.body);
    return new Response(JSON.stringify({ model: '/models/d1-2B-Q4_K_M.gguf', answers }));
  });
beforeEach(() => {
  vi.stubEnv('LOCAL_DECITION_API_URL', 'https://server.test/ask');
  vi.stubEnv('LOCAL_DECITION_API_KEY', 'dummy');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('asks the relatedness question about every name in one request, and gives each name its probability', async () => {
  canned({ m0: { noul: 0.9 }, m1: { noul: 0 } });
  expect(await askD1Relatedness('ข้าว', ['ข้าวผัด', 'ชาไทย'])).toEqual({ ข้าวผัด: 0.9, ชาไทย: 0 });
  expect(sent).toEqual({ state: { query: 'ข้าว' }, questions: { m0: relatednessQuestion('ข้าวผัด'), m1: relatednessQuestion('ชาไทย') } });
});

it('throws when a name has no answer', async () => {
  canned({ m0: { noul: 0.9 } });
  await expect(askD1Relatedness('ข้าว', ['ข้าวผัด', 'ชาไทย'])).rejects.toThrow('no relatedness for "ชาไทย"');
});
