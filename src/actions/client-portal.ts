"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientProfileUpdateSchema } from "@/lib/validators";

const decisionSchema = z.enum(["approved", "changes_requested"]);
const commentBodySchema = z
  .string()
  .trim()
  .min(1, "O comentário não pode estar vazio.")
  .max(4000, "O comentário não pode exceder 4000 caracteres.");

const optionalCommentSchema = z
  .string()
  .trim()
  .max(4000, "O comentário não pode exceder 4000 caracteres.")
  .optional();

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function getRequestMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  const ipAddress =
    forwarded?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || null;
  const userAgent = hdrs.get("user-agent")?.slice(0, 512) || null;
  return { ipAddress, userAgent };
}

export async function respondToQuoteAction(
  quoteId: string,
  decision: "approved" | "changes_requested",
  comment: string = ""
): Promise<ActionResponse> {
  const parsedId = z.uuid("Identificador de orçamento inválido.").safeParse(quoteId);
  const parsedDecision = decisionSchema.safeParse(decision);
  const parsedComment = optionalCommentSchema.safeParse(comment);

  if (!parsedId.success || !parsedDecision.success || !parsedComment.success) {
    return {
      ok: false,
      error: "Os dados da resposta ao orçamento são inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: "Sessão expirada. Inicie sessão novamente.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  const { error } = await supabase.rpc("respond_to_quote", {
    p_quote_id: parsedId.data,
    p_decision: parsedDecision.data,
    p_comment: parsedComment.data || null,
    p_ip_address: ipAddress,
    p_user_agent: userAgent,
  });

  if (error) {
    return {
      ok: false,
      error:
        error.message || "Não foi possível registar a sua resposta ao orçamento.",
    };
  }

  revalidatePath("/portal");
  revalidatePath("/admin");
  return { ok: true };
}

export async function respondToDeliverableAction(
  deliverableId: string,
  decision: "approved" | "changes_requested",
  comment: string = ""
): Promise<ActionResponse> {
  const parsedId = z
    .uuid("Identificador de entregável inválido.")
    .safeParse(deliverableId);
  const parsedDecision = decisionSchema.safeParse(decision);
  const parsedComment = optionalCommentSchema.safeParse(comment);

  if (!parsedId.success || !parsedDecision.success || !parsedComment.success) {
    return {
      ok: false,
      error: "Os dados da resposta ao entregável são inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: "Sessão expirada. Inicie sessão novamente.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  const { error } = await supabase.rpc("respond_to_deliverable", {
    p_deliverable_id: parsedId.data,
    p_decision: parsedDecision.data,
    p_comment: parsedComment.data || null,
    p_ip_address: ipAddress,
    p_user_agent: userAgent,
  });

  if (error) {
    return {
      ok: false,
      error:
        error.message ||
        "Não foi possível registar a sua resposta ao entregável.",
    };
  }

  revalidatePath("/portal");
  revalidatePath("/admin");
  return { ok: true };
}

export async function addDeliverableCommentAction(
  deliverableId: string,
  body: string
): Promise<ActionResponse> {
  const parsedId = z
    .uuid("Identificador de entregável inválido.")
    .safeParse(deliverableId);
  const parsedBody = commentBodySchema.safeParse(body);

  if (!parsedId.success) {
    return { ok: false, error: "Identificador de entregável inválido." };
  }

  if (!parsedBody.success) {
    return {
      ok: false,
      error:
        parsedBody.error.issues[0]?.message ?? "O comentário é inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: "Sessão expirada. Inicie sessão novamente.",
    };
  }

  const { data: deliverable, error: fetchError } = await supabase
    .from("deliverables")
    .select("id, project_id")
    .eq("id", parsedId.data)
    .single();

  if (fetchError || !deliverable) {
    return {
      ok: false,
      error: "Entregável não encontrado ou sem permissão de acesso.",
    };
  }

  const { error: insertError } = await supabase.from("comments").insert({
    project_id: deliverable.project_id,
    deliverable_id: deliverable.id,
    author_id: user.id,
    body: parsedBody.data,
  });

  if (insertError) {
    return {
      ok: false,
      error: "Não foi possível publicar o comentário.",
    };
  }

  revalidatePath("/portal");
  revalidatePath("/admin");
  return { ok: true };
}

export async function getInvoiceDownloadUrlAction(
  invoiceId: string
): Promise<ActionResponse<{ url: string; fileName: string }>> {
  const parsedId = z.uuid("Identificador de fatura inválido.").safeParse(invoiceId);
  if (!parsedId.success) {
    return { ok: false, error: "Identificador de fatura inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Sessão expirada. Inicie sessão novamente." };
  }

  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .select("id, pdf_storage_path, pdf_file_name")
    .eq("id", parsedId.data)
    .single();

  if (invoiceError || !invoice) {
    return {
      ok: false,
      error: "Fatura não encontrada ou sem permissão de acesso.",
    };
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from("invoices")
    .createSignedUrl(invoice.pdf_storage_path, 60, {
      download: invoice.pdf_file_name,
    });

  if (signedError || !signedData?.signedUrl) {
    return {
      ok: false,
      error: "Não foi possível gerar a ligação segura para transferência.",
    };
  }

  return {
    ok: true,
    data: {
      url: signedData.signedUrl,
      fileName: invoice.pdf_file_name,
    },
  };
}

export async function getDeliverableDownloadUrlAction(
  deliverableId: string
): Promise<ActionResponse<{ url: string; fileName: string }>> {
  const parsedId = z
    .uuid("Identificador de entregável inválido.")
    .safeParse(deliverableId);
  if (!parsedId.success) {
    return { ok: false, error: "Identificador de entregável inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Sessão expirada. Inicie sessão novamente." };
  }

  const { data: deliverable, error: fetchError } = await supabase
    .from("deliverables")
    .select("id, file_path, file_name")
    .eq("id", parsedId.data)
    .single();

  if (fetchError || !deliverable || !deliverable.file_path) {
    return {
      ok: false,
      error: "Ficheiro do entregável não encontrado ou sem permissão de acesso.",
    };
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from("deliverables")
    .createSignedUrl(deliverable.file_path, 60, {
      download: deliverable.file_name ?? true,
    });

  if (signedError || !signedData?.signedUrl) {
    return {
      ok: false,
      error: "Não foi possível gerar a ligação segura para transferência.",
    };
  }

  return {
    ok: true,
    data: {
      url: signedData.signedUrl,
      fileName: deliverable.file_name ?? "entregavel",
    },
  };
}

export async function updateClientProfileAction(
  input: unknown
): Promise<ActionResponse> {
  const parsed = clientProfileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Verifique os dados fiscais introduzidos.",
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

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("email")
    .eq("id", user.id)
    .single();

  // Explicit allowlist update — never pass raw input or `role`.
  const updatePayload = {
    full_name: parsed.data.full_name,
    company_name: parsed.data.company_name ?? null,
    nif: parsed.data.nif,
    postal_code: parsed.data.postal_code,
    fiscal_address: parsed.data.fiscal_address,
    city: parsed.data.city,
    phone: parsed.data.phone ?? null,
  };

  const { error: updateError } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id);

  if (updateError) {
    return {
      ok: false,
      error: "Não foi possível atualizar os seus dados fiscais.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: null,
    actor_id: user.id,
    actor_email: existingProfile?.email ?? user.email ?? "",
    actor_nif: parsed.data.nif,
    entity_type: "profile",
    entity_id: user.id,
    entity_version: null,
    action: "profile.updated",
    metadata: {
      updated_fields: Object.keys(updatePayload),
      postal_code: parsed.data.postal_code,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/portal/privacidade");
  revalidatePath("/portal");
  return { ok: true };
}
