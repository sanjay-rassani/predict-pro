'use client';

import { useState } from 'react';
import { dayKey } from '@/lib/dates';
import { matchName } from '@/lib/matches';
import { picksOf } from '@/lib/picks';
import type { Match } from '@/lib/types';
import { DeleteDialog } from './delete-dialog';
import { Icon } from './icons';
import { PickBadge, StatusBadge } from './match-bits';
import { PredictionModal } from './prediction-form';
import { Button, IconButton, Note, Panel, PanelTitle } from './ui';

export function PredictionsTable({ matches, onChanged, limit }: { matches: Match[]; onChanged: () => void; limit?: number }) {
  const [editing, setEditing] = useState<Match | null>(null);
  const [deleting, setDeleting] = useState<Match | 'all' | null>(null);
  const shown = limit ? matches.slice(0, limit) : matches;

  return (
    <Panel>
      <PanelTitle
        icon="target"
        action={
          <Button variant="danger" onClick={() => setDeleting('all')} disabled={matches.length === 0}>
            <Icon name="trash" className="size-4" /> Clear All Predictions
          </Button>
        }
      >
        My Predictions
      </PanelTitle>
      {matches.length === 0 ? (
        <Note>No predictions yet. Choose a match above and press Predict.</Note>
      ) : (
        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-raised text-slate-200">
              <tr>
                {['#', 'Date', 'Match', 'Final Result', 'Over / Under', 'Giant Killing', 'Score', 'Status', 'Visible', 'Action'].map((h) => (
                  <th key={h} className="border border-line px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="text-center text-white">
              {shown.map((m, i) => (
                <tr key={m.id} className="[&>td]:border [&>td]:border-line [&>td]:px-3 [&>td]:py-2">
                  <td className="text-muted">{i + 1}</td>
                  <td className="whitespace-nowrap">{dayKey(m.kickoff)}</td>
                  <td className="text-left">{matchName(m)}</td>
                  {(['winner', 'goals', 'giant'] as const).map((kind) => {
                    const pick = picksOf(m.prediction).find((p) => p.kind === kind);
                    return <td key={kind}>{pick ? <PickBadge pick={pick} /> : <span className="text-muted">-</span>}</td>;
                  })}
                  <td className="whitespace-nowrap">{m.score ? `${m.score.home} - ${m.score.away}` : '-'}</td>
                  <td><StatusBadge match={m} /></td>
                  <td className={m.prediction?.published ? 'text-green-400' : 'text-amber-300'}>{m.prediction?.published ? 'Yes' : 'Hidden'}</td>
                  <td>
                    <span className="inline-flex gap-2">
                      <IconButton icon="edit" label="Edit prediction" onClick={() => setEditing(m)} disabled={m.phase === 'finished'} />
                      <IconButton icon="trash" label="Delete prediction" danger onClick={() => setDeleting(m)} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <PredictionModal match={editing} onClose={() => setEditing(null)} onSaved={onChanged} />}
      {deleting && <DeleteDialog target={deleting} onClose={() => setDeleting(null)} onDeleted={onChanged} />}
    </Panel>
  );
}
