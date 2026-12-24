import { afterEach, expect, it, vi } from 'vitest';
import { askSystemOneRelatedness } from './systemone.ts';

afterEach(() => void vi.unstubAllGlobals());

it('splits 85 names into requests of 43 and 42, and gives each name the answer to its own question', async () => {
  const names = Array.from({ length: 85 }, (_, i) => `เมนู ${i}.`);
  const sizes: number[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: any) => {
    const { model, questions } = JSON.parse(init.body);
    sizes.push(Object.keys(questions).length);
    // Answers with the number in the name that the question holds.
    const answers = Object.fromEntries(Object.entries(questions).map(([k, q]: any) => [k, { noul: Number(q.instructions.match(/เมนู (\d+)\./)[1]) / 100 }]));
    return new Response(JSON.stringify({ model, answers }));
  });
  const relatedness = await askSystemOneRelatedness('ข้าว', names);
  expect(sizes).toEqual([43, 42]);
  expect(Object.keys(relatedness)).toEqual(names);
  expect([relatedness['เมนู 0.'], relatedness['เมนู 43.'], relatedness['เมนู 84.']]).toEqual([0, 0.43, 0.84]);
});

it('stops when another model answers', async () => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ model: 'other', answers: {} })));
  await expect(askSystemOneRelatedness('ข้าว', ['ก'])).rejects.toThrow('answered by other');
});
