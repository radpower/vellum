"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileCheck2,
  FileText,
  FolderKanban,
  LogOut,
  Milestone,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import type { Database } from "@/lib/supabase/database.types";
import { signOutAction } from "@/actions/auth";
import {
  addDeliverableCommentAction,
  getDeliverableDownloadUrlAction,
  getInvoiceDownloadUrlAction,
  respondToDeliverableAction,
  respondToQuoteAction,
} from "@/actions/client-portal";
import {
  type CommentWithAuthor,
  formatPtDate,
  PROJECT_STATUS_META,
} from "@/components/format";
import { Badge } from "@/components/ui/badge";
import { MilestoneTimeline } from "@/components/milestone-timeline";
import { QuoteCard } from "@/components/quote-card";
import { DeliverableCard } from "@/components/deliverable-card";
import { InvoiceVaultCard } from "@/components/invoice-vault-card";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
type MilestoneRow = Database["public"]["Tables"]["milestones"]["Row"];
type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
type DeliverableRow = Database["public"]["Tables"]["deliverables"]["Row"];
type InvoiceRow = Database["public"]["Tables"]["invoices"]["Row"];

interface ClientPortalViewProps {
  profile: ProfileRow;
  projects: ProjectRow[];
  milestones: MilestoneRow[];
  quotes: QuoteRow[];
  deliverables: DeliverableRow[];
  invoices: InvoiceRow[];
  commentsByQuote: Record<string, CommentWithAuthor[]>;
  commentsByDeliverable: Record<string, CommentWithAuthor[]>;
}

type PortalTab = "overview" | "quotes" | "deliverables" | "invoices";

