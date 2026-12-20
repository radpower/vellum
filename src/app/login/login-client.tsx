"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail } from "lucide-react";
import {
  requestClientOtpAction,
  verifyClientOtpAction,
} from "@/actions/auth";
import { useToast } from "@/components/ui/toast-provider";

interface ClientLoginFormProps {
  initialNext: string;
}

export function ClientLoginForm({ initialNext }: ClientLoginFormProps) {
  const { showToast } = useToast();
  const [step, setStep] = React.useState<"email" | "otp">("email");
  const [email, setEmail] = React.useState("");
  const [token, setToken] = React.useState("");
  const [nextPath, setNextPath] = React.useState(initialNext);
  const [neutralNotice, setNeutralNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleRequestOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const formData = new FormData();
      formData.set("email", email);
      formData.set("next", nextPath);

      const result = await requestClientOtpAction(formData);
      if (!result.ok) {
        setError(result.error ?? "Não foi possível enviar o código.");
        return;
      }

      setEmail(result.email ?? email);
      setNextPath(result.next ?? nextPath);
      setNeutralNotice(
        result.message ??
          "Se o endereço de email estiver registado, receberá um código de verificação de 6 dígitos dentro de instantes."
      );
      setStep("otp");
      showToast({
        title: "Pedido processado",
        description:
          "Verifique a sua caixa de entrada para obter o código de 6 dígitos.",
        variant: "success",
      });
    } finally {
      setPending(false);
    }
  }

  async function handleVerifyOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const formData = new FormData();
      formData.set("email", email);
      formData.set("token", token);
      formData.set("next", nextPath);

      const result = await verifyClientOtpAction(formData);
      if (result && !result.ok) {
        setError(result.error ?? "Código inválido ou expirado.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="animate-vellum-enter w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 shadow-2xl sm:p-8">
      <div className="flex items-center gap-2.5">
        <span
          className="inline-flex size-8 items-center justify-center rounded-lg border border-border-subtle bg-elevated font-mono text-xs font-semibold text-fg-primary"
          aria-hidden="true"
        >
          V
        </span>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg-primary">
            Área de Cliente
          </h1>
          <p className="text-xs text-fg-secondary">
            Acesso seguro sem palavra-passe por código de 6 dígitos
          </p>
        </div>
      </div>

      {step === "email" ? (
        <form onSubmit={handleRequestOtp} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="client-email"
              className="block text-xs font-medium text-fg-secondary"
            >
              Endereço de email
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="client-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@empresa.pt"
                className="h-10 w-full rounded-lg border border-border-interactive bg-canvas pr-3 pl-9 text-sm text-fg-primary placeholder:text-fg-muted transition-colors focus:border-ring focus:outline-none"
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
            {pending ? "A enviar pedido..." : "Receber código de verificação"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4" noValidate>
          {neutralNotice ? (
            <p
              role="status"
              className="rounded-lg border border-success/25 bg-[var(--status-success-bg)] px-3 py-2.5 text-xs leading-relaxed text-success"
            >
              {neutralNotice}
            </p>
          ) : null}

          <div>
            <label
              htmlFor="otp-code"
              className="block text-xs font-medium text-fg-secondary"
            >
              Código de 6 dígitos enviado para{" "}
              <span className="font-mono text-fg-primary">{email}</span>
            </label>
            <div className="relative mt-1.5">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="otp-code"
                name="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={token}
                onChange={(e) =>
                  setToken(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="000000"
                className="tabular-financial h-11 w-full rounded-lg border border-border-interactive bg-canvas pr-3 pl-9 font-mono text-lg tracking-[0.35em] text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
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
            disabled={pending || token.length !== 6}
            className="press-tactile inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "A validar código..." : "Entrar no portal"}
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setStep("email");
              setToken("");
              setError(null);
            }}
            className="press-tactile inline-flex h-9 w-full items-center justify-center rounded-lg border border-border-subtle bg-elevated px-4 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg-primary"
          >
            Alterar endereço de email
          </button>
        </form>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-border-subtle pt-4 text-xs text-fg-muted">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-fg-secondary transition-colors hover:text-fg-primary"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Voltar ao início
        </Link>
        <Link
          href="/admin/login"
          className="text-fg-secondary transition-colors hover:text-fg-primary"
        >
          Acesso Admin
        </Link>
      </div>
    </div>
  );
}
