import { CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-sm z-50 flex items-center justify-between gap-3 bg-[#111111] text-[#F2F0E7] pl-4 pr-3 py-3 rounded-full shadow-xl border border-[#2C2A26] animate-toast-in"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <CheckCircle2 className="w-4 h-4 text-[#F5EF00] shrink-0" strokeWidth={1.8} />
        <span className="font-body text-[13px] font-medium truncate">{message}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="w-7 h-7 rounded-full bg-[#262421] text-[#A6A297] hover:text-[#F2F0E7] flex items-center justify-center transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
