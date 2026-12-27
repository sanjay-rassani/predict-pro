export const LIVE = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT', 'SUSP'];
// Played to a result, so a prediction can be judged.
export const FINISHED = ['FT', 'AET', 'PEN'];
// Will never produce a result on this date.
export const CALLED_OFF = ['PST', 'CANC', 'ABD', 'AWD', 'WO'];

export function phaseOf(status) {
  if (LIVE.includes(status)) return 'live';
  if (FINISHED.includes(status)) return 'finished';
  if (CALLED_OFF.includes(status)) return 'called_off';
  return 'upcoming';
}
