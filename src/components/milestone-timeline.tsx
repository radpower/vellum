import { CheckCircle2, Circle, Clock, Eye } from "lucide-react";
import type {
  Database,
  MilestoneStatus,
  ProjectStatus,
} from "@/lib/supabase/database.types";
import {
  formatPtDate,
  MILESTONE_STATUS_META,
  PROJECT_STATUS_META,
} from "@/components/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type MilestoneRow = Database["public"]["Tables"]["milestones"]["Row"];

export interface MilestoneTimelineProps {
  milestones: MilestoneRow[];
  progressPercent: number;
  projectStatus: ProjectStatus;
}

function MilestoneIcon({ status }: { status: MilestoneStatus }) {
  switch (status) {
    case "completed":
      return (
        <span className="flex size-7 items-center justify-center rounded-full border border-success/30 bg-[var(--status-success-bg)] text-success">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
        </span>
      );
    case "review":
      return (
        <span className="flex size-7 items-center justify-center rounded-full border border-warning/30 bg-[var(--status-warning-bg)] text-warning">
          <Eye className="size-3.5" aria-hidden="true" />
        </span>
      );
    case "in_progress":
      return (
        <span className="flex size-7 items-center justify-center rounded-full border border-border-interactive bg-elevated text-fg-primary">
          <Clock className="size-3.5" aria-hidden="true" />
        </span>
      );
    default:
      return (
        <span className="flex size-7 items-center justify-center rounded-full border border-border-subtle bg-surface text-fg-muted">
          <Circle className="size-3" aria-hidden="true" />
        </span>
      );
  }
}

export function MilestoneTimeline({
  milestones,
  progressPercent,
  projectStatus,
}: MilestoneTimelineProps) {
  const clampedProgress = Math.max(
    0,
    Math.min(100, Math.round(Number.isFinite(progressPercent) ? progressPercent : 0))
  );
  const projectMeta = PROJECT_STATUS_META[projectStatus];
  const sortedMilestones = [...milestones].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  return (
    <section
      aria-labelledby="milestone-timeline-heading"
      className="animate-vellum-enter rounded-xl border border-border-subtle bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="milestone-timeline-heading"
            className="text-sm font-semibold tracking-tight text-fg-primary"
          >
            Cronograma de Marcos
          </h2>
          <p className="mt-0.5 text-xs text-fg-secondary">
            Acompanhamento das fases e datas previstas de entrega.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge variant={projectMeta.badgeVariant}>{projectMeta.label}</Badge>
          <span className="tabular-financial font-mono text-sm font-semibold text-fg-primary">
            {clampedProgress}%
          </span>
        </div>
      </div>

      <div className="mt-4">
        <div
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso geral do projeto"
          className="h-2 w-full overflow-hidden rounded-full border border-border-subtle bg-elevated"
        >
          <div
            className={cn(
              "h-full w-full origin-left rounded-full transition-transform duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
              projectStatus === "completed" ? "bg-success" : "bg-accent"
            )}
            style={{ transform: `scaleX(${clampedProgress / 100})` }}
          />
        </div>
      </div>

      {sortedMilestones.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-border-subtle bg-canvas/40 px-4 py-6 text-center text-sm text-fg-secondary">
          Ainda não existem marcos definidos para este projeto.
        </p>
      ) : (
        <ol
          aria-label="Lista de marcos do projeto"
          className="mt-6 flex flex-col"
        >
          {sortedMilestones.map((milestone, index) => {
            const meta = MILESTONE_STATUS_META[milestone.status];
            const isLast = index === sortedMilestones.length - 1;

            return (
              <li
                key={milestone.id}
                className={cn(
                  "relative flex gap-3.5",
                  !isLast && "pb-5"
                )}
              >
                <div className="relative flex flex-col items-center">
                  <MilestoneIcon status={milestone.status} />
                  {!isLast ? (
                    <span
                      aria-hidden="true"
                      className="mt-1.5 w-px flex-1 bg-border-subtle"
                    />
                  ) : null}
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug text-fg-primary">
                        {milestone.title}
                      </p>
                      {milestone.description ? (
                        <p className="mt-1 text-xs leading-relaxed text-fg-secondary">
                          {milestone.description}
                        </p>
                      ) : null}
                    </div>
                    <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
                    {milestone.due_date ? (
                      <span>
                        Prazo:{" "}
                        <time
                          dateTime={milestone.due_date}
                          className="tabular-financial font-mono text-fg-secondary"
                        >
                          {formatPtDate(milestone.due_date)}
                        </time>
                      </span>
                    ) : null}
                    {milestone.completed_at ? (
                      <span>
                        Concluído em:{" "}
                        <time
                          dateTime={milestone.completed_at}
                          className="tabular-financial font-mono text-success"
                        >
                          {formatPtDate(milestone.completed_at)}
                        </time>
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
