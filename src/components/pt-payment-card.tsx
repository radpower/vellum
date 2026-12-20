"use client";

import * as React from "react";
import { Check, Copy, CreditCard, Landmark, Smartphone } from "lucide-react";
import { formatEurCents } from "@/components/format";
import { useToast } from "@/components/ui/toast-provider";

export interface PtPaymentCardProps {
  iban?: string | null;
  mbway?: string | null;
  entity?: string | null;
  reference?: string | null;
  amountCents?: number;
}

interface CopyFieldRowProps {
  fieldKey: string;
  label: string;
  value: string;
  icon?: React.ReactNode;
  copiedKey: string | null;
  onCopy: (key: string, label: string, value: string) => void;
}

function CopyFieldRow({
  fieldKey,
  label,
  value,
  icon,
  copiedKey,
  onCopy,
}: CopyFieldRowProps) {
  const isCopied = copiedKey === fieldKey;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-elevated px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon ? (
          <span className="text-fg-secondary" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <p className="text-xs font-medium text-fg-muted">{label}</p>
          <p className="tabular-financial truncate font-mono text-sm font-medium text-fg-primary">
            {value}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onCopy(fieldKey, label, value)}
        aria-label={`Copiar ${label}`}
        className="press-tactile inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border-interactive bg-surface px-2.5 text-xs font-medium text-fg-primary transition-colors hover:bg-hover"
      >
        {isCopied ? (
          <>
            <Check className="size-3.5 text-success" aria-hidden="true" />
            <span className="text-success">Copiado</span>
          </>
        ) : (
          <>
            <Copy className="size-3.5 text-fg-secondary" aria-hidden="true" />
            <span>Copiar</span>
          </>
        )}
      </button>
    </div>
  );
}

async function copyTextToClipboard(text: string): Promise<void> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error("Não foi possível copiar o texto.");
  }
}

export function PtPaymentCard({
  iban,
  mbway,
  entity,
  reference,
  amountCents,
}: PtPaymentCardProps) {
  const { showToast } = useToast();
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = React.useCallback(
    async (key: string, label: string, value: string) => {
      try {
        await copyTextToClipboard(value);
        setCopiedKey(key);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, 2000);

        showToast({
          title: `${label} copiado`,
          description: value,
          variant: "success",
        });
      } catch {
        showToast({
          title: "Erro ao copiar",
          description: `Não foi possível copiar ${label.toLowerCase()}. Selecione e copie manualmente.`,
          variant: "danger",
        });
      }
    },
    [showToast]
  );

  const hasMultibanco = Boolean(entity || reference);
  const hasAnyMethod = Boolean(iban || mbway || hasMultibanco);

  if (!hasAnyMethod) {
    return (
      <div className="rounded-lg border border-dashed border-border-subtle bg-canvas/40 px-4 py-3 text-xs text-fg-secondary">
        Dados de pagamento ainda não disponibilizados.
      </div>
    );
  }

  return (
    <section
      aria-label="Dados de pagamento"
      className="rounded-lg border border-border-subtle bg-canvas/60 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-secondary">
          Dados de Pagamento
        </h3>
        {amountCents !== undefined ? (
          <p className="text-xs text-fg-muted">
            Montante:{" "}
            <span className="tabular-financial font-mono text-sm font-semibold text-fg-primary">
              {formatEurCents(amountCents)}
            </span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        {hasMultibanco ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {entity ? (
              <CopyFieldRow
                fieldKey="entity"
                label="Entidade Multibanco"
                value={entity}
                icon={<CreditCard className="size-4" />}
                copiedKey={copiedKey}
                onCopy={handleCopy}
              />
            ) : null}
            {reference ? (
              <CopyFieldRow
                fieldKey="reference"
                label="Referência Multibanco"
                value={reference}
                icon={<CreditCard className="size-4" />}
                copiedKey={copiedKey}
                onCopy={handleCopy}
              />
            ) : null}
          </div>
        ) : null}

        {mbway ? (
          <CopyFieldRow
            fieldKey="mbway"
            label="MB Way"
            value={mbway}
            icon={<Smartphone className="size-4" />}
            copiedKey={copiedKey}
            onCopy={handleCopy}
          />
        ) : null}

        {iban ? (
          <CopyFieldRow
            fieldKey="iban"
            label="IBAN (Transferência SEPA)"
            value={iban}
            icon={<Landmark className="size-4" />}
            copiedKey={copiedKey}
            onCopy={handleCopy}
          />
        ) : null}
      </div>
    </section>
  );
}
