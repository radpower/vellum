"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ApprovalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityLabel: string;
  entityTitle: string;
  version: number;
  decision: "approved" | "changes_requested";
  isSubmitting?: boolean;
  onConfirm: (comment: string) => Promise<void> | void;
}

interface ApprovalFormInnerProps {
  entityLabel: string;
  entityTitle: string;
  version: number;
  decision: "approved" | "changes_requested";
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: (comment: string) => Promise<void> | void;
}

function ApprovalFormInner({
  entityLabel,
  entityTitle,
  version,
  decision,
  isSubmitting,
  onCancel,
  onConfirm,
}: ApprovalFormInnerProps) {
  const [comment, setComment] = React.useState("");
  const [validationError, setValidationError] = React.useState<string | null>(
    null
  );
  const textareaId = React.useId();
  const errorId = React.useId();
  const isApproval = decision === "approved";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = comment.trim();

    if (!isApproval && trimmed.length === 0) {
      setValidationError(
        "Indique as alterações pretendidas antes de enviar o pedido."
      );
      return;
    }

    setValidationError(null);
    await onConfirm(trimmed);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>
          {isApproval
            ? `Aprovar ${entityLabel}`
            : `Pedir Alterações — ${entityLabel}`}
        </DialogTitle>
        <DialogDescription>
          <span className="font-medium text-fg-primary">{entityTitle}</span>{" "}
          <span className="tabular-financial font-mono text-xs text-fg-muted">
            (v{version})
          </span>
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={textareaId}
          className="text-xs font-medium text-fg-primary"
        >
          {isApproval
            ? "Nota ou comentário (opcional)"
            : "Descreva as alterações pretendidas (obrigatório)"}
        </label>
        <textarea
          id={textareaId}
          name="comment"
          rows={4}
          value={comment}
          disabled={isSubmitting}
          aria-invalid={validationError ? "true" : undefined}
          aria-describedby={validationError ? errorId : undefined}
          onChange={(event) => {
            setComment(event.target.value);
            if (validationError) {
              setValidationError(null);
            }
          }}
          placeholder={
            isApproval
              ? "Pode deixar uma observação adicional para o registo de aprovação..."
              : "Ex.: Ajustar o prazo da fase 2 e atualizar o texto da secção principal..."
          }
          className="w-full resize-y rounded-lg border border-border-interactive bg-elevated px-3 py-2 text-sm text-fg-primary placeholder:text-fg-muted transition-colors disabled:opacity-60"
        />
        {validationError ? (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-1.5 text-xs text-danger"
          >
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </p>
        ) : null}
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-border-subtle bg-canvas/70 px-3.5 py-3 text-xs leading-relaxed text-fg-secondary">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-success"
          aria-hidden="true"
        />
        <p>
          Esta ação será registada de forma imutável com o seu NIF, utilizador,
          versão e data/hora.
        </p>
      </div>

      <DialogFooter>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="press-tactile inline-flex h-9 items-center justify-center rounded-lg border border-border-interactive bg-surface px-4 text-sm font-medium text-fg-primary transition-colors hover:bg-hover disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className={cn(
            "press-tactile inline-flex h-9 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors disabled:opacity-60",
            isApproval
              ? "border-transparent bg-accent text-accent-fg hover:opacity-90"
              : "border-warning/35 bg-[var(--status-warning-bg)] text-warning hover:border-warning/60"
          )}
        >
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : isApproval ? (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          ) : (
            <AlertCircle className="size-4" aria-hidden="true" />
          )}
          <span>
            {isApproval
              ? "Confirmar Aprovação"
              : "Enviar Pedido de Alterações"}
          </span>
        </button>
      </DialogFooter>
    </form>
  );
}

export function ApprovalModal({
  open,
  onOpenChange,
  entityLabel,
  entityTitle,
  version,
  decision,
  isSubmitting = false,
  onConfirm,
}: ApprovalModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) {
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent showCloseButton={!isSubmitting}>
        <ApprovalFormInner
          key={`${String(open)}-${decision}-${entityTitle}-${version}`}
          entityLabel={entityLabel}
          entityTitle={entityTitle}
          version={version}
          decision={decision}
          isSubmitting={isSubmitting}
          onCancel={() => onOpenChange(false)}
          onConfirm={onConfirm}
        />
      </DialogContent>
    </Dialog>
  );
}
