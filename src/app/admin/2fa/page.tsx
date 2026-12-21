"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { signOutAction } from "@/actions/auth";
import { useToast } from "@/components/ui/toast-provider";

type TwoFactorMode = "loading" | "verify" | "enroll";

export default function AdminTwoFactorPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [mode, setMode] = React.useState<TwoFactorMode>("loading");
  const [factorId, setFactorId] = React.useState<string | null>(null);
  const [qrCode, setQrCode] = React.useState<string | null>(null);
  const [secret, setSecret] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    async function initMfa() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/admin/login");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (!profile || profile.role !== "admin") {
          router.replace("/portal");
          return;
        }

        const { data: aalData } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

        if (aalData?.currentLevel === "aal2") {
          router.replace("/admin");
          return;
        }

        const { data: factors, error: factorsError } =
          await supabase.auth.mfa.listFactors();

        if (factorsError) {
          if (active) {
            setError("Não foi possível verificar os fatores 2FA.");
            setMode("verify");
          }
          return;
        }

        const verifiedTotp = factors?.totp?.find(
          (factor) => factor.status === "verified"
        );

        if (verifiedTotp) {
          if (active) {
            setFactorId(verifiedTotp.id);
            setMode("verify");
          }
          return;
        }

        // Remove any stale unverified TOTP factors before enrolling a clean one
        const unverified = factors?.all?.filter(
          (factor) =>
            factor.factor_type === "totp" && factor.status === "unverified"
        );
        if (unverified && unverified.length > 0) {
          await Promise.all(
            unverified.map((f) =>
              supabase.auth.mfa.unenroll({ factorId: f.id })
            )
          );
        }

        const { data: enrolled, error: enrollError } =
          await supabase.auth.mfa.enroll({
            factorType: "totp",
            friendlyName: "Vellum Admin",
          });

        if (enrollError || !enrolled) {
          if (active) {
            setError("Não foi possível iniciar a configuração do TOTP.");
            setMode("enroll");
          }
          return;
        }

        if (active) {
          setFactorId(enrolled.id);
          setQrCode(enrolled.totp.qr_code);
          setSecret(enrolled.totp.secret);
          setMode("enroll");
        }
      } catch {
        if (active) {
          setError("Erro inesperado ao carregar a verificação 2FA.");
          setMode("verify");
        }
      }
    }

    initMfa();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!factorId || code.length !== 6) return;

    setError(null);
    setPending(true);

    try {
      const supabase = createClient();
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId });

      if (challengeError || !challenge) {
        setError("Não foi possível criar o desafio de verificação 2FA.");
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code,
      });

      if (verifyError) {
        setError("Código TOTP inválido. Confirme o código na sua aplicação.");
        return;
      }

      showToast({
        title: "2FA confirmado",
        description: "Acesso elevado (aal2) concedido à administração.",
        variant: "success",
      });
      router.replace("/admin");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleCopySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({
        title: "Não foi possível copiar",
        description: "Copie manualmente a chave secreta.",
        variant: "warning",
      });
    }
  }

  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12"
    >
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
              Autenticação de Dois Fatores
            </h1>
            <p className="text-xs text-fg-secondary">
              Obrigatório para aceder ao painel de administração (aal2)
            </p>
          </div>
        </div>

        {mode === "loading" ? (
          <div className="mt-6 space-y-3" aria-busy="true">
            <div className="h-4 w-2/3 animate-pulse rounded bg-elevated" />
            <div className="h-44 w-full animate-pulse rounded-lg bg-elevated" />
            <div className="h-10 w-full animate-pulse rounded-lg bg-elevated" />
          </div>
        ) : (
          <form onSubmit={handleVerify} className="mt-6 space-y-5" noValidate>
            {mode === "enroll" && qrCode ? (
              <div className="space-y-3 rounded-lg border border-border-subtle bg-elevated p-4">
                <p className="text-xs leading-relaxed text-fg-secondary">
                  Leia este código QR com a sua aplicação de autenticação
                  (1Password, Authy, Google Authenticator ou Bitwarden) e
                  introduza o código de 6 dígitos abaixo.
                </p>
                <div className="mx-auto flex w-fit items-center justify-center rounded-lg bg-accent p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCode}
                    alt="Código QR para configuração de autenticação de dois fatores TOTP"
                    className="size-40"
                  />
                </div>
                {secret ? (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-border-subtle bg-canvas px-3 py-2">
                    <span className="truncate font-mono text-xs text-fg-secondary">
                      {secret}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySecret}
                      aria-label="Copiar chave secreta TOTP"
                      className="press-tactile inline-flex size-7 shrink-0 items-center justify-center rounded border border-border-subtle bg-elevated text-fg-secondary hover:text-fg-primary"
                    >
                      {copied ? (
                        <Check className="size-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-fg-secondary">
                Introduza o código TOTP de 6 dígitos gerado pela sua aplicação
                de autenticação para elevar a sessão.
              </p>
            )}

            <div>
              <label
                htmlFor="totp-code"
                className="block text-xs font-medium text-fg-secondary"
              >
                Código de verificação (6 dígitos)
              </label>
              <div className="relative mt-1.5">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                  aria-hidden="true"
                />
                <input
                  id="totp-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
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
              disabled={pending || !factorId || code.length !== 6}
              className="press-tactile inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending
                ? "A verificar..."
                : mode === "enroll"
                  ? "Ativar 2FA e entrar"
                  : "Verificar código e entrar"}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-border-subtle pt-4">
          <form action={signOutAction}>
            <button
              type="submit"
              className="press-tactile inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg-primary"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              Terminar sessão
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
