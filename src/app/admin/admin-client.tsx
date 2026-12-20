"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FileCheck2,
  FileText,
  FolderPlus,
  History,
  Loader2,
  LogOut,
  Milestone,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  Database,
  InvoiceStatus,
  MilestoneStatus,
  VatRegime,
} from "@/lib/supabase/database.types";
import { signOutAction } from "@/actions/auth";
import {
  createProjectAction,
  createQuoteAction,
  updateInvoiceStatusAction,
  updateMilestoneStatusAction,
  uploadDeliverableAction,
  uploadInvoiceAction,
} from "@/actions/admin";
import {
  getDeliverableDownloadUrlAction,
  getInvoiceDownloadUrlAction,
} from "@/actions/client-portal";
import { calculateQuoteTotals, VAT_REGIMES } from "@/lib/validators";
import {
  DELIVERABLE_STATUS_META,
  formatEurCents,
  formatFileSize,
  formatPtDate,
  formatPtDateTime,
  INVOICE_STATUS_META,
  MILESTONE_STATUS_META,
  PROJECT_STATUS_META,
  QUOTE_STATUS_META,
  VAT_REGIME_LABELS,
} from "@/components/format";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
type MilestoneRow = Database["public"]["Tables"]["milestones"]["Row"];
type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
type DeliverableRow = Database["public"]["Tables"]["deliverables"]["Row"];
type InvoiceRow = Database["public"]["Tables"]["invoices"]["Row"];
type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];

interface AdminDashboardClientProps {
  adminEmail: string;
  clients: ProfileRow[];
  projects: ProjectRow[];
  milestones: MilestoneRow[];
  quotes: QuoteRow[];
  deliverables: DeliverableRow[];
  invoices: InvoiceRow[];
  auditLogs: AuditLogRow[];
}

type AdminTab =
  | "projects"
  | "quotes"
  | "deliverables"
  | "invoices"
  | "audit";

interface QuoteDraftLine {
  description: string;
  quantity: string;
  unitPriceEuros: string;
}

