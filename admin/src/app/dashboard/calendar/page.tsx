'use client';

import { useState } from 'react';
import { Calendar, countByDay } from '@/components/calendar';
import { MatchBoard } from '@/components/match-board';
import { ErrorNote, Note, Panel, PanelTitle } from '@/components/ui';
import { dayKey, dayRange, formatDay, startOfDay } from '@/lib/dates';
import type { Match } from '@/lib/types';
import { useData } from '@/lib/use-data';

export default function CalendarPage() {
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const fixtures = useData<{ data: Match[]; warning: string | null }>(`/admin/scores/fixtures?${dayRange(date)}`, 30_000);
  const predictions = useData<{ data: Match[] }>('/admin/scores/predictions');
  const reload = () => {
    fixtures.reload();
    predictions.reload();
  };
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[22rem_1fr]">
      <Panel>
        <PanelTitle icon="calendar">Calendar</PanelTitle>
        <Calendar selected={date} onSelect={setDate} counts={countByDay(predictions.data?.data ?? [])} />
        <p className="px-4 pb-4 text-xs text-muted">A dot marks days with your predictions.</p>
      </Panel>
      <div className="min-w-0 space-y-4">
        <h1 className="text-lg font-semibold text-white">{formatDay(date)}</h1>
        {fixtures.data?.warning && <ErrorNote>{fixtures.data.warning}</ErrorNote>}
        {fixtures.error && <ErrorNote>{fixtures.error}</ErrorNote>}
        {fixtures.loading ? <Panel><Note>Loading matches…</Note></Panel> : <MatchBoard key={dayKey(date)} matches={fixtures.data?.data ?? []} onChanged={reload} />}
      </div>
    </div>
  );
}
