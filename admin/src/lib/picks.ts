import type { Goals, Prediction, Result, Winner } from './types';

export type Pick = { kind: 'winner' | 'goals' | 'giant'; title: string; text: string; result: Result };

const pickText = (pick: Winner | Goals, line: number | null) =>
  line === null ? pick : `${pick === 'over' ? 'Over' : 'Under'} ${line}`;

/** The filled-in parts of a prediction, ready to show. */
export function picksOf(prediction: Prediction | null): Pick[] {
  if (!prediction) return [];
  const { winner, goals, giant } = prediction;
  const picks: Pick[] = [];
  if (winner) picks.push({ kind: 'winner', title: 'Final result', text: winner.pick, result: winner.result });
  if (goals) picks.push({ kind: 'goals', title: 'Over / Under', text: pickText(goals.pick, goals.line), result: goals.result });
  if (giant) {
    const odds = giant.odds === null ? '' : ` @ ${giant.odds.toFixed(2)}`;
    picks.push({ kind: 'giant', title: 'Giant Killing', text: pickText(giant.pick, giant.line) + odds, result: giant.result });
  }
  return picks;
}

/** Reads a typed number. Accepts a comma, as in "3,5". Returns null when it is not a number. */
export function readNumber(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}
