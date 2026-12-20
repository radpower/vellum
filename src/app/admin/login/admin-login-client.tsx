"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Mail, ShieldCheck } from "lucide-react";
import { adminLoginAction } from "@/actions/auth";

interface AdminLoginFormProps {
  initialNext: string;
}

export function AdminLoginForm({ initialNext }: AdminLoginFormProps) {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const formData = new FormData();
      formData.set("email", email);
      formData.set("password", password);
      formData.set("next", initialNext);

      const result = await adminLoginAction(formData);
      if (result && !result.ok) {
        setError(result.error ?? "Credenciais inválidas.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="animate-vellum-enter w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 shadow-2xl sm:p-8">
      <div className="flex items-center gap-2.5">
        <span
          className="inline-flex size-8 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-fg-primary"
          aria-hidden="true"
        >
          <ShieldCheck className="size-4" />
        </span>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg-primary">
            Administração Vellum
          </h1>
          <p className="text-xs text-fg-secondary">
            Requer palavra-passe e autenticação de dois fatores (TOTP)
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label
            htmlFor="admin-email"
            className="block text-xs font-medium text-fg-secondary"
          >
            Email de administrador
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
              aria-hidden="true"
            />
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@estudio.pt"
              className="h-10 w-full rounded-lg border border-border-interactive bg-canvas pr-3 pl-9 text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-xs font-medium text-fg-secondary"
          >
            Palavra-passe
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
              aria-hidden="true"
            />
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="h-10 w-full rounded-lg border border-border-interactive bg-canvas pr-3 pl-9 text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
            />
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-danger/30 bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-danger"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="press-tactile inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "A autenticar..." : "Continuar para 2FA"}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between border-t border-border-subtle pt-4 text-xs text-fg-muted">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-fg-secondary transition-colors hover:text-fg-primary"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Voltar ao início
        </Link>
        <Link
          href="/login"
          className="text-fg-secondary transition-colors hover:text-fg-primary"
        >
          Área de Cliente
        </Link>
      </div>
    </div>
  );
}