export function ClientPortalView({
  profile,
  projects,
  milestones,
  quotes,
  deliverables,
  invoices,
  commentsByQuote,
  commentsByDeliverable,
}: ClientPortalViewProps) {
  const router = useRouter();
  const [selectedProjectId, setSelectedProjectId] = React.useState<string>(
    projects[0]?.id ?? ""
  );
  const [activeTab, setActiveTab] = React.useState<PortalTab>("overview");

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  const projectMilestones = activeProject
    ? milestones.filter((m) => m.project_id === activeProject.id)
    : [];
  const projectQuotes = activeProject
    ? quotes.filter((q) => q.project_id === activeProject.id)
    : [];
  const projectDeliverables = activeProject
    ? deliverables.filter((d) => d.project_id === activeProject.id)
    : [];
  const projectInvoices = activeProject
    ? invoices.filter((i) => i.project_id === activeProject.id)
    : [];

  const handleRespondQuote = async (
    quoteId: string,
    decision: "approved" | "changes_requested",
    comment: string
  ) => {
    const res = await respondToQuoteAction(quoteId, decision, comment);
    if (res.ok) {
      router.refresh();
    }
    return res;
  };

  const handleRespondDeliverable = async (
    deliverableId: string,
    decision: "approved" | "changes_requested",
    comment: string
  ) => {
    const res = await respondToDeliverableAction(
      deliverableId,
      decision,
      comment
    );
    if (res.ok) {
      router.refresh();
    }
    return res;
  };

  const handleAddDeliverableComment = async (
    deliverableId: string,
    body: string
  ) => {
    const res = await addDeliverableCommentAction(deliverableId, body);
    if (res.ok) {
      router.refresh();
    }
    return res;
  };

  const handleDownloadInvoice = async (invoiceId: string) => {
    const res = await getInvoiceDownloadUrlAction(invoiceId);
    return res.ok && res.data
      ? { ok: true, url: res.data.url }
      : { ok: false, error: res.error };
  };

  const handleDownloadDeliverable = async (deliverableId: string) => {
    const res = await getDeliverableDownloadUrlAction(deliverableId);
    return res.ok && res.data
      ? { ok: true, url: res.data.url }
      : { ok: false, error: res.error };
  };

  const displayName =
    profile.company_name || profile.full_name || profile.email;

  const tabs: ReadonlyArray<{
    id: PortalTab;
    label: string;
    count?: number;
    icon: typeof Milestone;
  }> = [
    { id: "overview", label: "Cronograma", icon: Milestone },
    {
      id: "quotes",
      label: "Orçamentos",
      count: projectQuotes.length,
      icon: FileText,
    },
    {
      id: "deliverables",
      label: "Entregáveis",
      count: projectDeliverables.length,
      icon: FileCheck2,
    },
    {
      id: "invoices",
      label: "Faturas AT",
      count: projectInvoices.length,
      icon: Receipt,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/portal"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-fg-primary"
            >
              <span
                className="inline-flex size-7 items-center justify-center rounded-lg border border-border-subtle bg-elevated font-mono text-xs font-semibold"
                aria-hidden="true"
              >
                V
              </span>
              <span>Vellum</span>
            </Link>
            <span className="hidden text-xs text-fg-muted sm:inline" aria-hidden="true">
              /
            </span>
            <span className="hidden truncate text-xs font-medium text-fg-secondary sm:inline">
              {displayName}
            </span>
          </div>

          <nav aria-label="Ações da conta" className="flex items-center gap-2">
            <Link
              href="/portal/privacidade"
              className="press-tactile inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-medium text-fg-secondary transition-colors hover:border-border-interactive hover:bg-hover hover:text-fg-primary"
            >
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Privacidade &amp; RGPD</span>
              <span className="sm:hidden">RGPD</span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="press-tactile inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg-primary"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">
              Área de Cliente
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg-primary">
              {activeProject ? activeProject.name : "Os seus projetos"}
            </h1>
            {activeProject?.description ? (
              <p className="mt-1 max-w-2xl text-sm text-fg-secondary">
                {activeProject.description}
              </p>
            ) : null}
          </div>

          {projects.length > 1 ? (
            <div className="flex items-center gap-2">
              <label
                htmlFor="project-selector"
                className="text-xs font-medium text-fg-secondary"
              >
                Projeto
              </label>
              <select
                id="project-selector"
                value={activeProject?.id ?? ""}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="h-9 rounded-lg border border-border-interactive bg-surface px-3 text-xs font-medium text-fg-primary focus:border-ring focus:outline-none"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {!activeProject ? (
          <section className="mt-8 rounded-xl border border-dashed border-border-subtle bg-surface p-10 text-center">
            <FolderKanban
              className="mx-auto size-8 text-fg-muted"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-base font-semibold text-fg-primary">
              Ainda não tem projetos atribuídos
            </h2>
            <p className="mt-1.5 text-sm text-fg-secondary">
              Assim que a sua equipa criar um projeto, os marcos, orçamentos,
              entregáveis e faturas ficarão disponíveis aqui.
            </p>
          </section>
        ) : (
          <>
            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border-subtle bg-surface px-4 py-3.5">
                <dt className="text-xs text-fg-muted">Estado</dt>
                <dd className="mt-1.5">
                  <Badge
                    variant={
                      PROJECT_STATUS_META[activeProject.status].badgeVariant
                    }
                  >
                    {PROJECT_STATUS_META[activeProject.status].label}
                  </Badge>
                </dd>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface px-4 py-3.5">
                <dt className="text-xs text-fg-muted">Progresso</dt>
                <dd className="tabular-financial mt-1 font-mono text-lg font-semibold text-fg-primary">
                  {activeProject.progress_percent}%
                </dd>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface px-4 py-3.5">
                <dt className="text-xs text-fg-muted">Previsão de Conclusão</dt>
                <dd className="tabular-financial mt-1 font-mono text-sm font-medium text-fg-primary">
                  {formatPtDate(activeProject.target_end_date)}
                </dd>
              </div>
            </dl>

            <div
              role="tablist"
              aria-label="Secções do projeto"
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
                    {tab.count !== undefined ? (
                      <span className="tabular-financial rounded-full bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-fg-muted">
                        {tab.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 space-y-5">
              {activeTab === "overview" ? (
                <MilestoneTimeline
                  milestones={projectMilestones}
                  progressPercent={activeProject.progress_percent}
                  projectStatus={activeProject.status}
                />
              ) : null}

              {activeTab === "quotes" ? (
                projectQuotes.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle bg-surface p-8 text-center text-sm text-fg-secondary">
                    Ainda não existem orçamentos publicados para este projeto.
                  </p>
                ) : (
                  projectQuotes.map((quote) => (
                    <QuoteCard
                      key={quote.id}
                      quote={quote}
                      comments={commentsByQuote[quote.id] ?? []}
                      canRespond
                      onRespond={handleRespondQuote}
                    />
                  ))
                )
              ) : null}

              {activeTab === "deliverables" ? (
                projectDeliverables.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle bg-surface p-8 text-center text-sm text-fg-secondary">
                    Ainda não existem entregáveis disponíveis para revisão.
                  </p>
                ) : (
                  projectDeliverables.map((deliverable) => (
                    <DeliverableCard
                      key={deliverable.id}
                      deliverable={deliverable}
                      comments={commentsByDeliverable[deliverable.id] ?? []}
                      canRespond
                      onDownload={handleDownloadDeliverable}
                      onRespond={handleRespondDeliverable}
                      onAddComment={handleAddDeliverableComment}
                    />
                  ))
                )
              ) : null}

              {activeTab === "invoices" ? (
                projectInvoices.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle bg-surface p-8 text-center text-sm text-fg-secondary">
                    Ainda não existem faturas AT arquivadas para este projeto.
                  </p>
                ) : (
                  <>
                    <p className="rounded-lg border border-border-subtle bg-elevated/60 px-4 py-2.5 text-xs text-fg-secondary">
                      O Vellum não emite faturas. Os documentos abaixo são PDFs
                      arquivados após emissão em software certificado pela
                      Autoridade Tributária (AT).
                    </p>
                    {projectInvoices.map((invoice) => (
                      <InvoiceVaultCard
                        key={invoice.id}
                        invoice={invoice}
                        onDownload={handleDownloadInvoice}
                      />
                    ))}
                  </>
                )
              ) : null}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
