'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import type { Match } from '@/lib/types';
import { Icon } from './icons';
import { Logo } from './match-bits';
import { Button, ErrorNote, fieldClass, Modal } from './ui';

const GOALS = Array.from({ length: 11 }, (_, i) => i);

function GoalSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <select aria-label={label} className={`${fieldClass} text-center text-lg font-semibold`} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">-</option>
      {GOALS.map((n) => (
        <option key={n} value={n}>{n}</option>
      ))}
    </select>
  );
}

/** Give it a `key` with the match id, so the scores reset when the match changes. */
export function PredictionForm({ match, onSaved }: { match: Match; onSaved: () => void }) {
  const old = match.prediction;
  const [home, setHome] = useState(old ? String(old.home) : '');
  const [away, setAway] = useState(old ? String(old.away) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const incomplete = home === '' || away === '';

  const save = async (published: boolean) => {
    setBusy(true);
    setError('');
    try {
      await api(`/admin/scores/predictions/${match.id}`, {
        method: 'PUT',
        body: JSON.stringify({ home: Number(home), away: Number(away), published }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        {(['home', 'away'] as const).map((side, i) => (
          <div key={side} className={i === 1 ? 'order-3' : ''}>
            <div className="mb-2 flex flex-col items-center gap-1 text-center text-sm text-white">
              <Logo src={match[side].logo} className="size-9" />
              {match[side].name}
            </div>
            <GoalSelect
              label={`${match[side].name} goals`}
              value={side === 'home' ? home : away}
              onChange={side === 'home' ? setHome : setAway}
            />
          </div>
        ))}
        <span className="order-2 pb-2 text-lg text-muted">-</span>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button className="mt-4 w-full" disabled={busy || incomplete} onClick={() => save(true)}>
        <Icon name="send" className="size-4" />
        {busy ? 'Saving…' : old?.published ? 'Update prediction' : 'Publish prediction'}
      </Button>
      <button
        className="mt-2 w-full py-1 text-sm text-muted hover:text-white disabled:opacity-40"
        disabled={busy || incomplete}
        onClick={() => save(false)}
      >
        {old?.published ? 'Hide from the app' : 'Save without publishing'}
      </button>
    </div>
  );
}

export function PredictionModal({ match, onClose, onSaved }: { match: Match; onClose: () => void; onSaved: () => void }) {
  return (
    <Modal title={match.prediction ? 'Edit prediction' : 'Add prediction'} onClose={onClose}>
      <p className="mb-4 text-center text-sm text-muted">
        {match.league.name} · {new Date(match.kickoff).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
      </p>
      <PredictionForm
        match={match}
        onSaved={() => {
          onSaved();
          onClose();
        }}
      />
    </Modal>
  );
}
