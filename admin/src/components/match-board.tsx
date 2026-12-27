'use client';

import { useMemo, useState } from 'react';
import { groupByLeague, searchMatches, type LeagueGroup } from '@/lib/matches';
import type { Match } from '@/lib/types';
import { DeleteDialog } from './delete-dialog';
import { Icon } from './icons';
import { Logo, MatchClock } from './match-bits';
import { PredictionModal } from './prediction-form';
import { fieldClass, IconButton, Note, Panel } from './ui';

function MatchRow({ match, onEdit, onDelete }: { match: Match; onEdit: () => void; onDelete: () => void }) {
  const p = match.prediction;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/60 px-3 py-2.5 sm:grid sm:grid-cols-[5.5rem_1fr_auto]">
      <MatchClock match={match} />
      <div className="order-last grid w-full min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm text-white sm:order-none">
        <span className="flex min-w-0 items-center justify-end gap-2 text-right">
          <span className="truncate">{match.home.name}</span>
          <Logo src={match.home.logo} />
        </span>
        <span className={match.score ? 'whitespace-nowrap rounded-md border border-line bg-raised px-2.5 py-0.5 text-base font-bold tabular-nums' : 'px-2 text-muted'}>
          {match.score ? `${match.score.home} - ${match.score.away}` : 'vs'}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <Logo src={match.away.logo} />
          <span className="truncate">{match.away.name}</span>
        </span>
      </div>
      <div className="flex items-center justify-end gap-2">
        {p ? (
          <>
            <span
              className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs ${p.published ? 'border-blue-500/70 bg-blue-950 text-blue-100' : 'border-dashed border-amber-600 text-amber-300'}`}
              title={p.published ? 'Visible in the app' : 'Hidden from the app'}
            >
              {p.published ? 'Pred' : 'Hidden'}: <b className="tabular-nums">{p.home} - {p.away}</b>
            </span>
            <IconButton icon="edit" label="Edit prediction" onClick={onEdit} disabled={match.phase === 'finished'} />
            <IconButton icon="trash" label="Delete prediction" danger onClick={onDelete} />
          </>
        ) : (
          <button
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-line px-2.5 py-1 text-xs text-blue-300 hover:border-blue-500 hover:text-white disabled:opacity-30"
            onClick={onEdit}
            disabled={match.phase === 'finished' || match.phase === 'called_off'}
          >
            <Icon name="plus" className="size-3.5" /> Predict
          </button>
        )}
      </div>
    </div>
  );
}

export function MatchBoard({ matches, onChanged, toolbar }: { matches: Match[]; onChanged: () => void; toolbar?: React.ReactNode }) {
  const [search, setSearch] = useState('');
  const [league, setLeague] = useState('');
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<Match | null>(null);
  const [deleting, setDeleting] = useState<Match | null>(null);

  const allGroups = useMemo(() => groupByLeague(matches), [matches]);
  const groups = useMemo(
    () =>
      groupByLeague(searchMatches(matches, search)).filter(
        (g) => !league || g.league.id === Number(league),
      ),
    [matches, search, league],
  );
  const filtering = search.trim() !== '' || league !== '';
  const isMain = (g: LeagueGroup) => g.top || g.matches.some((m) => m.prediction);
  const main = groups.filter(isMain);
  // On a busy day the small leagues stay behind a button, so the page is not endless.
  const visible = filtering || showAll || main.length === 0 ? groups : main;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-52 flex-1">
          <span className="sr-only">Search</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
          <input className={`${fieldClass} pl-9`} placeholder="Search for a team, league or match..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <select aria-label="League" className={`${fieldClass} sm:w-48`} value={league} onChange={(e) => setLeague(e.target.value)}>
          <option value="">All Leagues</option>
          {allGroups.map(({ league: l }) => (
            <option key={l.id} value={l.id}>{l.name}{l.country ? ` (${l.country})` : ''}</option>
          ))}
        </select>
        {toolbar}
      </div>

      {groups.length === 0 && (
        <Panel><Note>{filtering ? 'No matches fit your search.' : 'No matches on this day.'}</Note></Panel>
      )}
      {visible.map((group) => {
        // Big leagues and anything you predicted start open. Everything opens while searching.
        const openByDefault = filtering || main.length === 0 || isMain(group);
        const open = toggled[group.league.id] ?? openByDefault;
        return (
          <Panel key={group.league.id} className="overflow-hidden">
            <button
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
              aria-expanded={open}
              onClick={() => setToggled((t) => ({ ...t, [group.league.id]: !open }))}
            >
              <span className="flex size-7 items-center justify-center rounded bg-white p-0.5">
                <Logo src={group.league.logo} className="size-6" />
              </span>
              <span className="font-semibold text-white">{group.league.name}</span>
              <span className="text-sm text-muted">{group.league.country} ({group.matches.length})</span>
              <Icon name="chevron" className={`ml-auto size-4 text-muted transition ${open ? '' : 'rotate-180'}`} />
            </button>
            {open &&
              group.matches.map((m) => (
                <MatchRow key={m.id} match={m} onEdit={() => setEditing(m)} onDelete={() => setDeleting(m)} />
              ))}
          </Panel>
        );
      })}

      {!filtering && main.length > 0 && groups.length > main.length && (
        <button
          className="w-full rounded-xl border border-dashed border-line py-2.5 text-sm text-blue-300 hover:border-blue-500 hover:text-white"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? 'Show fewer leagues' : `Show ${groups.length - main.length} more leagues`}
        </button>
      )}

      {editing && <PredictionModal match={editing} onClose={() => setEditing(null)} onSaved={onChanged} />}
      {deleting && <DeleteDialog target={deleting} onClose={() => setDeleting(null)} onDeleted={onChanged} />}
    </div>
  );
}
