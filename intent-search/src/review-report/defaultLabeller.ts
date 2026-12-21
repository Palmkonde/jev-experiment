// The pick rule for the Default labeller (#40). It knows no scoring: give it each labeller's verdict and numbers.

export type Candidate = { name: string; qualifies: boolean; macroF1: number; medianMs?: number; costPerReview?: number };

// A labeller qualifies when it is clearly above the strongest simple method (the caller decides in which tables).
// The leader is the qualifier with the highest macro-F1. Every qualifier with no clear difference from the leader is a close call,
// and the close calls are settled by cost, then by time per review. A number that was not measured comes last.
export function pickDefault(candidates: Candidate[], noClearDifference: Set<string>) {
  const qualified = candidates.filter((c) => c.qualifies).sort((a, b) => b.macroF1 - a.macroF1);
  const leader = qualified[0];
  if (!leader) return { name: null, reason: 'No labeller is clearly above the strongest simple method, so none qualifies.' };
  const close = qualified.filter((c) => c === leader || noClearDifference.has(c.name));
  const last = (v?: number) => v ?? Infinity;
  const [pick] = [...close].sort((a, b) => last(a.costPerReview) - last(b.costPerReview) || last(a.medianMs) - last(b.medianMs));
  const reason =
    close.length === 1
      ? `${pick!.name} is clearly above the strongest simple method and has the highest macro-F1 of those that are.`
      : `${close.map((c) => c.name).join(', ')} are clearly above the strongest simple method, with no clear difference from ${leader.name}, the highest macro-F1. Cost, then time per review, settles it for ${pick!.name}.`;
  return { name: pick!.name, reason };
}
