"use client";

import * as React from "react";
import { AlertCircle, Download, FileCheck2, Loader2 } from "lucide-react";
import type { Database } from "@/lib/supabase/database.types";
import {
  formatEurCents,
  formatPtDate,
  INVOICE_STATUS_META,
  VAT_REGIME_LABELS,
} from "@/components/format";
import { PtPaymentCard } from "@/components/pt-payment-card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";

type InvoiceRow = Database["public"]["Tables"]["invoices"]["Row"];

export interface InvoiceVaultCardProps {
  invoice: InvoiceRow;
  onDownload?: (
    invoiceId: string
  ) => Promise<{ ok: boolean; url?: string; error?: string }>;
}

function isSafeDownloadUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith("/");
}

export function InvoiceVaultCard({
  invoice,
  onDownload,
}: InvoiceVaultCardProps) {
  const { showToast } = useToast();
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);

  const statusMeta = INVOICE_STATUS_META[invoice.status];
  const isUnpaid = invoice.status !== "paid";

  const handleDownload = async () => {
    if (!onDownload) {
      return;
    }

    setIsDownloading(true);
    setDownloadError(null);

    try {
      const result = await onDownload(invoice.id);
      if (!result.ok || !result.url || !isSafeDownloadUrl(result.url)) {
        const message =
          result.error ?? "Não foi possível obter o PDF seguro da fatura.";
        setDownloadError(message);
        showToast({
          title: "Erro ao descarregar fatura",
          description: message,
          variant: "danger",
        });
        return;
      }

      window.open(result.url, "_blank", "noopener,noreferrer");
      showToast({
        title: "Fatura disponível",
        description: `${invoice.invoice_number} aberta em novo separador.`,
        variant: "success",
      });
    } catch {
      const message = "Ocorreu um erro inesperado ao descarregar o PDF.";
      setDownloadError(message);
      showToast({
        title: "Erro ao descarregar fatura",
        description: message,
        variant: "danger",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <article className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FileCheck2
              className="size-4 shrink-0 text-fg-secondary"
              aria-hidden="true"
            />
            <h3 className="tabular-financial font-mono text-sm font-semibold text-fg-primary">
              {invoice.invoice_number}
            </h3>
            <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
          </div>
          {invoice.description ? (
            <p className="mt-1.5 text-sm leading-relaxed text-fg-secondary">
              {invoice.description}
            </p>
          ) : null}
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs text-fg-muted">Montante</p>
          <p className="tabular-financial font-mono text-lg font-semibold text-fg-primary">
            {formatEurCents(invoice.amount_cents)}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border-subtle pt-4 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-fg-muted">Data de Emissão</dt>
          <dd className="mt-0.5">
            <time
              dateTime={invoice.issue_date}
              className="tabular-financial font-mono font-medium text-fg-primary"
            >
              {formatPtDate(invoice.issue_date)}
            </time>
          </dd>
        </div>

        <div>
          <dt className="text-fg-muted">Data de Vencimento</dt>
          <dd className="mt-0.5">
            <time
              dateTime={invoice.due_date}
              className="tabular-financial font-mono font-medium text-fg-primary"
            >
              {formatPtDate(invoice.due_date)}
            </time>
          </dd>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <dt className="text-fg-muted">Regime de IVA</dt>
          <dd className="mt-0.5 font-medium text-fg-primary">
            {VAT_REGIME_LABELS[invoice.vat_regime]}
          </dd>
        </div>

        {invoice.paid_at ? (
          <div className="col-span-2 sm:col-span-3">
            <dt className="text-fg-muted">Data de Pagamento</dt>
            <dd className="mt-0.5">
              <time
                dateTime={invoice.paid_at}
                className="tabular-financial font-mono font-medium text-success"
              >
                {formatPtDate(invoice.paid_at)}
              </time>
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="truncate text-xs text-fg-muted">
          Ficheiro:{" "}
          <span className="font-mono text-fg-secondary">
            {invoice.pdf_file_name}
          </span>
        </p>

        {onDownload ? (
          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="press-tactile inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border-interactive bg-elevated px-3.5 text-xs font-medium text-fg-primary transition-colors hover:bg-hover disabled:opacity-60"
          >
            {isDownloading ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-3.5" aria-hidden="true" />
            )}
            <span>Descarregar PDF</span>
          </button>
        ) : null}
      </div>

      {downloadError ? (
        <p
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-lg border border-danger/30 bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-danger"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{downloadError}</span>
        </p>
      ) : null}

      {isUnpaid ? (
        <div className="mt-4">
          <PtPaymentCard
            iban={invoice.payment_iban}
            mbway={invoice.payment_mbway}
            entity={invoice.payment_entity}
            reference={invoice.payment_reference}
            amountCents={invoice.amount_cents}
          />
        </div>
      ) : null}
    </article>
  );
}
