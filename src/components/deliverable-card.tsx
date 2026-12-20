"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  MessageSquare,
  Paperclip,
  Send,
} from "lucide-react";
import type { Database } from "@/lib/supabase/database.types";
import {
  type CommentWithAuthor,
  DELIVERABLE_STATUS_META,
  formatFileSize,
  formatPtDateTime,
} from "@/components/format";
import { ApprovalModal } from "@/components/approval-modal";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";

type DeliverableRow = Database["public"]["Tables"]["deliverables"]["Row"];

export interface DeliverableCardProps {
  deliverable: DeliverableRow;
  comments?: CommentWithAuthor[];
  canRespond?: boolean;
  onDownload?: (
    deliverableId: string
  ) => Promise<{ ok: boolean; url?: string; error?: string }>;
  onRespond?: (
    deliverableId: string,
    decision: "approved" | "changes_requested",
    comment: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddComment?: (
    deliverableId: string,
    body: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

function isSafeDownloadUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith("/");
}

export function DeliverableCard({
  deliverable,
  comments = [],
  canRespond = false,
  onDownload,
  onRespond,
  onAddComment,
}: DeliverableCardProps) {
  const { showToast } = useToast();
  const [modalDecision, setModalDecision] = React.useState<
    "approved" | "changes_requested" | null
  >(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [commentBody, setCommentBody] = React.useState("");
  const [isPostingComment, setIsPostingComment] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const commentInputId = React.useId();

  const statusMeta = DELIVERABLE_STATUS_META[deliverable.status];
  const showActions = Boolean(
    canRespond && deliverable.status === "pending_review" && onRespond
  );
  const canDownload = Boolean(deliverable.file_path && onDownload);

  const handleDownload = async () => {
    if (!onDownload) {
      return;
    }

    setIsDownloading(true);
    setActionError(null);

    try {
      const result = await onDownload(deliverable.id);
      if (!result.ok || !result.url || !isSafeDownloadUrl(result.url)) {
        const message =
          result.error ?? "Não foi possível obter a ligação segura do ficheiro.";
        setActionError(message);
        showToast({
          title: "Erro ao descarregar",
          description: message,
          variant: "danger",
        });
        return;
      }

      window.open(result.url, "_blank", "noopener,noreferrer");
      showToast({
        title: "Transferência iniciada",
        description: deliverable.file_name ?? "Ficheiro do entregável.",
        variant: "success",
      });
    } catch {
      const message = "Ocorreu um erro inesperado ao descarregar o ficheiro.";
      setActionError(message);
      showToast({
        title: "Erro ao descarregar",
        description: message,
        variant: "danger",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleConfirmDecision = async (comment: string) => {
    if (!onRespond || !modalDecision) {
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    try {
      const result = await onRespond(deliverable.id, modalDecision, comment);
      if (!result.ok) {
        const message =
          result.error ?? "Não foi possível registar a resposta ao entregável.";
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
        title: isApproved ? "Entregável aprovado" : "Alterações solicitadas",
        description: `${deliverable.title} (v${deliverable.version}) atualizado.`,
        variant: isApproved ? "success" : "warning",
      });
    } catch {
      const message = "Ocorreu um erro inesperado ao registar a decisão.";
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

  const handleCommentSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!onAddComment) {
      return;
    }

    const trimmed = commentBody.trim();
    if (trimmed.length === 0) {
      setActionError("Escreva um comentário antes de enviar.");
      return;
    }

    setIsPostingComment(true);
    setActionError(null);

    try {
      const result = await onAddComment(deliverable.id, trimmed);
      if (!result.ok) {
        const message =
          result.error ?? "Não foi possível publicar o comentário.";
        setActionError(message);
        showToast({
          title: "Erro ao comentar",
          description: message,
          variant: "danger",
        });
        return;
      }

      setCommentBody("");
      showToast({
        title: "Comentário adicionado",
        variant: "success",
      });
    } catch {
      const message = "Ocorreu um erro inesperado ao publicar o comentário.";
      setActionError(message);
      showToast({
        title: "Erro ao comentar",
        description: message,
        variant: "danger",
      });
    } finally {
      setIsPostingComment(false);
    }
  };

  return (
    <article className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold tracking-tight text-fg-primary">
              {deliverable.title}
            </h3>
            <span className="tabular-financial rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-xs text-fg-muted">
              v{deliverable.version}
            </span>
          </div>
          {deliverable.description ? (
            <p className="mt-1.5 text-sm leading-relaxed text-fg-secondary">
              {deliverable.description}
            </p>
          ) : null}
        </div>

        <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
      </div>

      {deliverable.approved_at ? (
        <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-success/25 bg-[var(--status-success-bg)] px-3 py-1.5 text-xs text-success">
          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Aprovado em{" "}
            <time
              dateTime={deliverable.approved_at}
              className="tabular-financial font-mono"
            >
              {formatPtDateTime(deliverable.approved_at)}
            </time>
          </span>
        </div>
      ) : null}

      {deliverable.file_name || deliverable.file_path ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-elevated px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Paperclip
              className="size-4 shrink-0 text-fg-secondary"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg-primary">
                {deliverable.file_name ?? "Ficheiro anexado"}
              </p>
              <p className="tabular-financial font-mono text-xs text-fg-muted">
                {formatFileSize(deliverable.file_size_bytes)}
              </p>
            </div>
          </div>

          {canDownload ? (
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="press-tactile inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border-interactive bg-surface px-3 text-xs font-medium text-fg-primary transition-colors hover:bg-hover disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-3.5" aria-hidden="true" />
              )}
              <span>Descarregar</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {comments.length > 0 || onAddComment ? (
        <div className="mt-5 border-t border-border-subtle pt-4">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-secondary">
            <MessageSquare className="size-3.5" aria-hidden="true" />
            <span>Comentários ({comments.length})</span>
          </h4>

          {comments.length > 0 ? (
            <ul
              aria-label="Comentários do entregável"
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
          ) : (
            <p className="mt-2 text-xs text-fg-muted">
              Ainda não existem comentários neste entregável.
            </p>
          )}

          {onAddComment ? (
            <form
              onSubmit={handleCommentSubmit}
              className="mt-3 flex flex-col gap-2"
            >
              <label htmlFor={commentInputId} className="sr-only">
                Adicionar comentário ao entregável {deliverable.title}
              </label>
              <textarea
                id={commentInputId}
                rows={2}
                value={commentBody}
                disabled={isPostingComment}
                onChange={(event) => {
                  setCommentBody(event.target.value);
                  if (actionError) {
                    setActionError(null);
                  }
                }}
                placeholder="Escreva um comentário ou observação sobre este entregável..."
                className="w-full resize-y rounded-lg border border-border-interactive bg-elevated px-3 py-2 text-xs text-fg-primary placeholder:text-fg-muted transition-colors disabled:opacity-60"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPostingComment}
                  className="press-tactile inline-flex h-8 items-center gap-1.5 rounded-md border border-border-interactive bg-surface px-3 text-xs font-medium text-fg-primary transition-colors hover:bg-hover disabled:opacity-60"
                >
                  {isPostingComment ? (
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Send className="size-3.5" aria-hidden="true" />
                  )}
                  <span>Enviar Comentário</span>
                </button>
              </div>
            </form>
          ) : null}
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
          entityLabel="Entregável"
          entityTitle={deliverable.title}
          version={deliverable.version}
          decision={modalDecision ?? "approved"}
          isSubmitting={isSubmitting}
          onConfirm={handleConfirmDecision}
        />
      ) : null}
    </article>
  );
}