export function AdminDashboardClient({
  adminEmail,
  clients,
  projects,
  milestones,
  quotes,
  deliverables,
  invoices,
  auditLogs,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = React.useState<AdminTab>("projects");

  // Project creation
  const [creatingProject, setCreatingProject] = React.useState(false);

  // Quote creation with live VAT preview
  const [quoteProjectId, setQuoteProjectId] = React.useState(
    projects[0]?.id ?? ""
  );
  const [quoteNumber, setQuoteNumber] = React.useState("");
  const [quoteTitle, setQuoteTitle] = React.useState("");
  const [quoteDescription, setQuoteDescription] = React.useState("");
  const [quoteValidUntil, setQuoteValidUntil] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [quoteVatRegime, setQuoteVatRegime] =
    React.useState<VatRegime>("normal_23");
  const [quoteLines, setQuoteLines] = React.useState<QuoteDraftLine[]>([
    { description: "", quantity: "1", unitPriceEuros: "500" },
  ]);
  const [creatingQuote, setCreatingQuote] = React.useState(false);

  // Upload states
  const [uploadingInvoice, setUploadingInvoice] = React.useState(false);
  const [uploadingDeliverable, setUploadingDeliverable] = React.useState(false);

  const clientMap = React.useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );
  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const previewTotals = React.useMemo(() => {
    const parsedLines = quoteLines.map((line) => {
      const qty = Number(line.quantity.replace(",", "."));
      const unitEuros = Number(line.unitPriceEuros.replace(",", "."));
      return {
        quantity: Number.isFinite(qty) && qty > 0 ? qty : 0,
        unit_price_cents:
          Number.isFinite(unitEuros) && unitEuros >= 0
            ? Math.round(unitEuros * 100)
            : 0,
      };
    });
    return calculateQuoteTotals(parsedLines, quoteVatRegime);
  }, [quoteLines, quoteVatRegime]);

  async function handleCreateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setCreatingProject(true);
    try {
      const result = await createProjectAction(new FormData(form));
      if (!result.ok) {
        showToast({
          title: "Erro ao criar projeto",
          description: result.error,
          variant: "danger",
        });
        return;
      }
      form.reset();
      showToast({
        title: "Projeto criado",
        description: "Os 4 marcos iniciais foram adicionados automaticamente.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setCreatingProject(false);
    }
  }

  async function handleMilestoneStatusChange(
    milestoneId: string,
    status: MilestoneStatus
  ) {
    const result = await updateMilestoneStatusAction(milestoneId, status);
    if (!result.ok) {
      showToast({
        title: "Erro ao atualizar marco",
        description: result.error,
        variant: "danger",
      });
      return;
    }
    showToast({
      title: "Marco atualizado",
      description: `Estado alterado para ${MILESTONE_STATUS_META[status].label}.`,
      variant: "success",
    });
    router.refresh();
  }

  async function handleCreateQuote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingQuote(true);
    try {
      const payload = {
        project_id: quoteProjectId,
        quote_number: quoteNumber,
        title: quoteTitle,
        description: quoteDescription || undefined,
        valid_until: quoteValidUntil,
        vat_regime: quoteVatRegime,
        line_items: quoteLines.map((line) => ({
          description: line.description.trim(),
          quantity: Number(line.quantity.replace(",", ".")),
          unit_price_cents: Math.round(
            Number(line.unitPriceEuros.replace(",", ".")) * 100
          ),
        })),
      };

      const result = await createQuoteAction(payload);
      if (!result.ok) {
        showToast({
          title: "Erro ao criar orçamento",
          description: result.error,
          variant: "danger",
        });
        return;
      }

      setQuoteNumber("");
      setQuoteTitle("");
      setQuoteDescription("");
      setQuoteLines([{ description: "", quantity: "1", unitPriceEuros: "500" }]);
      showToast({
        title: "Orçamento publicado",
        description: "Totais e IVA PT calculados e validados no servidor.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setCreatingQuote(false);
    }
  }

  async function handleUploadInvoice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setUploadingInvoice(true);
    try {
      const result = await uploadInvoiceAction(new FormData(form));
      if (!result.ok) {
        showToast({
          title: "Erro ao carregar fatura",
          description: result.error,
          variant: "danger",
        });
        return;
      }
      form.reset();
      showToast({
        title: "Fatura AT arquivada",
        description: "PDF validado e guardado no cofre privado.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setUploadingInvoice(false);
    }
  }

  async function handleInvoiceStatusChange(
    invoiceId: string,
    status: InvoiceStatus
  ) {
    const result = await updateInvoiceStatusAction(invoiceId, status);
    if (!result.ok) {
      showToast({
        title: "Erro ao atualizar fatura",
        description: result.error,
        variant: "danger",
      });
      return;
    }
    showToast({
      title: "Estado da fatura atualizado",
      description: INVOICE_STATUS_META[status].label,
      variant: "success",
    });
    router.refresh();
  }

  async function handleUploadDeliverable(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    setUploadingDeliverable(true);
    try {
      const result = await uploadDeliverableAction(new FormData(form));
      if (!result.ok) {
        showToast({
          title: "Erro ao carregar entregável",
          description: result.error,
          variant: "danger",
        });
        return;
      }
      form.reset();
      showToast({
        title: "Entregável carregado",
        description: "Disponível para revisão privada pelo cliente.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setUploadingDeliverable(false);
    }
  }

  async function handleDownload(
    type: "invoice" | "deliverable",
    id: string
  ) {
    const res =
      type === "invoice"
        ? await getInvoiceDownloadUrlAction(id)
        : await getDeliverableDownloadUrlAction(id);

    if (!res.ok || !res.data?.url) {
      showToast({
        title: "Erro na transferência",
        description: res.error ?? "Não foi possível obter a ligação segura.",
        variant: "danger",
      });
      return;
    }
    window.open(res.data.url, "_blank", "noopener,noreferrer");
  }

  const tabs: ReadonlyArray<{
    id: AdminTab;
    label: string;
    count: number;
    icon: typeof Milestone;
  }> = [
    {
      id: "projects",
      label: "Projetos & Marcos",
      count: projects.length,
      icon: Milestone,
    },
    {
      id: "quotes",
      label: "Orçamentos (IVA)",
      count: quotes.length,
      icon: FileText,
    },
    {
      id: "deliverables",
      label: "Entregáveis",
      count: deliverables.length,
      icon: FileCheck2,
    },
    {
      id: "invoices",
      label: "Faturas AT",
      count: invoices.length,
      icon: Receipt,
    },
    {
      id: "audit",
      label: "Auditoria",
      count: auditLogs.length,
      icon: History,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-fg-primary"
            >
              <span
                className="inline-flex size-7 items-center justify-center rounded-lg border border-border-subtle bg-elevated font-mono text-xs font-semibold"
                aria-hidden="true"
              >
                V
              </span>
              <span>Vellum Admin</span>
            </Link>
            <Badge variant="success">
              <ShieldCheck className="size-3" aria-hidden="true" />
              2FA (aal2)
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-fg-secondary sm:inline">
              {adminEmail}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="press-tactile inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg-primary"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-primary">
              Painel de Gestão
            </h1>
            <p className="mt-1 text-sm text-fg-secondary">
              Gerir projetos, marcos, orçamentos com IVA PT, entregáveis,
              faturas AT e registos de auditoria imutáveis.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Módulos de administração"
          className="mt-6 flex flex-wrap gap-1.5 border-b border-border-subtle pb-3"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`press-tactile inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-border-interactive bg-elevated text-fg-primary"
                    : "border-transparent bg-transparent text-fg-secondary hover:bg-surface hover:text-fg-primary"
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
                <span className="tabular-financial rounded-full bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-fg-muted">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-6">
          {/* PROJECTS & MILESTONES */}
          {activeTab === "projects" ? (
            <>
              <section className="rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-fg-primary">
                  <FolderPlus className="size-4 text-fg-secondary" aria-hidden="true" />
                  Criar Novo Projeto
                </h2>
                <form
                  onSubmit={handleCreateProject}
                  className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div>
                    <label
                      htmlFor="proj-client"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Cliente *
                    </label>
                    <select
                      id="proj-client"
                      name="client_id"
                      required
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                    >
                      <option value="">Selecionar cliente...</option>
                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.company_name || client.full_name || client.email}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="proj-name"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Nome do projeto *
                    </label>
                    <input
                      id="proj-name"
                      name="name"
                      type="text"
                      required
                      placeholder="Website Institucional"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="proj-start"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Data de início
                    </label>
                    <input
                      id="proj-start"
                      name="start_date"
                      type="date"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="proj-end"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Conclusão prevista
                    </label>
                    <input
                      id="proj-end"
                      name="target_end_date"
                      type="date"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label
                      htmlFor="proj-desc"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Descrição
                    </label>
                    <input
                      id="proj-desc"
                      name="description"
                      type="text"
                      placeholder="Breve resumo do âmbito do projeto..."
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={creatingProject || clients.length === 0}
                      className="press-tactile inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-60"
                    >
                      {creatingProject ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Plus className="size-3.5" aria-hidden="true" />
                      )}
                      Criar Projeto
                    </button>
                  </div>
                </form>
              </section>

              <div className="space-y-4">
                {projects.map((project) => {
                  const client = clientMap.get(project.client_id);
                  const projMilestones = milestones
                    .filter((m) => m.project_id === project.id)
                    .sort((a, b) => a.sort_order - b.sort_order);

                  return (
                    <article
                      key={project.id}
                      className="rounded-xl border border-border-subtle bg-surface p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-fg-primary">
                              {project.name}
                            </h3>
                            <Badge
                              variant={
                                PROJECT_STATUS_META[project.status].badgeVariant
                              }
                            >
                              {PROJECT_STATUS_META[project.status].label}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-fg-secondary">
                            Cliente:{" "}
                            {client?.company_name ||
                              client?.full_name ||
                              client?.email ||
                              "—"}
                            {client?.nif ? (
                              <span className="ml-2 font-mono text-fg-muted">
                                NIF {client.nif}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <span className="tabular-financial font-mono text-sm font-semibold text-fg-primary">
                          {project.progress_percent}%
                        </span>
                      </div>

                      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {projMilestones.map((ms) => (
                          <div
                            key={ms.id}
                            className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-elevated p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-fg-primary">
                                {ms.title}
                              </span>
                              <Badge
                                variant={
                                  MILESTONE_STATUS_META[ms.status].badgeVariant
                                }
                              >
                                {MILESTONE_STATUS_META[ms.status].label}
                              </Badge>
                            </div>
                            <label
                              htmlFor={`ms-${ms.id}`}
                              className="sr-only"
                            >
                              Alterar estado do marco {ms.title}
                            </label>
                            <select
                              id={`ms-${ms.id}`}
                              value={ms.status}
                              onChange={(e) =>
                                handleMilestoneStatusChange(
                                  ms.id,
                                  e.target.value as MilestoneStatus
                                )
                              }
                              className="h-8 rounded-md border border-border-interactive bg-canvas px-2 text-xs text-fg-primary focus:border-ring focus:outline-none"
                            >
                              <option value="planning">Planeamento</option>
                              <option value="in_progress">Em Curso</option>
                              <option value="review">Revisão</option>
                              <option value="completed">Concluído</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : null}

          {/* QUOTES */}
          {activeTab === "quotes" ? (
            <>
              <section className="rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-fg-primary">
                  Criar Orçamento (IVA PT calculado no servidor)
                </h2>
                <form onSubmit={handleCreateQuote} className="mt-4 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label
                        htmlFor="q-project"
                        className="block text-xs font-medium text-fg-secondary"
                      >
                        Projeto *
                      </label>
                      <select
                        id="q-project"
                        required
                        value={quoteProjectId}
                        onChange={(e) => setQuoteProjectId(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="q-number"
                        className="block text-xs font-medium text-fg-secondary"
                      >
                        Número *
                      </label>
                      <input
                        id="q-number"
                        type="text"
                        required
                        value={quoteNumber}
                        onChange={(e) => setQuoteNumber(e.target.value)}
                        placeholder="ORC-2026-001"
                        className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="q-valid"
                        className="block text-xs font-medium text-fg-secondary"
                      >
                        Válido até *
                      </label>
                      <input
                        id="q-valid"
                        type="date"
                        required
                        value={quoteValidUntil}
                        onChange={(e) => setQuoteValidUntil(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="q-vat"
                        className="block text-xs font-medium text-fg-secondary"
                      >
                        Regime de IVA PT *
                      </label>
                      <select
                        id="q-vat"
                        value={quoteVatRegime}
                        onChange={(e) =>
                          setQuoteVatRegime(e.target.value as VatRegime)
                        }
                        className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                      >
                        {Object.values(VAT_REGIMES).map((regime) => (
                          <option key={regime.code} value={regime.code}>
                            {regime.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="q-title"
                        className="block text-xs font-medium text-fg-secondary"
                      >
                        Título *
                      </label>
                      <input
                        id="q-title"
                        type="text"
                        required
                        value={quoteTitle}
                        onChange={(e) => setQuoteTitle(e.target.value)}
                        placeholder="Proposta de Desenvolvimento Web"
                        className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="q-desc"
                        className="block text-xs font-medium text-fg-secondary"
                      >
                        Descrição (opcional)
                      </label>
                      <input
                        id="q-desc"
                        type="text"
                        value={quoteDescription}
                        onChange={(e) => setQuoteDescription(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-fg-secondary">
                        Linhas do orçamento
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuoteLines((prev) => [
                            ...prev,
                            { description: "", quantity: "1", unitPriceEuros: "0" },
                          ])
                        }
                        className="press-tactile inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle bg-elevated px-2.5 text-xs font-medium text-fg-secondary hover:text-fg-primary"
                      >
                        <Plus className="size-3" aria-hidden="true" />
                        Adicionar linha
                      </button>
                    </div>

                    {quoteLines.map((line, index) => (
                      <div
                        key={index}
                        className="grid gap-2 sm:grid-cols-[1fr_90px_130px_36px]"
                      >
                        <input
                          type="text"
                          required
                          aria-label={`Descrição da linha ${index + 1}`}
                          placeholder="Descrição do serviço"
                          value={line.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuoteLines((prev) =>
                              prev.map((item, idx) =>
                                idx === index
                                  ? { ...item, description: val }
                                  : item
                              )
                            );
                          }}
                          className="h-9 rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary placeholder:text-fg-muted focus:border-ring focus:outline-none"
                        />
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          aria-label={`Quantidade da linha ${index + 1}`}
                          value={line.quantity}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuoteLines((prev) =>
                              prev.map((item, idx) =>
                                idx === index
                                  ? { ...item, quantity: val }
                                  : item
                              )
                            );
                          }}
                          className="tabular-financial h-9 rounded-lg border border-border-interactive bg-canvas px-2.5 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          aria-label={`Preço unitário em euros da linha ${index + 1}`}
                          placeholder="Preço €"
                          value={line.unitPriceEuros}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuoteLines((prev) =>
                              prev.map((item, idx) =>
                                idx === index
                                  ? { ...item, unitPriceEuros: val }
                                  : item
                              )
                            );
                          }}
                          className="tabular-financial h-9 rounded-lg border border-border-interactive bg-canvas px-2.5 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={`Remover linha ${index + 1}`}
                          disabled={quoteLines.length <= 1}
                          onClick={() =>
                            setQuoteLines((prev) =>
                              prev.filter((_, idx) => idx !== index)
                            )
                          }
                          className="press-tactile inline-flex size-9 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-fg-muted hover:text-danger disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-4">
                    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                      <div>
                        <dt className="text-fg-muted">Subtotal</dt>
                        <dd className="tabular-financial font-mono text-sm text-fg-primary">
                          {formatEurCents(previewTotals.subtotalCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-fg-muted">
                          {VAT_REGIME_LABELS[quoteVatRegime]}
                        </dt>
                        <dd className="tabular-financial font-mono text-sm text-fg-primary">
                          {formatEurCents(previewTotals.vatCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-fg-muted">Total estimado</dt>
                        <dd className="tabular-financial font-mono text-sm font-semibold text-success">
                          {formatEurCents(previewTotals.totalCents)}
                        </dd>
                      </div>
                    </dl>

                    <button
                      type="submit"
                      disabled={creatingQuote || projects.length === 0}
                      className="press-tactile inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-60"
                    >
                      {creatingQuote ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Plus className="size-3.5" aria-hidden="true" />
                      )}
                      Publicar Orçamento
                    </button>
                  </div>
                </form>
              </section>

              <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="border-b border-border-subtle bg-elevated text-fg-secondary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Número
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Título / Projeto
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Regime IVA
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Total
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Estado
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {quotes.map((q) => (
                      <tr key={q.id}>
                        <td className="tabular-financial px-4 py-3 font-mono text-fg-primary">
                          {q.quote_number} v{q.version}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-fg-primary">{q.title}</p>
                          <p className="text-fg-muted">
                            {projectMap.get(q.project_id)?.name ?? "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-fg-secondary">
                          {VAT_REGIME_LABELS[q.vat_regime]}
                        </td>
                        <td className="tabular-financial px-4 py-3 text-right font-mono font-medium text-fg-primary">
                          {formatEurCents(q.total_cents)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={QUOTE_STATUS_META[q.status].badgeVariant}>
                            {QUOTE_STATUS_META[q.status].label}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {/* DELIVERABLES */}
          {activeTab === "deliverables" ? (
            <>
              <section className="rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-fg-primary">
                  <Upload className="size-4 text-fg-secondary" aria-hidden="true" />
                  Carregar Entregável Privado
                </h2>
                <p className="mt-1 text-xs text-fg-muted">
                  Formatos permitidos: PDF, PNG, JPEG, WEBP e ZIP (máx. 50 MB).
                  SVG, HTML e scripts são bloqueados por segurança.
                </p>
                <form
                  onSubmit={handleUploadDeliverable}
                  className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div>
                    <label
                      htmlFor="del-project"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Projeto *
                    </label>
                    <select
                      id="del-project"
                      name="project_id"
                      required
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="del-title"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Título *
                    </label>
                    <input
                      id="del-title"
                      name="title"
                      type="text"
                      required
                      placeholder="Protótipo Homepage v1"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="del-version"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Versão
                    </label>
                    <input
                      id="del-version"
                      name="version"
                      type="number"
                      min="1"
                      defaultValue="1"
                      className="tabular-financial mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="del-file"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Ficheiro *
                    </label>
                    <input
                      id="del-file"
                      name="file"
                      type="file"
                      required
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.zip"
                      className="mt-1.5 block w-full text-xs text-fg-secondary file:mr-2 file:rounded-md file:border file:border-border-subtle file:bg-elevated file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-fg-primary"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label
                      htmlFor="del-desc"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Descrição
                    </label>
                    <input
                      id="del-desc"
                      name="description"
                      type="text"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={uploadingDeliverable || projects.length === 0}
                      className="press-tactile inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-60"
                    >
                      {uploadingDeliverable ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="size-3.5" aria-hidden="true" />
                      )}
                      Carregar
                    </button>
                  </div>
                </form>
              </section>

              <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="border-b border-border-subtle bg-elevated text-fg-secondary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Entregável
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Ficheiro
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Estado
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Ação
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {deliverables.map((d) => (
                      <tr key={d.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-fg-primary">
                            {d.title} (v{d.version})
                          </p>
                          <p className="text-fg-muted">
                            {projectMap.get(d.project_id)?.name ?? "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono text-fg-secondary">
                          {d.file_name ?? "—"}{" "}
                          <span className="text-fg-muted">
                            ({formatFileSize(d.file_size_bytes)})
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              DELIVERABLE_STATUS_META[d.status].badgeVariant
                            }
                          >
                            {DELIVERABLE_STATUS_META[d.status].label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {d.file_path ? (
                            <button
                              type="button"
                              onClick={() => handleDownload("deliverable", d.id)}
                              className="press-tactile inline-flex h-7 items-center gap-1 rounded border border-border-subtle bg-elevated px-2.5 text-xs text-fg-primary hover:bg-hover"
                            >
                              <Download className="size-3" aria-hidden="true" />
                              PDF/Ficheiro
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {/* INVOICES */}
          {activeTab === "invoices" ? (
            <>
              <section className="rounded-xl border border-border-subtle bg-surface p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-fg-primary">
                  <Receipt className="size-4 text-fg-secondary" aria-hidden="true" />
                  Arquivar Fatura AT (Apenas PDF)
                </h2>
                <form
                  onSubmit={handleUploadInvoice}
                  className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div>
                    <label
                      htmlFor="inv-project"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Projeto *
                    </label>
                    <select
                      id="inv-project"
                      name="project_id"
                      required
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="inv-number"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      N.º Fatura AT *
                    </label>
                    <input
                      id="inv-number"
                      name="invoice_number"
                      type="text"
                      required
                      placeholder="FT 2026/001"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-amount"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Montante (€) *
                    </label>
                    <input
                      id="inv-amount"
                      name="amount_euros"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      placeholder="1230.00"
                      className="tabular-financial mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-vat"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Regime IVA *
                    </label>
                    <select
                      id="inv-vat"
                      name="vat_regime"
                      defaultValue="normal_23"
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 text-xs text-fg-primary focus:border-ring focus:outline-none"
                    >
                      {Object.values(VAT_REGIMES).map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="inv-issue"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Data de emissão *
                    </label>
                    <input
                      id="inv-issue"
                      name="issue_date"
                      type="date"
                      required
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-due"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Data de vencimento *
                    </label>
                    <input
                      id="inv-due"
                      name="due_date"
                      type="date"
                      required
                      className="mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-iban"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      IBAN (opcional)
                    </label>
                    <input
                      id="inv-iban"
                      name="payment_iban"
                      type="text"
                      placeholder="PT50 ..."
                      className="tabular-financial mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-mbway"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      MB Way (opcional)
                    </label>
                    <input
                      id="inv-mbway"
                      name="payment_mbway"
                      type="text"
                      placeholder="912 345 678"
                      className="tabular-financial mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-entity"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Entidade MB (opcional)
                    </label>
                    <input
                      id="inv-entity"
                      name="payment_entity"
                      type="text"
                      placeholder="12345"
                      className="tabular-financial mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-ref"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      Referência MB (opcional)
                    </label>
                    <input
                      id="inv-ref"
                      name="payment_reference"
                      type="text"
                      placeholder="123 456 789"
                      className="tabular-financial mt-1.5 h-9 w-full rounded-lg border border-border-interactive bg-canvas px-3 font-mono text-xs text-fg-primary focus:border-ring focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inv-file"
                      className="block text-xs font-medium text-fg-secondary"
                    >
                      PDF da fatura *
                    </label>
                    <input
                      id="inv-file"
                      name="file"
                      type="file"
                      required
                      accept=".pdf,application/pdf"
                      className="mt-1.5 block w-full text-xs text-fg-secondary file:mr-2 file:rounded-md file:border file:border-border-subtle file:bg-elevated file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-fg-primary"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={uploadingInvoice || projects.length === 0}
                      className="press-tactile inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-60"
                    >
                      {uploadingInvoice ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="size-3.5" aria-hidden="true" />
                      )}
                      Arquivar PDF
                    </button>
                  </div>
                </form>
              </section>

              <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface">
                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                  <thead className="border-b border-border-subtle bg-elevated text-fg-secondary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        N.º Fatura
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Projeto
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Vencimento
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Montante
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Estado
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        PDF
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="tabular-financial px-4 py-3 font-mono font-medium text-fg-primary">
                          {inv.invoice_number}
                        </td>
                        <td className="px-4 py-3 text-fg-secondary">
                          {projectMap.get(inv.project_id)?.name ?? "—"}
                        </td>
                        <td className="tabular-financial px-4 py-3 font-mono text-fg-secondary">
                          {formatPtDate(inv.due_date)}
                        </td>
                        <td className="tabular-financial px-4 py-3 text-right font-mono font-medium text-fg-primary">
                          {formatEurCents(inv.amount_cents)}
                        </td>
                        <td className="px-4 py-3">
                          <label
                            htmlFor={`inv-status-${inv.id}`}
                            className="sr-only"
                          >
                            Estado da fatura {inv.invoice_number}
                          </label>
                          <select
                            id={`inv-status-${inv.id}`}
                            value={inv.status}
                            onChange={(e) =>
                              handleInvoiceStatusChange(
                                inv.id,
                                e.target.value as InvoiceStatus
                              )
                            }
                            className="h-7 rounded-md border border-border-interactive bg-canvas px-2 text-xs text-fg-primary focus:border-ring focus:outline-none"
                          >
                            <option value="unpaid">Por Pagar</option>
                            <option value="paid">Pago</option>
                            <option value="overdue">Vencida</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDownload("invoice", inv.id)}
                            className="press-tactile inline-flex h-7 items-center gap-1 rounded border border-border-subtle bg-elevated px-2.5 text-xs text-fg-primary hover:bg-hover"
                          >
                            <Download className="size-3" aria-hidden="true" />
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {/* AUDIT LOGS */}
          {activeTab === "audit" ? (
            <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <caption className="sr-only">
                  Registos de auditoria imutáveis (append-only)
                </caption>
                <thead className="border-b border-border-subtle bg-elevated text-fg-secondary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Data / Hora
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Ação
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Entidade
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Ator / NIF
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Endereço IP
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-fg-muted"
                      >
                        Sem eventos de auditoria registados.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="tabular-financial px-4 py-3 font-mono text-fg-secondary">
                          {formatPtDateTime(log.created_at)}
                        </td>
                        <td className="px-4 py-3 font-mono font-medium text-fg-primary">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-fg-secondary">
                          {log.entity_type}
                          {log.entity_version ? (
                            <span className="ml-1 font-mono text-fg-muted">
                              v{log.entity_version}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-fg-primary">{log.actor_email}</p>
                          {log.actor_nif ? (
                            <p className="font-mono text-fg-muted">
                              NIF {log.actor_nif}
                            </p>
                          ) : null}
                        </td>
                        <td className="tabular-financial px-4 py-3 font-mono text-fg-muted">
                          {log.ip_address ?? "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
