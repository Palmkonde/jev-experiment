// Where a labeller's answers differ from the answer key: by field and by the key's case type.
import { ASPECTS, NOT_MENTIONED } from '../lib/constants.ts';
import type { Field } from '../lib/types.ts';
import type { Labels } from './scoring.ts';

export type Cells = { cells: number; wrong: number };

// A cell is one field of one review. Overall always is one. An aspect is one unless the key and the labeller both say it is not mentioned
// (the rule of the planted-case table); a labeller that gives no aspects has none.
export function failures(key: Labels[], labels: Labels[]) {
  const byId = new Map(labels.map((r) => [r.review_id, r]));
  const empty = (): Cells => ({ cells: 0, wrong: 0 });
  const byField = Object.fromEntries((['overall', ...ASPECTS] as Field[]).map((f) => [f, empty()])) as Record<Field, Cells>;
  const byCase: Record<string, Cells> = {};
  for (const row of key) {
    const answer = byId.get(row.review_id)!;
    const caseCells = (byCase[row.case_type ?? 'none'] ??= empty());
    for (const field of ['overall', ...ASPECTS] as Field[]) {
      if (field !== 'overall' && (answer[field] === undefined || (answer[field] === NOT_MENTIONED && row[field] === NOT_MENTIONED))) continue;
      const wrong = answer[field] === row[field] ? 0 : 1;
      for (const c of [byField[field], caseCells]) (c.cells++, (c.wrong += wrong));
    }
  }
  return { byField, byCase };
}
