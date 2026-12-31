import type { Match, Result } from '@/lib/types';
import { formatTime } from '@/lib/dates';
import type { Pick } from '@/lib/picks';
import { Icon } from './icons';

export function Logo({ src, className = 'size-6' }: { src: string | null; className?: string }) {
  if (!src) return <span className={`shrink-0 rounded-full bg-raised ${className}`} />;
  // Logos come from the football API's own image server.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" className={`shrink-0 object-contain ${className}`} />;
}

export function LiveBadge({ match }: { match: Match }) {
  const clock = match.status === 'HT' ? 'HT' : `${match.minute ?? 0}′`;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-live px-2 py-0.5 text-xs font-bold text-white">
      LIVE <span className="font-semibold">{clock}</span>
    </span>
  );
}

export function MatchClock({ match }: { match: Match }) {
  if (match.phase === 'live') return <LiveBadge match={match} />;
  if (match.phase === 'finished') return <span className="text-xs font-semibold text-muted">FT</span>;
  if (match.phase === 'called_off') return <span className="text-xs text-amber-400">Called off</span>;
  return <span className="text-sm text-slate-200">{formatTime(match.kickoff)}</span>;
}

const pickTones: Record<Result, string> = {
  pending: 'border-blue-500/70 bg-blue-950 text-blue-100',
  correct: 'border-green-700 bg-green-900/70 text-green-300',
  wrong: 'border-red-800 bg-red-950 text-red-300',
  void: 'border-line bg-raised text-muted',
};
const resultNames: Record<Result, string> = { pending: '', correct: 'Correct', wrong: 'Wrong', void: 'Called off' };

/** One prediction, coloured by its own result. */
export function PickBadge({ pick, hidden }: { pick: Pick; hidden?: boolean }) {
  const title = [pick.title, resultNames[pick.result], hidden && 'Hidden from the app'].filter(Boolean).join(' · ');
  return (
    <span
      title={title}
      className={`relative inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${hidden ? 'border-dashed border-amber-600 text-amber-300' : pickTones[pick.result]}`}
    >
      {pick.result === 'correct' && <Icon name="check" className="size-3.5" />}
      {pick.result === 'wrong' && <Icon name="cross" className="size-3.5" />}
      {pick.text}
      {resultNames[pick.result] && <span className="sr-only">{resultNames[pick.result]}</span>}
    </span>
  );
}

export function StatusBadge({ match }: { match: Match }) {
  if (match.phase === 'live') return <LiveBadge match={match} />;
  const label = { upcoming: 'Upcoming', finished: 'Finished', called_off: 'Called off' }[match.phase];
  return <span className="text-sm text-muted">{label}</span>;
}
