'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import type { Goals, Match, Winner } from '@/lib/types';
import { readNumber } from '@/lib/picks';
import { Icon } from './icons';
import { Button, ErrorNote, fieldClass, Modal } from './ui';

type Option<T> = { value: T; label: string; hint?: string };

/** Buttons where one can be chosen. Pressing the chosen one again clears it. */
function Choice<T extends string>({ title, options, value, onChange }: { title: string; options: Option<T>[]; value: T | null; onChange: (v: T | null) => void }) {
  return (
    <fieldset className="mb-4 min-w-0">
      <legend className="mb-1.5 text-sm font-medium text-slate-200">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(value === o.value ? null : o.value)}
            className={`min-w-0 flex-[1_0_28%] rounded-lg border px-2 py-1.5 text-center transition ${value === o.value ? 'border-blue-400 bg-brand text-white' : 'border-line bg-raised text-slate-200 hover:border-blue-500'}`}
          >
            <span className="block font-semibold">{o.label}</span>
            {o.hint && <span className="block truncate text-xs opacity-80">{o.hint}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function NumberField({ label, example, value, onChange, error }: { label: string; example: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <label className="-mt-2 mb-4 block text-sm text-slate-200">
      {label}
      <input className={`${fieldClass} mt-1`} inputMode="decimal" autoComplete="off" placeholder={example} value={value} onChange={(e) => onChange(e.target.value)} />
      {error && <span className="mt-1 block text-xs text-amber-300">{error}</span>}
    </label>
  );
}

const overUnder: Option<Goals>[] = [
  { value: 'over', label: 'Over' },
  { value: 'under', label: 'Under' },
];
const isOverUnder = (pick: string | null) => pick === 'over' || pick === 'under';

const lineError = (text: string) => {
  const n = readNumber(text);
  return n !== null && n >= 0.5 && n <= 20 && Number.isInteger(n * 2) ? undefined : 'Type a number like 1.5, 2.5 or 3.5.';
};
const oddsError = (text: string) => {
  const n = readNumber(text);
  return text.trim() === '' || (n !== null && n >= 1.01 && n <= 1000) ? undefined : 'Type odds like 4.50, or leave it empty.';
};

/** Give it a `key` with the match id, so the choices reset when the match changes. */
export function PredictionForm({ match, onSaved }: { match: Match; onSaved: () => void }) {
  const old = match.prediction;
  const [winner, setWinner] = useState<Winner | null>(old?.winner?.pick ?? null);
  const [goals, setGoals] = useState<Goals | null>(old?.goals?.pick ?? null);
  const [goalsLine, setGoalsLine] = useState(String(old?.goals?.line ?? ''));
  const [giant, setGiant] = useState<Winner | Goals | null>(old?.giant?.pick ?? null);
  const [giantLine, setGiantLine] = useState(String(old?.giant?.line ?? ''));
  const [odds, setOdds] = useState(old?.giant?.odds?.toFixed(2) ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const winners: Option<Winner>[] = [
    { value: '1', label: '1', hint: match.home.name },
    { value: 'X', label: 'X', hint: 'Draw' },
    { value: '2', label: '2', hint: match.away.name },
  ];
  const goalsError = goals ? lineError(goalsLine) : undefined;
  const giantError = isOverUnder(giant) ? lineError(giantLine) : undefined;
  const giantOddsError = giant ? oddsError(odds) : undefined;
  const notReady = (!winner && !goals && !giant) || !!goalsError || !!giantError || !!giantOddsError;

  const save = async (published: boolean) => {
    setBusy(true);
    setError('');
    try {
      await api(`/admin/scores/predictions/${match.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          winner,
          goals: goals && { pick: goals, line: readNumber(goalsLine) },
          giant: giant && { pick: giant, line: isOverUnder(giant) ? readNumber(giantLine) : null, odds: readNumber(odds) },
          published,
        }),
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
      <Choice title="1. Final Result" value={winner} onChange={setWinner} options={winners} />
      <Choice title="2. Over / Under" value={goals} onChange={setGoals} options={overUnder} />
      {goals && <NumberField label="Number of goals" example="3.5" value={goalsLine} onChange={setGoalsLine} error={goalsLine ? goalsError : undefined} />}
      <Choice<Winner | Goals> title="3. Giant Killing" value={giant} onChange={setGiant} options={[...winners, ...overUnder]} />
      {isOverUnder(giant) && <NumberField label="Number of goals" example="3.5" value={giantLine} onChange={setGiantLine} error={giantLine ? giantError : undefined} />}
      {giant && <NumberField label="Odds" example="4.50" value={odds} onChange={setOdds} error={giantOddsError} />}
      <p className="text-xs text-muted">Fill in one, two or all three. Each one appears in its own section of the app.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button className="mt-4 w-full" disabled={busy || notReady} onClick={() => save(true)}>
        <Icon name="send" className="size-4" />
        {busy ? 'Saving…' : old?.published ? 'Update prediction' : 'Publish prediction'}
      </Button>
      <button
        className="mt-2 w-full py-1 text-sm text-muted hover:text-white disabled:opacity-40"
        disabled={busy || notReady}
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
