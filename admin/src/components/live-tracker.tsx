'use client';

import { useState } from 'react';
import type { Match, MatchEvent } from '@/lib/types';
import { useData } from '@/lib/use-data';
import { LiveBadge, Logo } from './match-bits';
import { fieldClass, Note, Panel, PanelTitle } from './ui';

function eventStyle(e: MatchEvent) {
  if (e.type === 'Goal') return e.detail === 'Missed Penalty' ? null : { mark: '⚽', label: 'Goal' };
  if (e.type === 'Card') return { mark: /red/i.test(e.detail) ? '🟥' : '🟨', label: e.detail };
  return null;
}

/** Timeline of goals and cards. The API plan has no ball position data. */
function Timeline({ match }: { match: Match }) {
  const events = (match.events ?? []).filter(eventStyle);
  const at = (minute: number) => `${Math.min((minute / 90) * 100, 100)}%`;
  return (
    <div className="px-5 pb-5">
      <div className="relative my-9 h-1.5 rounded-full bg-raised">
        <div className="h-full rounded-full bg-brand" style={{ width: at(match.minute ?? 0) }} />
        {events.map((e, i) => (
          <span
            key={i}
            title={`${e.minute}′ ${eventStyle(e)?.label} ${e.player ?? ''}`}
            className={`absolute -translate-x-1/2 text-sm ${e.side === 'home' ? '-top-7' : 'top-3'}`}
            style={{ left: at(e.minute ?? 0) }}
          >
            {eventStyle(e)?.mark}
          </span>
        ))}
      </div>
      <ul className="space-y-1.5 text-sm text-slate-200">
        {events.length === 0 && <li className="text-center text-muted">No goals or cards yet</li>}
        {[...events].reverse().map((e, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-9 font-semibold text-green-400">{e.minute}′</span>
            <span>{eventStyle(e)?.mark}</span>
            <span className="truncate">{e.player ?? eventStyle(e)?.label} <span className="text-muted">({match[e.side].name})</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrackedMatch({ id }: { id: number }) {
  const { data, error } = useData<{ data: Match }>(`/feed/matches/${id}`, 15_000);
  const match = data?.data;
  if (!match) return <Note>{error || 'Loading…'}</Note>;
  return (
    <>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 text-center text-sm text-white">
        <div className="flex flex-col items-center gap-1"><Logo src={match.home.logo} className="size-12" />{match.home.name}</div>
        <div>
          <LiveBadge match={match} />
          <p className="mt-1 text-2xl font-bold tabular-nums">{match.score?.home} - {match.score?.away}</p>
        </div>
        <div className="flex flex-col items-center gap-1"><Logo src={match.away.logo} className="size-12" />{match.away.name}</div>
      </div>
      <Timeline match={match} />
    </>
  );
}

export function LiveTracker({ matches }: { matches: Match[] }) {
  const live = matches.filter((m) => m.phase === 'live' && m.prediction?.published);
  const [chosen, setChosen] = useState<number | null>(null);
  const current = live.find((m) => m.id === chosen) ?? live[0];
  return (
    <Panel>
      <PanelTitle>Live Match Tracker</PanelTitle>
      {live.length > 1 && (
        <div className="px-4 pb-3">
          <select aria-label="Live match" className={fieldClass} value={current.id} onChange={(e) => setChosen(Number(e.target.value))}>
            {live.map((m) => <option key={m.id} value={m.id}>{m.home.name} vs {m.away.name}</option>)}
          </select>
        </div>
      )}
      {current ? <TrackedMatch key={current.id} id={current.id} /> : <Note>None of your published matches are live right now.</Note>}
    </Panel>
  );
}
