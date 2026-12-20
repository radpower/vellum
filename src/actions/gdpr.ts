"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const deletionReasonSchema = z
  .string()
  .trim()
  .max(1000, "O motivo não pode exceder 1000 caracteres.")
  .optional();

export interface GdprExportResult {
  ok: boolean;
  error?: string;
  exportedAt?: string;
  jsonPayload?: string;
}

export interface GdprDeletionResult {
  ok: boolean;
  error?: string;
  requestedAt?: string;
}

async function getRequestMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  const ipAddress =
    forwarded?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || null;
  const userAgent = hdrs.get("user-agent")?.slice(0, 512) || null;
  return { ipAddress, userAgent };
}

export async function exportMyDataAction(): Promise<GdprExportResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Sessão expirada. Inicie sessão novamente." };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  // Atomically checks the 1-hour cooldown, updates last_gdpr_export_at,
  // and records an immutable audit_logs entry.
  const { data: exportedAt, error: rpcError } = await supabase.rpc(
    "request_gdpr_export",
    {
      p_ip_address: ipAddress,
      p_user_agent: userAgent,
    }
  );

  if (rpcError || !exportedAt) {
    const rawMsg = rpcError?.message ?? "";
    const isCooldown =
      rawMsg.toLowerCase().includes("uma vez por hora") ||
      rawMsg.toLowerCase().includes("cooldown");

    return {
      ok: false,
      error: isCooldown
        ? "A exportação de dados RGPD está limitada a uma vez por hora. Tente novamente mais tarde."
        : rawMsg || "Não foi possível exportar os seus dados neste momento.",
    };
  }

  const [{ data: profile }, { data: projects }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("projects")
      .select("*")
      .eq("client_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const projectIds = (projects ?? []).map((p) => p.id);

  let milestones: unknown[] = [];
  let quotes: unknown[] = [];
  let deliverables: unknown[] = [];
  let comments: unknown[] = [];
  let invoices: unknown[] = [];

  if (projectIds.length > 0) {
    const [
      milestonesRes,
      quotesRes,
      deliverablesRes,
      commentsRes,
      invoicesRes,
    ] = await Promise.all([
      supabase
        .from("milestones")
        .select("*")
        .in("project_id", projectIds)
        .order("sort_order", { ascending: true }),
      supabase
        .from("quotes")
        .select("*")
        .in("project_id", projectIds)
        .neq("status", "draft")
        .order("created_at", { ascending: false }),
      supabase
        .from("deliverables")
        .select("*")
        .in("project_id", projectIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("comments")
        .select("*")
        .in("project_id", projectIds)
        .order("created_at", { ascending: true }),
      supabase
        .from("invoices")
        .select("*")
        .in("project_id", projectIds)
        .order("issue_date", { ascending: false }),
    ]);

    milestones = milestonesRes.data ?? [];
    quotes = quotesRes.data ?? [];
    deliverables = deliverablesRes.data ?? [];
    comments = commentsRes.data ?? [];
    invoices = invoicesRes.data ?? [];
  }

  const { data: auditLogs } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("actor_id", user.id)
    .order("created_at", { ascending: false });

  const exportBundle = {
    schema_version: "1.0",
    exported_at: exportedAt,
    gdpr_basis: "Artigo 20.º do RGPD (Direito de portabilidade dos dados)",
    profile: profile ?? null,
    projects: projects ?? [],
    milestones,
    quotes,
    deliverables,
    comments,
    invoices,
    audit_logs: auditLogs ?? [],
  };

  revalidatePath("/portal/privacidade");

  return {
    ok: true,
    exportedAt,
    jsonPayload: JSON.stringify(exportBundle, null, 2),
  };
}

export async function requestAccountDeletionAction(
  reason?: string
): Promise<GdprDeletionResult> {
  const parsedReason = deletionReasonSchema.safeParse(reason);
  if (!parsedReason.success) {
    return {
      ok: false,
      error: parsedReason.error.issues[0]?.message ?? "Motivo inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Sessão expirada. Inicie sessão novamente." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, nif")
    .eq("id", user.id)
    .single();

  const requestedAt = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ deletion_requested_at: requestedAt })
    .eq("id", user.id);

  if (updateError) {
    return {
      ok: false,
      error: "Não foi possível registar o pedido de eliminação de conta.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: null,
    actor_id: user.id,
    actor_email: profile?.email ?? user.email ?? "",
    actor_nif: profile?.nif ?? null,
    entity_type: "gdpr",
    entity_id: user.id,
    entity_version: null,
    action: "gdpr.deletion_requested",
    metadata: {
      requested_at: requestedAt,
      reason: parsedReason.data || null,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/portal/privacidade");

  return {
    ok: true,
    requestedAt,
  };
}
