import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Lock,
  Milestone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { VellumLogo } from "@/components/vellum-logo";

const PREVIEW_MILESTONES = [
  { label: "Descoberta & Briefing", date: "15/10", done: true, active: false },
  { label: "Design de Identidade", date: "10/11", done: true, active: false },
  { label: "Revisão da Loja Online", date: "22/12", done: false, active: true },
  { label: "Lançamento & Formação", date: "15/01", done: false, active: false },
] as const;

const SECURITY_SPECS = [
  { label: "PostgreSQL RLS", value: "8/8 tabelas" },
  { label: "Admin 2FA", value: "TOTP aal2" },
  { label: "Uploads", value: "Magic Bytes" },
  { label: "Signed URLs", value: "60s attach." },
  { label: "Audit Trail", value: "Append-only" },
  { label: "Alojamento", value: "UE / RGPD" },
] as const;

export default function HomePage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-canvas text-fg-primary">
      {/* Subtle Linear-style atmospheric backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_-12%,rgba(250,250,250,0.09),rgba(96,165,250,0.04)_42%,transparent_72%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(250,250,250,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(250,250,250,0.025)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_0%,#111114_35%,transparent_100%)]" />
      </div>

      {/* Glassmorphic top navigation */}
      <header className="sticky top-0 z-30 border-b border-border-subtle/80 bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="press-tactile rounded-lg py-1">
            <VellumLogo size="sm" />
          </Link>

          <nav aria-label="Navegação principal" className="flex items-center gap-2">
            <a
              href="https://github.com/radpower/vellum"
              target="_blank"
              rel="noreferrer"
              className="press-tactile hidden h-9 items-center gap-1 rounded-lg px-3 text-xs font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg-primary sm:inline-flex"
            >
              GitHub
              <ArrowUpRight className="size-3.5 text-fg-muted" aria-hidden="true" />
            </a>
            <Link
              href="/admin/login"
              className="press-tactile inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3.5 text-xs font-medium text-fg-secondary transition-colors hover:border-border-interactive hover:bg-hover hover:text-fg-primary"
            >
              <Lock className="size-3.5" aria-hidden="true" />
              Administração
            </Link>
            <Link
              href="/login"
              className="press-tactile inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg shadow-[0_1px_0_rgba(250,250,250,0.4)_inset] transition-opacity hover:opacity-90"
            >
              Área de Cliente
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="relative z-10 flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-14 sm:px-6 sm:pt-24 sm:pb-16">
          <div className="animate-vellum-enter mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/90 px-3.5 py-1 text-xs font-medium text-fg-secondary shadow-[inset_0_1px_0_rgba(250,250,250,0.06)]">
              <span
                className="size-1.5 rounded-full bg-success shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                aria-hidden="true"
              />
              Open-Source &amp; Self-Hosted · Desenhado para Portugal
            </p>

            <h1 className="mt-7 bg-gradient-to-b from-fg-primary via-fg-primary to-fg-secondary bg-clip-text text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-transparent sm:text-6xl">
              Fim aos emails soltos,
              <br />
              WhatsApp e links expirados.
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-fg-secondary sm:text-lg">
              Um portal de clientes privado, minimalista e seguro para agências,
              empresas e freelancers em Portugal — com NIF módulo 11, orçamentos
              com IVA, aprovações imutáveis e cofre de faturas AT.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="press-tactile inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-fg shadow-[0_0_0_1px_rgba(250,250,250,0.2),0_12px_30px_-10px_rgba(250,250,250,0.28)] transition-opacity hover:opacity-90"
              >
                Aceder à Área de Cliente
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/admin/login"
                className="press-tactile inline-flex h-11 items-center gap-2 rounded-lg border border-border-interactive bg-surface/90 px-5 text-sm font-medium text-fg-primary shadow-[inset_0_1px_0_rgba(250,250,250,0.05)] transition-colors hover:bg-hover"
              >
                <Lock className="size-4 text-fg-secondary" aria-hidden="true" />
                Entrar como Administrador
              </Link>
            </div>
          </div>

          {/* Framed live-style product preview */}
          <div
            aria-label="Pré-visualização ilustrativa do portal de cliente Vellum"
            className="animate-vellum-enter relative mx-auto mt-14 max-w-5xl rounded-2xl border border-border-subtle bg-gradient-to-b from-elevated/80 to-surface/60 p-2 shadow-[0_32px_90px_-28px_rgba(9,9,11,0.95),inset_0_1px_0_rgba(250,250,250,0.08)] sm:mt-16 sm:p-2.5"
          >
            <div className="overflow-hidden rounded-xl border border-border-subtle bg-canvas">
              {/* Window chrome */}
              <div className="flex items-center justify-between border-b border-border-subtle bg-surface px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-border-interactive/60" aria-hidden="true" />
                  <span className="size-2.5 rounded-full bg-border-interactive/45" aria-hidden="true" />
                  <span className="size-2.5 rounded-full bg-border-interactive/30" aria-hidden="true" />
                  <span className="ml-2 font-mono text-[11px] text-fg-muted">
                    portal.vellum.pt / projeto / identidade-loja-online
                  </span>
                </div>
                <span className="hidden items-center gap-1.5 rounded-full border border-success/25 bg-[var(--status-success-bg)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-success sm:inline-flex">
                  <ShieldCheck className="size-3" aria-hidden="true" />
                  RLS Ativo
                </span>
              </div>

              {/* Preview body */}
              <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-12">
                {/* Left: Project timeline */}
                <div className="rounded-xl border border-border-subtle bg-surface p-4 sm:p-5 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-fg-muted">
                        Padaria Artesanal do Chiado, Lda. · NIF{" "}
                        <span className="tabular-financial text-fg-secondary">
                          514 283 904
                        </span>
                      </p>
                      <h2 className="mt-1 text-base font-semibold tracking-tight text-fg-primary">
                        Identidade Visual &amp; Loja Online
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[11px] font-medium text-warning">
                      Em Revisão
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-fg-secondary">Progresso global</span>
                      <span className="tabular-financial font-mono font-medium text-fg-primary">
                        75%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
                      <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-fg-secondary to-fg-primary" />
                    </div>
                  </div>

                  <ol className="mt-5 space-y-2.5">
                    {PREVIEW_MILESTONES.map((step) => (
                      <li
                        key={step.label}
                        className="flex items-center justify-between rounded-lg border border-border-subtle/80 bg-elevated/50 px-3 py-2 text-xs"
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`size-2 rounded-full ${
                              step.done
                                ? "bg-success"
                                : step.active
                                  ? "bg-warning shadow-[0_0_8px_rgba(251,191,36,0.75)]"
                                  : "bg-border-interactive"
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={
                              step.done || step.active
                                ? "font-medium text-fg-primary"
                                : "text-fg-muted"
                            }
                          >
                            {step.label}
                          </span>
                        </span>
                        <span className="tabular-financial font-mono text-[11px] text-fg-muted">
                          {step.date}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Right: Quote + AT Invoice payment */}
                <div className="flex flex-col gap-4 lg:col-span-5">
                  <div className="rounded-xl border border-border-subtle bg-surface p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-financial font-mono text-[11px] text-fg-muted">
                        ORC 2026/021 · v2
                      </span>
                      <span className="rounded-full border border-warning/30 bg-[var(--status-warning-bg)] px-2 py-0.5 text-[10px] font-medium text-warning">
                        Aguarda aprovação
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-fg-primary">
                      Sessão Fotográfica de Produto
                    </p>
                    <div className="mt-3 flex items-baseline justify-between border-t border-border-subtle pt-3">
                      <span className="text-xs text-fg-secondary">
                        Total c/ IVA 23%
                      </span>
                      <span className="tabular-financial font-mono text-lg font-semibold text-fg-primary">
                        861,00 €
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border-subtle bg-surface p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-financial font-mono text-[11px] text-fg-muted">
                        FT 2026/002 · Moloni
                      </span>
                      <span className="rounded-full border border-danger/30 bg-[var(--status-danger-bg)] px-2 py-0.5 text-[10px] font-medium text-danger">
                        Por Pagar
                      </span>
                    </div>
                    <div className="mt-3 space-y-2 rounded-lg border border-border-subtle bg-canvas p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-fg-muted">Entidade</span>
                        <span className="tabular-financial font-mono font-medium text-fg-primary">
                          21840
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-fg-muted">Referência</span>
                        <span className="tabular-financial inline-flex items-center gap-1.5 font-mono font-medium text-fg-primary">
                          739 104 628
                          <Copy className="size-3 text-fg-muted" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-fg-muted">Montante</span>
                        <span className="tabular-financial font-mono font-semibold text-fg-primary">
                          2 829,00 €
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Bento Grid — 5 PT modules + Security Architecture */}
        <section
          aria-labelledby="modules-heading"
          className="mx-auto max-w-6xl border-t border-border-subtle px-4 py-16 sm:px-6 sm:py-24"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-wider text-fg-muted">
                Arquitetura de Produto
              </p>
              <h2
                id="modules-heading"
                className="mt-2 text-2xl font-semibold tracking-tight text-fg-primary sm:text-3xl"
              >
                Cinco módulos essenciais, afinados ao detalhe para Portugal
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-fg-secondary">
              Sem bloatware nem certificação AT desnecessária: cada ação crítica
              corre no servidor com isolamento total por cliente.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-6">
            {/* Large featured card 1 */}
            <article className="animate-vellum-enter group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6 shadow-[inset_0_1px_0_rgba(250,250,250,0.04)] transition-colors hover:border-border-interactive/70 md:col-span-4">
              <div className="flex items-start justify-between gap-4">
                <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-fg-primary">
                  <FileText className="size-4.5" aria-hidden="true" />
                </div>
                <span className="tabular-financial rounded-md border border-border-subtle bg-elevated px-2 py-0.5 font-mono text-[11px] text-fg-secondary">
                  23% · 13% · 6% · Art.º 53.º
                </span>
              </div>
              <h3 className="mt-5 text-base font-semibold tracking-tight text-fg-primary">
                Orçamentos com IVA PT &amp; Auditoria Imutável
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-fg-secondary">
                O cálculo de subtotal, IVA e total ocorre exclusivamente no
                servidor em cêntimos inteiros. Quando o cliente aprova ou pede
                alterações, uma RPC atómica grava NIF, utilizador, versão e
                data/hora num registo append-only inviolável.
              </p>
            </article>

            {/* Compact card 2 */}
            <article className="animate-vellum-enter rounded-2xl border border-border-subtle bg-surface p-6 shadow-[inset_0_1px_0_rgba(250,250,250,0.04)] transition-colors hover:border-border-interactive/70 md:col-span-2">
              <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-fg-primary">
                <Milestone className="size-4.5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-base font-semibold tracking-tight text-fg-primary">
                Linha Temporal Clara
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                Fases ordenadas — Planeamento, Em Curso, Revisão e Concluído —
                com barra de progresso calculada automaticamente.
              </p>
            </article>

            {/* Compact card 3 */}
            <article className="animate-vellum-enter rounded-2xl border border-border-subtle bg-surface p-6 shadow-[inset_0_1px_0_rgba(250,250,250,0.04)] transition-colors hover:border-border-interactive/70 md:col-span-2">
              <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-fg-primary">
                <FileCheck2 className="size-4.5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-base font-semibold tracking-tight text-fg-primary">
                Entregáveis &amp; Revisão
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                PDFs, PNG, JPEG, WEBP e ZIP em buckets privados com validação
                binária (magic bytes), comentários e aprovação formal.
              </p>
            </article>

            {/* Large featured card 4 */}
            <article className="animate-vellum-enter rounded-2xl border border-border-subtle bg-surface p-6 shadow-[inset_0_1px_0_rgba(250,250,250,0.04)] transition-colors hover:border-border-interactive/70 md:col-span-4">
              <div className="flex items-start justify-between gap-4">
                <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-fg-primary">
                  <CheckCircle2 className="size-4.5" aria-hidden="true" />
                </div>
                <span className="rounded-md border border-border-subtle bg-elevated px-2 py-0.5 font-mono text-[11px] text-fg-secondary">
                  IBAN · MB Way · Multibanco
                </span>
              </div>
              <h3 className="mt-5 text-base font-semibold tracking-tight text-fg-primary">
                Cofre de Faturas Compatível com AT
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-fg-secondary">
                O Vellum nunca emite faturas: guarda os PDFs oficiais já
                emitidos no Moloni, InvoiceXpress ou Portal das Finanças.
                Downloads via Signed URLs de 60 segundos com cartão de pagamento
                acessível por teclado.
              </p>
            </article>

            {/* Card 5: RGPD */}
            <article className="animate-vellum-enter rounded-2xl border border-border-subtle bg-surface p-6 shadow-[inset_0_1px_0_rgba(250,250,250,0.04)] transition-colors hover:border-border-interactive/70 md:col-span-3">
              <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-fg-primary">
                <ShieldCheck className="size-4.5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-base font-semibold tracking-tight text-fg-primary">
                RGPD &amp; Dados Fiscais Portugueses
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                Validação matemática de NIF (módulo 11) e Código Postal
                XXXX-XXX. Exportação integral em JSON (cooldown atómico de 1h)
                e pedido formal de eliminação de conta.
              </p>
            </article>

            {/* Card 6: Security Posture */}
            <article className="animate-vellum-enter rounded-2xl border border-border-subtle bg-gradient-to-br from-elevated/90 to-surface p-6 shadow-[inset_0_1px_0_rgba(250,250,250,0.06)] md:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-fg-secondary">
                  <Sparkles className="size-3.5 text-success" aria-hidden="true" />
                  Blindagem Pentest
                </span>
                <span className="tabular-financial rounded-full border border-success/30 bg-[var(--status-success-bg)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-success">
                  27/27 Testes
                </span>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {SECURITY_SPECS.map((spec) => (
                  <div
                    key={spec.label}
                    className="rounded-lg border border-border-subtle/80 bg-canvas/70 px-3 py-2.5"
                  >
                    <dt className="text-[11px] text-fg-muted">{spec.label}</dt>
                    <dd className="tabular-financial mt-0.5 font-mono text-xs font-medium text-fg-primary">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border-subtle bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3">
            <VellumLogo size="sm" />
            <span className="text-xs text-fg-muted">
              Portal de clientes open-source · Custo base 0€
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-fg-secondary">
            <Link
              href="/login"
              className="transition-colors hover:text-fg-primary"
            >
              Área de Cliente
            </Link>
            <Link
              href="/admin/login"
              className="transition-colors hover:text-fg-primary"
            >
              Administração
            </Link>
            <a
              href="https://github.com/radpower/vellum"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-fg-primary"
            >
              Código no GitHub
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
