"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { Database } from "@/lib/supabase/database.types";
import { updateClientProfileAction } from "@/actions/client-portal";
import {
  exportMyDataAction,
  requestAccountDeletionAction,
} from "@/actions/gdpr";
import { clientProfileUpdateSchema } from "@/lib/validators";
import { formatPtDateTime } from "@/components/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

interface PrivacyClientProps {
  profile: ProfileRow;
}

export function PrivacyClient({ profile }: PrivacyClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [fullName, setFullName] = React.useState(profile.full_name ?? "");
  const [companyName, setCompanyName] = React.useState(
    profile.company_name ?? ""
  );
  const [nif, setNif] = React.useState(profile.nif ?? "");
  const [postalCode, setPostalCode] = React.useState(profile.postal_code ?? "");
  const [fiscalAddress, setFiscalAddress] = React.useState(
    profile.fiscal_address ?? ""
  );
  const [city, setCity] = React.useState(profile.city ?? "");
  const [phone, setPhone] = React.useState(profile.phone ?? "");

  const [profileError, setProfileError] = React.useState<string | null>(null);
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [exporting, setExporting] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const [lastExportAt, setLastExportAt] = React.useState<string | null>(
    profile.last_gdpr_export_at
  );

  const [deletionOpen, setDeletionOpen] = React.useState(false);
  const [deletionReason, setDeletionReason] = React.useState("");
  const [requestingDeletion, setRequestingDeletion] = React.useState(false);
  const [deletionRequestedAt, setDeletionRequestedAt] = React.useState<
    string | null
  >(profile.deletion_requested_at);

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);

    const payload = {
      full_name: fullName,
      company_name: companyName.trim() ? companyName : null,
      nif,
      postal_code: postalCode,
      fiscal_address: fiscalAddress,
      city,
      phone: phone.trim() ? phone : null,
    };

    const clientCheck = clientProfileUpdateSchema.safeParse(payload);
    if (!clientCheck.success) {
      setProfileError(
        clientCheck.error.issues[0]?.message ??
          "Verifique os dados fiscais introduzidos."
      );
      return;
    }

    setSavingProfile(true);
    try {
      const result = await updateClientProfileAction(payload);
      if (!result.ok) {
        setProfileError(
          result.error ?? "Não foi possível guardar os dados fiscais."
        );
        return;
      }

      showToast({
        title: "Dados fiscais atualizados",
        description: "O seu perfil foi guardado e registado em auditoria.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleExportData() {
    setExportError(null);
    setExporting(true);

    try {
      const result = await exportMyDataAction();
      if (!result.ok || !result.jsonPayload) {
        const message =
          result.error ?? "Não foi possível exportar os seus dados RGPD.";
        setExportError(message);
        showToast({
          title: "Exportação indisponível",
          description: message,
          variant: "warning",
        });
        return;
      }

      setLastExportAt(result.exportedAt ?? new Date().toISOString());

      const blob = new Blob([result.jsonPayload], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const dateStamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `vellum-dados-rgpd-${dateStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      showToast({
        title: "Dados exportados (JSON)",
        description: "O ficheiro RGPD foi transferido com sucesso.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmDeletion() {
    setRequestingDeletion(true);
    try {
      const result = await requestAccountDeletionAction(deletionReason);
      if (!result.ok) {
        showToast({
          title: "Erro ao pedir eliminação",
          description:
            result.error ?? "Não foi possível registar o pedido de eliminação.",
          variant: "danger",
        });
        return;
      }

      setDeletionRequestedAt(result.requestedAt ?? new Date().toISOString());
      setDeletionOpen(false);
      setDeletionReason("");
      showToast({
        title: "Pedido de eliminação registado",
        description:
          "A equipa irá processar o pedido de acordo com as obrigações legais e fiscais.",
        variant: "warning",
      });
      router.refresh();
    } finally {
      setRequestingDeletion(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/portal"
            className="press-tactile inline-flex items-center gap-2 text-xs font-medium text-fg-secondary transition-colors hover:text-fg-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar ao Portal
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <ShieldCheck className="size-4 text-success" aria-hidden="true" />
            RGPD &amp; Dados Fiscais PT
          </span>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6"
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg-primary">
            Privacidade &amp; Dados Fiscais
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Atualize os seus dados de faturação portugueses (NIF e Código
            Postal) e exerça os seus direitos ao abrigo do RGPD.
          </p>
        </div>

        <section
          aria-labelledby="fiscal-heading"
          className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-5 sm:p-6"
        >
          <h2
            id="fiscal-heading"
            className="text-base font-semibold tracking-tight text-fg-primary"
          >
            Perfil Fiscal (Portugal)
          </h2>
          <p className="mt-1 text-xs text-fg-secondary">
            O NIF é validado matematicamente através do algoritmo módulo 11 e o
            código postal segue o formato <span className="font-mono">XXXX-XXX</span>.
          </p>

          <form
            onSubmit={handleSaveProfile}
            className="mt-5 grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <div>
              <label
                htmlFor="full_name"
                className="block text-xs font-medium text-fg-secondary"
              >
                Nome completo *
              </label>
              <input
                id="full_name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-sm text-fg-primary focus:border-ring focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="company_name"
                className="block text-xs font-medium text-fg-secondary"
              >
                Empresa / Denominação social
              </label>
              <input
                id="company_name"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-sm text-fg-primary focus:border-ring focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="nif"
                className="block text-xs font-medium text-fg-secondary"
              >
                NIF (9 dígitos) *
              </label>
              <input
                id="nif"
                type="text"
                inputMode="numeric"
                maxLength={11}
                required
                value={nif}
                onChange={(e) => setNif(e.target.value)}
                placeholder="123456789"
                className="tabular-financial mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="postal_code"
                className="block text-xs font-medium text-fg-secondary"
              >
                Código Postal (XXXX-XXX) *
              </label>
              <input
                id="postal_code"
                type="text"
                maxLength={8}
                required
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="1200-109"
                className="tabular-financial mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="fiscal_address"
                className="block text-xs font-medium text-fg-secondary"
              >
                Morada fiscal *
              </label>
              <input
                id="fiscal_address"
                type="text"
                required
                value={fiscalAddress}
                onChange={(e) => setFiscalAddress(e.target.value)}
                placeholder="Rua da Prata, n.º 100, 2.º Esq."
                className="mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="city"
                className="block text-xs font-medium text-fg-secondary"
              >
                Localidade *
              </label>
              <input
                id="city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lisboa"
                className="mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-xs font-medium text-fg-secondary"
              >
                Telefone / Telemóvel
              </label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+351 912 345 678"
                className="tabular-financial mt-1.5 h-10 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
              />
            </div>

            {profileError ? (
              <p
                role="alert"
                className="rounded-lg border border-danger/30 bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-danger sm:col-span-2"
              >
                {profileError}
              </p>
            ) : null}

            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="press-tactile inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                <span>Guardar dados fiscais</span>
              </button>
            </div>
          </form>
        </section>

        <section
          aria-labelledby="gdpr-heading"
          className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-5 sm:p-6"
        >
          <h2
            id="gdpr-heading"
            className="text-base font-semibold tracking-tight text-fg-primary"
          >
            Direitos RGPD
          </h2>

          <div className="mt-4 divide-y divide-border-subtle">
            <div className="flex flex-col justify-between gap-4 pb-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-medium text-fg-primary">
                  Portabilidade de dados (Art.º 20.º)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-fg-secondary">
                  Transfira uma cópia completa dos seus dados (perfil, projetos,
                  marcos, orçamentos publicados, entregáveis, comentários,
                  faturas e registos de auditoria) em formato JSON. Limitado a
                  uma exportação por hora.
                </p>
                {lastExportAt ? (
                  <p className="mt-1.5 text-xs text-fg-muted">
                    Última exportação:{" "}
                    <time
                      dateTime={lastExportAt}
                      className="tabular-financial font-mono text-fg-secondary"
                    >
                      {formatPtDateTime(lastExportAt)}
                    </time>
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleExportData}
                disabled={exporting}
                className="press-tactile inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border-interactive bg-elevated px-4 text-xs font-medium text-fg-primary transition-colors hover:bg-hover disabled:opacity-60"
              >
                {exporting ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="size-3.5" aria-hidden="true" />
                )}
                <span>Exportar os meus dados (JSON)</span>
              </button>
            </div>

            {exportError ? (
              <p
                role="alert"
                className="my-3 rounded-lg border border-warning/30 bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-warning"
              >
                {exportError}
              </p>
            ) : null}

            <div className="flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-medium text-fg-primary">
                  Eliminação de conta (Art.º 17.º)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-fg-secondary">
                  Submeta um pedido formal de eliminação da conta. Documentos
                  sujeitos a arquivo legal/fiscal obrigatório pela AT podem ser
                  mantidos pelo período previsto na lei.
                </p>
                {deletionRequestedAt ? (
                  <p className="mt-1.5 text-xs text-warning">
                    Pedido registado em{" "}
                    <time
                      dateTime={deletionRequestedAt}
                      className="tabular-financial font-mono"
                    >
                      {formatPtDateTime(deletionRequestedAt)}
                    </time>
                    .
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setDeletionOpen(true)}
                disabled={Boolean(deletionRequestedAt)}
                className="press-tactile inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-danger/35 bg-[var(--status-danger-bg)] px-4 text-xs font-medium text-danger transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>
                  {deletionRequestedAt
                    ? "Pedido submetido"
                    : "Pedir eliminação de conta"}
                </span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <Dialog open={deletionOpen} onOpenChange={setDeletionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar pedido de eliminação de conta</DialogTitle>
            <DialogDescription>
              Esta ação regista um pedido formal no registo de auditoria
              imutável e notifica o administrador. Os registos fiscais sujeitos
              a obrigação legal de arquivo serão preservados pelo prazo legal.
            </DialogDescription>
          </DialogHeader>

          <div>
            <label
              htmlFor="deletion-reason"
              className="block text-xs font-medium text-fg-secondary"
            >
              Motivo (opcional)
            </label>
            <textarea
              id="deletion-reason"
              rows={3}
              maxLength={1000}
              value={deletionReason}
              onChange={(e) => setDeletionReason(e.target.value)}
              placeholder="Indique o motivo do pedido, se desejar..."
              className="mt-1.5 w-full rounded-lg border border-border-interactive bg-canvas px-3 py-2 text-sm text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
            />
          </div>

          <DialogFooter>
            <button
              type="button"
              disabled={requestingDeletion}
              onClick={() => setDeletionOpen(false)}
              className="press-tactile inline-flex h-9 items-center justify-center rounded-lg border border-border-subtle bg-elevated px-4 text-xs font-medium text-fg-secondary hover:bg-hover hover:text-fg-primary"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={requestingDeletion}
              onClick={handleConfirmDeletion}
              className="press-tactile inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-danger/40 bg-[var(--status-danger-bg)] px-4 text-xs font-semibold text-danger hover:opacity-90 disabled:opacity-60"
            >
              {requestingDeletion ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Confirmar pedido</span>
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
