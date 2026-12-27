import type { Match, Result } from '@/lib/types';
import { formatTime } from '@/lib/dates';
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

const results: Record<Exclude<Result, 'pending'>, { label: string; tone: string }> = {
  correct: { label: 'Correct', tone: 'bg-green-900/70 text-green-300 border-green-700' },
  wrong: { label: 'Wrong', tone: 'bg-red-950 text-red-300 border-red-800' },
  void: { label: 'Called off', tone: 'bg-raised text-muted border-line' },
};

export function StatusBadge({ match }: { match: Match }) {
  if (match.phase === 'live') return <LiveBadge match={match} />;
  const result = match.prediction?.result ?? 'pending';
  if (result === 'pending') return <span className="text-sm text-muted">Upcoming</span>;
  const { label, tone } = results[result];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${tone}`}>
      {result === 'correct' && <Icon name="check" className="size-3.5" />}
      {result === 'wrong' && <Icon name="cross" className="size-3.5" />}
      {label}
    </span>
  );
}
