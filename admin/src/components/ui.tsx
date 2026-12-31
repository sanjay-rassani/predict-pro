'use client';

import { useEffect, type ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export function Panel({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-xl border border-line bg-panel/90 ${className}`}>{children}</section>
  );
}

export function PanelTitle({ icon, children, action }: { icon?: IconName; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
        {icon && <Icon name={icon} className="size-5 text-blue-400" />}
        {children}
      </h2>
      {action}
    </div>
  );
}

const variants = {
  primary: 'bg-brand text-white hover:bg-blue-500',
  secondary: 'border border-line bg-raised text-white hover:border-blue-500',
  danger: 'bg-live text-white hover:bg-red-500',
};

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({
  icon,
  label,
  danger,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; danger?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`rounded-md border border-line bg-raised p-1.5 transition hover:border-blue-500 disabled:opacity-30 ${danger ? 'text-red-400' : 'text-slate-200'}`}
      {...props}
    >
      <Icon name={icon} className="size-4" />
    </button>
  );
}

export const fieldClass =
  'w-full rounded-lg border border-line bg-raised px-3 py-2 text-sm text-white placeholder:text-muted focus:border-blue-500 focus:outline-none';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-full w-full min-w-0 max-w-md overflow-y-auto rounded-xl border border-line bg-panel p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <IconButton icon="cross" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  busy: boolean;
  error: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-slate-300">{message}</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Deleting…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-3 rounded-lg border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-300">
      {children}
    </p>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="px-4 py-8 text-center text-sm text-muted">{children}</p>;
}
