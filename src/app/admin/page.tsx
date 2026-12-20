import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient, getAuthContext } from "@/lib/supabase/server";
import { AdminDashboardClient } from "./admin-client";

async function AdminContent() {
  const auth = await getAuthContext();
  if (!auth || auth.role !== "admin") {
    redirect("/admin/login");
  }
  if (auth.aal !== "aal2") {
    redirect("/admin/2fa");
  }

  const supabase = await createClient();

  const [
    clientsRes,
    projectsRes,
    milestonesRes,
    quotesRes,
    deliverablesRes,
    invoicesRes,
    auditLogsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "client")
      .order("full_name", { ascending: true }),
    supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("milestones")
      .select("*")
      .order("sort_order", { ascending: true }),
    supabase
      .from("quotes")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("deliverables")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("invoices")
      .select("*")
      .order("issue_date", { ascending: false }),
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <AdminDashboardClient
      adminEmail={auth.email}
      clients={clientsRes.data ?? []}
      projects={projectsRes.data ?? []}
      milestones={milestonesRes.data ?? []}
      quotes={quotesRes.data ?? []}
      deliverables={deliverablesRes.data ?? []}
      invoices={invoicesRes.data ?? []}
      auditLogs={auditLogsRes.data ?? []}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas p-8">
          <div className="mx-auto max-w-7xl space-y-4">
            <div className="h-12 w-64 animate-pulse rounded-lg bg-surface" />
            <div className="h-10 w-full animate-pulse rounded-lg bg-surface" />
            <div className="h-72 w-full animate-pulse rounded-xl bg-surface" />
          </div>
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
