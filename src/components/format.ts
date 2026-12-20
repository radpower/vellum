import type {
  DeliverableStatus,
  InvoiceStatus,
  MilestoneStatus,
  ProjectStatus,
  QuoteStatus,
  VatRegime,
} from "@/lib/supabase/database.types";

export type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "outline";

export interface StatusMeta {
  label: string;
  badgeVariant: BadgeVariant;
}

export interface CommentWithAuthor {
  id: string;
  body: string;
  created_at: string;
  author_name: string;
  author_role: "admin" | "client";
}

const eurFormatter = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const ptDateFormatter = new Intl.DateTimeFormat("pt-PT", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Europe/Lisbon",
});

const ptDateUtcFormatter = new Intl.DateTimeFormat("pt-PT", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

const ptDateTimeFormatter = new Intl.DateTimeFormat("pt-PT", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Lisbon",
});

const ptNumberFormatter = new Intl.NumberFormat("pt-PT", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatEurCents(cents: number): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  return eurFormatter.format(safeCents / 100);
}

export function formatPtDate(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }

  const trimmed = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(date.getTime())) {
      return "—";
    }
    return ptDateUtcFormatter.format(date);
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return ptDateFormatter.format(date);
}

export function formatPtDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return ptDateTimeFormatter.format(date);
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }

  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }

  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${ptNumberFormatter.format(kb)} KB`;
  }

  const mb = kb / 1024;
  if (mb < 1024) {
    return `${ptNumberFormatter.format(mb)} MB`;
  }

  const gb = mb / 1024;
  return `${ptNumberFormatter.format(gb)} GB`;
}

export const VAT_REGIME_LABELS: Record<VatRegime, string> = {
  normal_23: "IVA 23% (Taxa Normal)",
  intermediate_13: "IVA 13% (Taxa Intermédia)",
  reduced_6: "IVA 6% (Taxa Reduzida)",
  exempt_art53: "Isento - Art.º 53.º",
};

export const PROJECT_STATUS_META: Record<ProjectStatus, StatusMeta> = {
  planning: { label: "Planeamento", badgeVariant: "outline" },
  in_progress: { label: "Em Curso", badgeVariant: "default" },
  review: { label: "Revisão", badgeVariant: "warning" },
  completed: { label: "Concluído", badgeVariant: "success" },
  archived: { label: "Arquivado", badgeVariant: "outline" },
};

export const MILESTONE_STATUS_META: Record<MilestoneStatus, StatusMeta> = {
  planning: { label: "Planeamento", badgeVariant: "outline" },
  in_progress: { label: "Em Curso", badgeVariant: "default" },
  review: { label: "Revisão", badgeVariant: "warning" },
  completed: { label: "Concluído", badgeVariant: "success" },
};

export const QUOTE_STATUS_META: Record<QuoteStatus, StatusMeta> = {
  draft: { label: "Rascunho", badgeVariant: "outline" },
  sent: { label: "Aguarda Aprovação", badgeVariant: "warning" },
  approved: { label: "Aprovado", badgeVariant: "success" },
  changes_requested: { label: "Alterações Pedidas", badgeVariant: "danger" },
  expired: { label: "Expirado", badgeVariant: "outline" },
};

export const DELIVERABLE_STATUS_META: Record<DeliverableStatus, StatusMeta> = {
  pending_review: { label: "Em Revisão", badgeVariant: "warning" },
  approved: { label: "Aprovado", badgeVariant: "success" },
  changes_requested: { label: "Alterações Pedidas", badgeVariant: "danger" },
};

export const INVOICE_STATUS_META: Record<InvoiceStatus, StatusMeta> = {
  unpaid: { label: "Por Pagar", badgeVariant: "warning" },
  paid: { label: "Pago", badgeVariant: "success" },
  overdue: { label: "Vencida", badgeVariant: "danger" },
};
