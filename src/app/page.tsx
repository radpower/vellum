import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileText,
  Milestone,
  ShieldCheck,
  Lock,
} from "lucide-react";

const MODULES = [
  {
    icon: Milestone,
    title: "Linha Temporal de Projeto",
    description:
      "Acompanhamento transparente de cada fase — Planeamento, Em Curso, Revisão e Concluído — com percentagem de progresso atualizada em tempo real.",
  },
  {
    icon: FileText,
    title: "Orçamentos com IVA PT",
    description:
      "Cálculo rigoroso no servidor em cêntimos para as taxas de 23%, 13%, 6% ou Isento (Art.º 53.º). Aprovação formal com registo de auditoria imutável.",
  },
  {
    icon: FileCheck2,
    title: "Aprovação de Entregáveis",
    description:
      "Partilha privada de PDFs, imagens e arquivos ZIP com validação de segurança, comentários associados e decisão rastreada pelo cliente.",
  },
  {
    icon: CheckCircle2,
    title: "Cofre de Faturas AT",
    description:
      "Arquivo seguro de faturas emitidas em software certificado pela Autoridade Tributária, com dados de pagamento por IBAN, MB Way e Multibanco.",
  },
  {
    icon: ShieldCheck,
    title: "RGPD & Dados Fiscais PT",
    description:
      "Validação matemática de NIF (módulo 11) e Código Postal XXXX-XXX. Exportação integral de dados em JSON e pedido formal de eliminação de conta.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-fg-primary"
          >
            <span
              className="inline-flex size-7 items-center justify-center rounded-lg border border-border-subtle bg-elevated font-mono text-xs font-semibold text-fg-primary"
              aria-hidden="true"
            >
              V
            </span>
            <span>Vellum</span>
          </Link>

          <nav aria-label="Navegação principal" className="flex items-center gap-2">
            <Link
              href="/admin/login"
              className="press-tactile inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3.5 text-xs font-medium text-fg-secondary transition-colors hover:border-border-interactive hover:bg-hover hover:text-fg-primary"
            >
              <Lock className="size-3.5" aria-hidden="true" />
              Administração
            </Link>
            <Link
              href="/login"
              className="press-tactile inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg transition-opacity hover:opacity-90"
            >
              Área de Cliente
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28 sm:pb-20">
          <div className="animate-vellum-enter max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-medium text-fg-secondary">
              <span
                className="size-1.5 rounded-full bg-success"
                aria-hidden="true"
              />
              Open-Source &amp; Auto-Alojado para Portugal
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-fg-primary sm:text-5xl">
              O portal de clientes rigoroso, pensado para o mercado português.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-fg-secondary sm:text-lg">
              Centralize marcos de projeto, aprovações de orçamentos com IVA
              nacional, revisão de entregáveis e faturas AT num espaço privado
              com isolamento total por cliente e auditoria imutável.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="press-tactile inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90"
              >
                Aceder à Área de Cliente
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/admin/login"
                className="press-tactile inline-flex h-11 items-center gap-2 rounded-lg border border-border-interactive bg-surface px-5 text-sm font-medium text-fg-primary transition-colors hover:bg-hover"
              >
                <Lock className="size-4 text-fg-secondary" aria-hidden="true" />
                Entrar como Administrador
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="modules-heading"
          className="mx-auto max-w-6xl border-t border-border-subtle px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="max-w-xl">
            <h2
              id="modules-heading"
              className="text-xl font-semibold tracking-tight text-fg-primary sm:text-2xl"
            >
              Cinco módulos essenciais, sem complexidade desnecessária
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
              Cada operação crítica é validada no servidor com RLS no PostgreSQL,
              ligações temporárias de 60 segundos e proteção por 2FA na gestão.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <article
                  key={mod.title}
                  className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-6 transition-colors hover:border-border-interactive/60"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-fg-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold tracking-tight text-fg-primary">
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                    {mod.description}
                  </p>
                </article>
              );
            })}

            <article className="animate-vellum-enter flex flex-col justify-between rounded-xl border border-border-subtle bg-elevated/60 p-6">
              <div>
                <p className="font-mono text-xs font-medium uppercase tracking-wider text-fg-muted">
                  Conformidade Técnica
                </p>
                <h3 className="mt-3 text-sm font-semibold tracking-tight text-fg-primary">
                  O Vellum não emite faturas
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                  As faturas devem ser emitidas no seu software certificado pela
                  AT e arquivadas em PDF no Cofre de Faturas para consulta e
                  transferência segura pelo cliente.
                </p>
              </div>
              <p className="mt-4 font-mono text-xs text-fg-muted">
                RLS · TOTP 2FA · Audit Log Append-Only
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-8 text-xs text-fg-muted sm:flex-row sm:items-center sm:px-6">
          <p>Vellum — Portal de Clientes Open-Source para Portugal.</p>
          <p className="font-mono">
            Arquitetura segura · ISO 27001 / RGPD ready
          </p>
        </div>
      </footer>
    </div>
  );
}
