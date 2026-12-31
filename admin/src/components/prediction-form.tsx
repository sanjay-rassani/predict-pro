'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import type { Goals, Match, Winner } from '@/lib/types';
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

type Option<T> = { value: T; label: string; hint?: string };

/** Buttons where one can be chosen. Pressing the chosen one again clears it. */
function Choice<T extends string>({ title, options, value, onChange }: { title: string; options: Option<T>[]; value: T | null; onChange: (v: T | null) => void }) {
  return (
    <fieldset className="mb-4 min-w-0">
      <legend className="mb-1.5 text-sm font-medium text-slate-200">{title}</legend>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(value === o.value ? null : o.value)}
            className={`min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-center transition ${value === o.value ? 'border-blue-400 bg-brand text-white' : 'border-line bg-raised text-slate-200 hover:border-blue-500'}`}
          >
            <span className="block font-semibold">{o.label}</span>
            {o.hint && <span className="block truncate text-xs opacity-80">{o.hint}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Give it a `key` with the match id, so the choices reset when the match changes. */
export function PredictionForm({ match, onSaved }: { match: Match; onSaved: () => void }) {
  const old = match.prediction;
  const [winner, setWinner] = useState<Winner | null>(old?.winner?.pick ?? null);
  const [goals, setGoals] = useState<Goals | null>(old?.goals?.pick ?? null);
  const [home, setHome] = useState(old?.score ? String(old.score.home) : '');
  const [away, setAway] = useState(old?.score ? String(old.score.away) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const halfScore = (home === '') !== (away === '');
  const noScore = home === '' && away === '';
  const incomplete = halfScore || (noScore && !winner && !goals);

  const save = async (published: boolean) => {
    setBusy(true);
    setError('');
    try {
      await api(`/admin/scores/predictions/${match.id}`, {
        method: 'PUT',
        body: JSON.stringify({ winner, goals, score: noScore ? null : { home: Number(home), away: Number(away) }, published }),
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
      <Choice
        title="Final result"
        value={winner}
        onChange={setWinner}
        options={[
          { value: '1', label: '1', hint: match.home.name },
          { value: 'X', label: 'X', hint: 'Draw' },
          { value: '2', label: '2', hint: match.away.name },
        ]}
      />
      <Choice
        title="Goals"
        value={goals}
        onChange={setGoals}
        options={[
          { value: 'over', label: 'Over' },
          { value: 'under', label: 'Under' },
        ]}
      />
      <p className="mb-1.5 text-sm font-medium text-slate-200">Correct score</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3">
        {(['home', 'away'] as const).map((side, i) => (
          <div key={side} className={`min-w-0 ${i === 1 ? 'order-3' : ''}`}>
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
      <p className={`mt-3 text-xs ${halfScore ? 'text-amber-300' : 'text-muted'}`}>
        {halfScore ? 'Choose the goals for both teams, or leave both empty.' : 'Fill in one, two or all three. Each one appears in its own section of the app.'}
      </p>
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
