'use client';

import { useMemo, useState } from 'react';
import { Calendar, countByDay } from '@/components/calendar';
import { Icon, type IconName } from '@/components/icons';
import { LiveTracker } from '@/components/live-tracker';
import { MatchBoard } from '@/components/match-board';
import { PredictionForm } from '@/components/prediction-form';
import { PredictionsTable } from '@/components/predictions-table';
import { Button, ErrorNote, fieldClass, Note, Panel, PanelTitle } from '@/components/ui';
import { dayKey, dayRange, formatDay, startOfDay } from '@/lib/dates';
import { groupByLeague, matchName } from '@/lib/matches';
import type { Goal, Match, Stats } from '@/lib/types';
import { useData } from '@/lib/use-data';

const cards: { key: keyof Stats; label: string; icon: IconName; tone: string }[] = [
  { key: 'matchesToday', label: 'Matches (Today)', icon: 'calendar', tone: 'from-blue-950 text-blue-400' },
  { key: 'correct', label: 'Correct', icon: 'check', tone: 'from-green-950 text-green-400' },
  { key: 'wrong', label: 'Wrong', icon: 'cross', tone: 'from-red-950 text-red-400' },
  { key: 'predictions', label: 'My Predictions', icon: 'target', tone: 'from-indigo-950 text-violet-400' },
];

function SubmitPanel({ matches, onSaved }: { matches: Match[]; onSaved: () => void }) {
  const [id, setId] = useState('');
  const open = matches.filter((m) => m.phase === 'upcoming' || m.phase === 'live');
  const match = open.find((m) => m.id === Number(id));
  return (
    <Panel>
      <PanelTitle icon="edit">Submit Prediction</PanelTitle>
      <div className="space-y-4 px-4 pb-4">
        <select aria-label="Select match" className={fieldClass} value={match ? id : ''} onChange={(e) => setId(e.target.value)}>
          <option value="">Select Match</option>
          {groupByLeague(open).map((g) => (
            <optgroup key={g.league.id} label={`${g.league.name} (${g.league.country ?? ''})`}>
              {g.matches.map((m) => <option key={m.id} value={m.id}>{matchName(m)}</option>)}
            </optgroup>
          ))}
        </select>
        {match && <PredictionForm key={match.id} match={match} onSaved={() => { setId(''); onSaved(); }} />}
      </div>
    </Panel>
  );
}

export default function DashboardPage() {
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const [refreshing, setRefreshing] = useState(false);
  const fixtures = useData<{ data: Match[]; warning: string | null }>(`/admin/scores/fixtures?${dayRange(date)}`, 30_000);
  const stats = useData<{ data: Stats }>(`/admin/scores/stats?${dayRange(new Date())}`, 30_000);
  const predictions = useData<{ data: Match[] }>('/admin/scores/predictions', 30_000);
  const goals = useData<{ data: Goal[] }>('/feed/goals', 30_000);

  const matches = useMemo(() => fixtures.data?.data ?? [], [fixtures.data]);
  const mine = useMemo(() => predictions.data?.data ?? [], [predictions.data]);
  const reload = () => {
    fixtures.reload();
    stats.reload();
    predictions.reload();
    goals.reload();
  };
  const refresh = async () => {
    setRefreshing(true);
    await fixtures.reload('&refresh=true');
    setRefreshing(false);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.key} className={`flex flex-col items-center gap-1 rounded-xl border border-line bg-gradient-to-b to-panel px-3 py-4 ${c.tone}`}>
              <Icon name={c.icon} className="size-7" />
              <span className="text-sm text-slate-200">{c.label}</span>
              <span className="text-2xl font-bold text-white">{stats.data?.data[c.key] ?? '–'}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold text-white">
            {dayKey(date) === dayKey(new Date()) ? 'Today' : formatDay(date)}
          </h1>
          <Button variant="secondary" onClick={refresh} disabled={refreshing} title="Downloads this day again from the football API">
            <Icon name="refresh" className={`size-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh matches
          </Button>
        </div>
        {fixtures.data?.warning && <ErrorNote>{fixtures.data.warning}</ErrorNote>}
        {fixtures.error && <ErrorNote>{fixtures.error}</ErrorNote>}
        {fixtures.loading ? <Panel><Note>Loading matches…</Note></Panel> : <MatchBoard key={dayKey(date)} matches={matches} onChanged={reload} />}
        <PredictionsTable matches={mine} onChanged={reload} limit={10} />
      </div>

      <aside className="space-y-5">
        <LiveTracker matches={mine} />
        <Panel>
          <PanelTitle icon="bell">Goal Alerts</PanelTitle>
          {goals.data?.data.length ? (
            <ul className="space-y-1 px-4 pb-4 text-sm text-white">
              {goals.data.data.slice(0, 6).map((g, i) => (
                <li key={i} className="flex gap-3 rounded-lg bg-raised px-3 py-2">
                  <span className="font-semibold text-green-400">{g.minute}′</span>
                  <span className="min-w-0 truncate">Goal! {g[g.side]} ({g.score.home} - {g.score.away})</span>
                </li>
              ))}
            </ul>
          ) : (
            <Note>Goals in your published matches appear here.</Note>
          )}
        </Panel>
        <Panel>
          <PanelTitle icon="calendar">Calendar</PanelTitle>
          <Calendar selected={date} onSelect={setDate} counts={countByDay(mine)} />
        </Panel>
        <SubmitPanel matches={matches} onSaved={reload} />
      </aside>
    </div>
  );
}
