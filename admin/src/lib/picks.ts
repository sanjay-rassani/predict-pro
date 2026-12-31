import type { Prediction, Result } from './types';

export type Pick = { kind: 'winner' | 'goals' | 'score'; title: string; text: string; result: Result };

/** The filled-in parts of a prediction, ready to show. */
export function picksOf(prediction: Prediction | null): Pick[] {
  if (!prediction) return [];
  const { winner, goals, score } = prediction;
  const picks: Pick[] = [];
  if (winner) picks.push({ kind: 'winner', title: 'Final result', text: winner.pick, result: winner.result });
  if (goals) {
    const text = goals.pick === 'over' ? 'Over' : 'Under';
    picks.push({ kind: 'goals', title: 'Goals', text, result: goals.result });
  }
  if (score) picks.push({ kind: 'score', title: 'Correct score', text: `${score.home} - ${score.away}`, result: score.result });
  return picks;
}
