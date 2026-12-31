'use client';

import { useState } from 'react';
import { PredictionsTable } from '@/components/predictions-table';
import { ErrorNote, Note, Panel } from '@/components/ui';
import { picksOf } from '@/lib/picks';
import type { Match, Result } from '@/lib/types';
import { useData } from '@/lib/use-data';

const filters: { value: Result | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'correct', label: 'Correct' },
  { value: 'wrong', label: 'Wrong' },
];

export default function PredictionsPage() {
  const [filter, setFilter] = useState<Result | 'all'>('all');
  const { data, error, loading, reload } = useData<{ data: Match[] }>('/admin/scores/predictions', 30_000);
  const all = data?.data ?? [];
  const shown = all.filter((m) => filter === 'all' || picksOf(m.prediction).some((p) => p.result === filter));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.value}
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full border px-4 py-1.5 text-sm ${filter === f.value ? 'border-blue-500 bg-brand text-white' : 'border-line bg-panel text-slate-200'}`}
          >
            {f.label} ({f.value === 'all' ? all.length : all.filter((m) => picksOf(m.prediction).some((p) => p.result === f.value)).length})
          </button>
        ))}
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {loading ? <Panel><Note>Loading…</Note></Panel> : <PredictionsTable matches={shown} onChanged={reload} />}
    </div>
  );
}
