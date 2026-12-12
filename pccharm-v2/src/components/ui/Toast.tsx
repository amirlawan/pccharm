import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastState {
  id?: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const ToastBanner: React.FC<{
  toast: ToastState | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const styles =
    toast.type === 'error'
      ? 'border-red-500/40 bg-red-950/90 text-red-100'
      : toast.type === 'info'
      ? 'border-cyan-500/40 bg-slate-900/95 text-cyan-100'
      : 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100';

  const Icon =
    toast.type === 'error'
      ? AlertCircle
      : toast.type === 'info'
      ? Info
      : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md ${styles}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="text-sm font-medium">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-2 rounded p-1 opacity-70 transition hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
