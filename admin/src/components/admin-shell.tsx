'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Icon, type IconName } from './icons';

const nav: { href: string; label: string; icon: IconName }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { href: '/dashboard/predictions', label: 'My Predictions', icon: 'target' },
  { href: '/dashboard/calendar', label: 'Calendar', icon: 'calendar' },
  { href: '/dashboard/settings', label: 'Settings', icon: 'settings' },
];

export function Brand({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-4xl" aria-hidden>⚽</span>
      <div>
        <p className="text-xl font-bold text-white sm:text-2xl">Football Predictions <span aria-hidden>👑</span></p>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  // Drop the trailing slash that the static version adds.
  const pathname = usePathname().replace(/(.)\/$/, '$1');
  const { email, logout, isReady } = useAuth();
  if (!isReady || !email) {
    return <div className="flex min-h-screen items-center justify-center text-muted">Loading…</div>;
  }
  return (
    <div className="mx-auto max-w-[1500px] p-4 lg:p-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Brand subtitle="Admin Dashboard" />
        <div className="flex items-center gap-3 text-sm text-muted">
          <span className="hidden sm:inline">{email}</span>
          <button onClick={logout} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-white hover:border-blue-500">
            <Icon name="logout" className="size-4" /> Log out
          </button>
        </div>
      </header>
      <div className="flex flex-col gap-5 lg:flex-row">
        <nav className="flex gap-1 overflow-x-auto lg:w-48 lg:shrink-0 lg:flex-col">
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-4 py-3 text-sm transition ${active ? 'bg-brand font-semibold text-white shadow-lg shadow-blue-900/50' : 'text-slate-200 hover:bg-panel'}`}
              >
                <Icon name={item.icon} /> {item.label}
              </Link>
            );
          })}
        </nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
