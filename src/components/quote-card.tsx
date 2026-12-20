"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  MessageSquare,
} from "lucide-react";
import type { Database, QuoteLineItem } from "@/lib/supabase/database.types";
import {
  type CommentWithAuthor,
  formatEurCents,
  formatPtDate,
  formatPtDateTime,
  QUOTE_STATUS_META,
  VAT_REGIME_LABELS,
} from "@/components/format";
import { ApprovalModal } from "@/components/approval-modal";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";

type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];

export interface QuoteCardProps {
  quote: QuoteRow;
  comments?: CommentWithAuthor[];
  canRespond?: boolean;
  onRespond?: (
    quoteId: string,
    decision: "approved" | "changes_requested",
    comment: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

function parseLineItems(raw: QuoteRow["line_items"]): QuoteLineItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const parsed: QuoteLineItem[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      typeof item.description === "string" &&
      typeof item.quantity === "number" &&
      typeof item.unit_price_cents === "number"
    ) {
      parsed.push({
        description: item.description,
        quantity: item.quantity,
        unit_price_cents: item.unit_price_cents,
      });
    }
  }
  return parsed;
}

const qtyFormatter = new Intl.NumberFormat("pt-PT", {
  maximumFractionDigits: 2,
});

export function QuoteCard({
  quote,
  comments = [],
  canRespond = false,
  onRespond,
}: QuoteCardProps) {
  const { showToast } = useToast();
  const [modalDecision, setModalDecision] = React.useState<
    "approved" | "changes_requested" | null
  >(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const statusMeta = QUOTE_STATUS_META[quote.status];
  const lineItems = parseLineItems(quote.line_items);
  const showActions = Boolean(canRespond && quote.status === "sent" && onRespond);

  const handleConfirmDecision = async (comment: string) => {
    if (!onRespond || !modalDecision) {
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    try {
      const result = await onRespond(quote.id, modalDecision, comment);
      if (!result.ok) {
        const message =
          result.error ?? "Não foi possível registar a resposta ao orçamento.";
        setActionError(message);
        showToast({
          title: "Erro ao registar resposta",
          description: message,
          variant: "danger",
        });
        return;
      }

      const isApproved = modalDecision === "approved";
      setModalDecision(null);
      showToast({
        title: isApproved ? "Orçamento aprovado" : "Alterações solicitadas",
        description: `${quote.quote_number} (v${quote.version}) registado com sucesso.`,
        variant: isApproved ? "success" : "warning",
      });
    } catch {
      const message =
        "Ocorreu um erro inesperado ao comunicar com o servidor.";
      setActionError(message);
      showToast({
        title: "Erro inesperado",
        description: message,
        variant: "danger",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <article className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FileText
              className="size-4 shrink-0 text-fg-secondary"
              aria-hidden="true"
            />
            <span className="tabular-financial font-mono text-xs font-medium text-fg-secondary">
              {quote.quote_number}
            </span>
            <span className="tabular-financial rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-xs text-fg-muted">
              v{quote.version}
            </span>
            <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
          </div>
          <h3 className="mt-2 text-base font-semibold tracking-tight text-fg-primary">
            {quote.title}
          </h3>
          {quote.description ? (
            <p className="mt-1 text-sm leading-relaxed text-fg-secondary">
              {quote.description}
            </p>
          ) : null}
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs text-fg-muted">Total do Orçamento</p>
          <p className="tabular-financial font-mono text-lg font-semibold text-fg-primary">
            {formatEurCents(quote.total_cents)}
          </p>
          <p className="mt-0.5 text-xs text-fg-muted">
            Válido até{" "}
            <time
              dateTime={quote.valid_until}
              className="tabular-financial font-mono text-fg-secondary"
            >
              {formatPtDate(quote.valid_until)}
            </time>
          </p>
        </div>
      </div>

      {quote.approved_at ? (
        <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-success/25 bg-[var(--status-success-bg)] px-3 py-1.5 text-xs text-success">
          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Aprovado em{" "}
            <time
              dateTime={quote.approved_at}
              className="tabular-financial font-mono"
            >
              {formatPtDateTime(quote.approved_at)}
            </time>
          </span>
        </div>
      ) : null}

      <div className="mt-5 overflow-x-auto rounded-lg border border-border-subtle">
        <table className="w-full min-w-[460px] border-collapse text-left text-sm">
          <caption className="sr-only">
            Linhas do orçamento {quote.quote_number}
          </caption>
          <thead className="border-b border-border-subtle bg-elevated text-xs font-medium text-fg-secondary">
            <tr>
              <th scope="col" className="px-3.5 py-2.5">
                Descrição
              </th>
              <th scope="col" className="px-3.5 py-2.5 text-right">
                Qtd.
              </th>
              <th scope="col" className="px-3.5 py-2.5 text-right">
                Preço Unit.
              </th>
              <th scope="col" className="px-3.5 py-2.5 text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle bg-surface">
            {lineItems.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-3.5 py-4 text-center text-xs text-fg-muted"
                >
                  Sem linhas descritivas neste orçamento.
                </td>
              </tr>
            ) : (
              lineItems.map((item, idx) => {
                const lineTotalCents = Math.round(
                  item.quantity * item.unit_price_cents
                );
                return (
                  <tr key={`${idx}-${item.description}`}>
                    <td className="px-3.5 py-2.5 text-fg-primary">
                      {item.description}
                    </td>
                    <td className="tabular-financial px-3.5 py-2.5 text-right font-mono text-fg-secondary">
                      {qtyFormatter.format(item.quantity)}
                    </td>
                    <td className="tabular-financial px-3.5 py-2.5 text-right font-mono text-fg-secondary">
                      {formatEurCents(item.unit_price_cents)}
                    </td>
                    <td className="tabular-financial px-3.5 py-2.5 text-right font-mono text-fg-primary">
                      {formatEurCents(lineTotalCents)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <dl className="mt-4 ml-auto grid max-w-xs gap-1.5 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-fg-secondary">Subtotal</dt>
          <dd className="tabular-financial font-mono text-fg-primary">
            {formatEurCents(quote.subtotal_cents)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-fg-secondary">
            {VAT_REGIME_LABELS[quote.vat_regime]}
          </dt>
          <dd className="tabular-financial font-mono text-fg-primary">
            {formatEurCents(quote.vat_cents)}
          </dd>
        </div>
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-border-subtle pt-2 font-semibold">
          <dt className="text-fg-primary">Total</dt>
          <dd className="tabular-financial font-mono text-base text-fg-primary">
            {formatEurCents(quote.total_cents)}
          </dd>
        </div>
      </dl>

      {quote.vat_regime === "exempt_art53" ? (
        <p className="mt-3 text-xs text-fg-muted">
          Isento de IVA nos termos do artigo 53.º do CIVA.
        </p>
      ) : null}

      {comments.length > 0 ? (
        <div className="mt-5 border-t border-border-subtle pt-4">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-secondary">
            <MessageSquare className="size-3.5" aria-hidden="true" />
            <span>Comentários ({comments.length})</span>
          </h4>
          <ul
            aria-label="Comentários do orçamento"
            className="mt-3 flex flex-col gap-2.5"
          >
            {comments.map((comment) => (
              <li
                key={comment.id}
                className="rounded-lg border border-border-subtle bg-elevated px-3.5 py-2.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-fg-primary">
                    {comment.author_name}{" "}
                    <span className="text-fg-muted">
                      ({comment.author_role === "admin" ? "Equipa" : "Cliente"})
                    </span>
                  </span>
                  <time
                    dateTime={comment.created_at}
                    className="tabular-financial font-mono text-fg-muted"
                  >
                    {formatPtDateTime(comment.created_at)}
                  </time>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-fg-secondary">
                  {comment.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {actionError ? (
        <p
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg border border-danger/30 bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-danger"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </p>
      ) : null}

      {showActions ? (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={() => setModalDecision("changes_requested")}
            className="press-tactile inline-flex h-9 items-center justify-center rounded-lg border border-border-interactive bg-surface px-4 text-sm font-medium text-fg-primary transition-colors hover:bg-hover"
          >
            Pedir Alterações
          </button>
          <button
            type="button"
            onClick={() => setModalDecision("approved")}
            className="press-tactile inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>Aprovar</span>
          </button>
        </div>
      ) : null}

      {showActions ? (
        <ApprovalModal
          open={modalDecision !== null}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setModalDecision(null);
            }
          }}
          entityLabel="Orçamento"
          entityTitle={`${quote.quote_number} — ${quote.title}`}
          version={quote.version}
          decision={modalDecision ?? "approved"}
          isSubmitting={isSubmitting}
          onConfirm={handleConfirmDecision}
        />
      ) : null}
    </article>
  );
}
