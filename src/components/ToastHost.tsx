import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import type { ToastItem } from '../types/workspace';

interface ToastHostProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-3 right-3 z-50 flex flex-col gap-2 sm:bottom-5 sm:left-auto sm:right-5 sm:w-88"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
          ) : toast.tone === 'error' ? (
            <XCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#22D3EE]" />
          );

        const borderClass =
          toast.tone === 'error'
            ? 'border-[#EF4444]/40'
            : toast.tone === 'warning'
              ? 'border-[#F59E0B]/40'
              : toast.tone === 'success'
                ? 'border-[#22C55E]/35'
                : 'border-[#2C3543]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border ${borderClass} bg-[#161B22]/95 px-3.5 py-2.5 text-xs leading-relaxed text-[#E8EEF5] shadow-lg backdrop-blur-md animate-fade-in`}
          >
            <div className="mt-0.5">{icon}</div>
            <p className="flex-1 break-words">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded p-0.5 text-[#8A96A8] hover:text-[#E8EEF5] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
