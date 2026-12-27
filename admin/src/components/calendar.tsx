'use client';

import { useState } from 'react';
import { dayKey, monthCells } from '@/lib/dates';
import { Icon } from './icons';

export function Calendar({ selected, onSelect, counts }: { selected: Date; onSelect: (date: Date) => void; counts: Record<string, number> }) {
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const move = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const today = dayKey(new Date());

  return (
    <div className="px-4 pb-4">
      <div className="mb-3 flex items-center justify-between rounded-lg border border-line px-2 py-1.5 text-sm text-white">
        <button aria-label="Previous month" className="p-1" onClick={() => move(-1)}><Icon name="chevron" className="size-4 -rotate-90" /></button>
        {month.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
        <button aria-label="Next month" className="p-1" onClick={() => move(1)}><Icon name="chevron" className="size-4 rotate-90" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <span key={d} className="pb-1 text-xs text-muted">{d}</span>
        ))}
        {monthCells(month.getFullYear(), month.getMonth()).map((date, i) => {
          if (!date) return <span key={i} />;
          const key = dayKey(date);
          const count = counts[key] ?? 0;
          const active = key === dayKey(selected);
          return (
            <button
              key={key}
              onClick={() => onSelect(date)}
              title={count ? `${count} prediction${count > 1 ? 's' : ''}` : undefined}
              className={`relative rounded-lg py-1.5 text-white transition ${active ? 'bg-brand font-semibold' : 'hover:bg-raised'} ${key === today && !active ? 'ring-1 ring-blue-500' : ''}`}
            >
              {date.getDate()}
              {count > 0 && <span className={`absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full ${active ? 'bg-white' : 'bg-blue-400'}`} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function countByDay(matches: { kickoff: string }[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of matches) counts[dayKey(m.kickoff)] = (counts[dayKey(m.kickoff)] ?? 0) + 1;
  return counts;
}
