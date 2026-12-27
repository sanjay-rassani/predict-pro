'use client';

import { ErrorNote, Note, Panel, PanelTitle } from '@/components/ui';
import type { AdminSettings } from '@/lib/types';
import { useData } from '@/lib/use-data';

export default function SettingsPage() {
  const { data, error, loading } = useData<{ data: AdminSettings }>('/admin/settings', 30_000);
  const health = data?.data.apiHealth;
  const usage = health?.apiUsage;
  const rows = health && usage ? [
    ['Match data', health.liveDemoMode ? 'Demo matches' : 'API-Football (real matches)'],
    ['API key', health.apiFootballConfigured ? 'Added' : 'Missing'],
    ['Requests left today', usage.remaining === null ? 'Known after the first request' : `${usage.remaining} of ${usage.dailyLimit}`],
    ['Last request', usage.lastRequestAt ? new Date(usage.lastRequestAt).toLocaleString('en-GB') : 'None yet'],
  ] : [];
  return (
    <Panel className="max-w-2xl">
      <PanelTitle icon="settings">Football API</PanelTitle>
      {error && <div className="px-4 pb-4"><ErrorNote>{error}</ErrorNote></div>}
      {loading && <Note>Loading…</Note>}
      <dl className="divide-y divide-line px-4 pb-4 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right text-white">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
