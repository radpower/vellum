"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "default" | "success" | "warning" | "danger";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
}

interface ToastItem extends ToastInput {
  id: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const TOAST_DURATION_MS = 4500;

const variantStyles: Record<ToastVariant, string> = {
  default: "border-border-subtle bg-elevated text-fg-primary",
  success: "border-success/30 bg-elevated text-fg-primary",
  warning: "border-warning/30 bg-elevated text-fg-primary",
  danger: "border-danger/30 bg-elevated text-fg-primary",
};

const variantIconStyles: Record<ToastVariant, string> = {
  default: "text-fg-secondary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  const iconClass = cn("mt-0.5 size-4 shrink-0", variantIconStyles[variant]);

  switch (variant) {
    case "success":
      return <CheckCircle2 className={iconClass} aria-hidden="true" />;
    case "warning":
      return <TriangleAlert className={iconClass} aria-hidden="true" />;
    case "danger":
      return <AlertCircle className={iconClass} aria-hidden="true" />;
    default:
      return <Info className={iconClass} aria-hidden="true" />;
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const dismissToast = React.useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = React.useCallback(
    (toast: ToastInput) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      const nextItem: ToastItem = {
        id,
        title: toast.title,
        description: toast.description,
        variant: toast.variant ?? "default",
      };

      setToasts((prev) => [...prev.slice(-3), nextItem]);

      const timer = setTimeout(() => {
        dismissToast(id);
      }, TOAST_DURATION_MS);

      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const contextValue = React.useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "animate-vellum-enter pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-xl",
              variantStyles[toast.variant]
            )}
          >
            <ToastIcon variant={toast.variant} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug text-fg-primary">
                {toast.title}
              </p>
              {toast.description ? (
                <p className="mt-0.5 text-xs leading-relaxed text-fg-secondary">
                  {toast.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fechar notificação"
              className="press-tactile inline-flex size-6 shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-hover hover:text-fg-primary"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast deve ser utilizado dentro de um ToastProvider.");
  }
  return ctx;
}
