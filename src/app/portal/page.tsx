import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient, getAuthContext } from "@/lib/supabase/server";
import type { CommentWithAuthor } from "@/components/format";
import { ClientPortalView } from "./portal-client";

async function PortalContent() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login?next=/portal");
  }

  const supabase = await createClient();

  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .eq("client_id", auth.userId)
    .order("created_at", { ascending: false });

  const safeProjects = projects ?? [];
  const projectIds = safeProjects.map((p) => p.id);

  let milestones: Awaited<ReturnType<typeof loadMilestones>> = [];
  let quotes: Awaited<ReturnType<typeof loadQuotes>> = [];
  let deliverables: Awaited<ReturnType<typeof loadDeliverables>> = [];
  let invoices: Awaited<ReturnType<typeof loadInvoices>> = [];
  let comments: Awaited<ReturnType<typeof loadComments>> = [];

  async function loadMilestones() {
    const { data } = await supabase
      .from("milestones")
      .select("*")
      .in("project_id", projectIds)
      .order("sort_order", { ascending: true });
    return data ?? [];
  }

  async function loadQuotes() {
    const { data } = await supabase
      .from("quotes")
      .select("*")
      .in("project_id", projectIds)
      .neq("status", "draft")
      .order("created_at", { ascending: false });
    return data ?? [];
  }

  async function loadDeliverables() {
    const { data } = await supabase
      .from("deliverables")
      .select("*")
      .in("project_id", projectIds)
      .order("created_at", { ascending: false });
    return data ?? [];
  }

  async function loadInvoices() {
    const { data } = await supabase
      .from("invoices")
      .select("*")
      .in("project_id", projectIds)
      .order("issue_date", { ascending: false });
    return data ?? [];
  }

  async function loadComments() {
    const { data } = await supabase
      .from("comments")
      .select("*")
      .in("project_id", projectIds)
      .order("created_at", { ascending: true });
    return data ?? [];
  }

  if (projectIds.length > 0) {
    [milestones, quotes, deliverables, invoices, comments] = await Promise.all([
      loadMilestones(),
      loadQuotes(),
      loadDeliverables(),
      loadInvoices(),
      loadComments(),
    ]);
  }

  const commentsByQuote: Record<string, CommentWithAuthor[]> = {};
  const commentsByDeliverable: Record<string, CommentWithAuthor[]> = {};

  for (const row of comments) {
    const isSelf = row.author_id === auth.userId;
    const item: CommentWithAuthor = {
      id: row.id,
      body: row.body,
      created_at: row.created_at,
      author_name: isSelf
        ? auth.profile.full_name || "Cliente"
        : "Equipa Vellum",
      author_role: isSelf ? "client" : "admin",
    };

    if (row.quote_id) {
      commentsByQuote[row.quote_id] = [
        ...(commentsByQuote[row.quote_id] ?? []),
        item,
      ];
    }

    if (row.deliverable_id) {
      commentsByDeliverable[row.deliverable_id] = [
        ...(commentsByDeliverable[row.deliverable_id] ?? []),
        item,
      ];
    }
  }

  return (
    <ClientPortalView
      profile={auth.profile}
      projects={safeProjects}
      milestones={milestones}
      quotes={quotes}
      deliverables={deliverables}
      invoices={invoices}
      commentsByQuote={commentsByQuote}
      commentsByDeliverable={commentsByDeliverable}
    />
  );
}

export default function PortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas p-8">
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="h-12 w-64 animate-pulse rounded-lg bg-surface" />
            <div className="h-24 w-full animate-pulse rounded-xl bg-surface" />
            <div className="h-64 w-full animate-pulse rounded-xl bg-surface" />
          </div>
        </div>
      }
    >
      <PortalContent />
    </Suspense>
  );
}
