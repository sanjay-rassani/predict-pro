'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { matchName } from '@/lib/matches';
import type { Match } from '@/lib/types';
import { ConfirmModal } from './ui';

/** Deletes one prediction, or every prediction when `target` is "all". */
export function DeleteDialog({ target, onClose, onDeleted }: { target: Match | 'all'; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const all = target === 'all';

  const confirm = async () => {
    setBusy(true);
    try {
      await api(`/admin/scores/predictions${all ? '' : `/${target.id}`}`, { method: 'DELETE' });
      onDeleted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete');
      setBusy(false);
    }
  };

  return (
    <ConfirmModal
      title={all ? 'Clear all predictions' : 'Delete prediction'}
      message={
        all
          ? 'This removes every prediction from the dashboard and the app, including past results. It cannot be undone.'
          : `Remove your prediction for ${matchName(target)}? It disappears from the app right away.`
      }
      confirmLabel={all ? 'Clear all' : 'Delete'}
      busy={busy}
      error={error}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}
