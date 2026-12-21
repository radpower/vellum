"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient, requireAdminAal2 } from "@/lib/supabase/server";
import type {
  InvoiceStatus,
  MilestoneStatus,
  ProjectStatus,
  VatRegime,
} from "@/lib/supabase/database.types";
import {
  calculateQuoteTotals,
  createQuoteSchema,
  hasValidMagicBytes,
  validateUploadFile,
} from "@/lib/validators";

const milestoneStatusSchema = z.enum([
  "planning",
  "in_progress",
  "review",
  "completed",
]);

const invoiceStatusSchema = z.enum(["unpaid", "paid", "overdue"]);

const vatRegimeSchema = z.enum([
  "normal_23",
  "intermediate_13",
  "reduced_6",
  "exempt_art53",
]);

const createProjectSchema = z.object({
  client_id: z.uuid("Selecione um cliente válido."),
  name: z
    .string()
    .trim()
    .min(3, "O nome do projeto deve ter pelo menos 3 caracteres.")
    .max(160, "O nome do projeto não pode exceder 160 caracteres."),
  description: z.string().trim().max(2000).optional(),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data de início inválida.")
    .optional()
    .or(z.literal("")),
  target_end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data prevista de conclusão inválida.")
    .optional()
    .or(z.literal("")),
});

export interface AdminActionResult<T = undefined> {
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

function getSafeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export async function createProjectAction(
  formData: FormData
): Promise<AdminActionResult<{ projectId: string }>> {
  let admin;
  try {
    admin = await requireAdminAal2();
  } catch (error) {
    return {
      ok: false,
      error: getSafeErrorMessage(error, "Acesso negado."),
    };
  }

  const parsed = createProjectSchema.safeParse({
    client_id: String(formData.get("client_id") ?? ""),
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? "") || undefined,
    start_date: String(formData.get("start_date") ?? ""),
    target_end_date: String(formData.get("target_end_date") ?? ""),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Verifique os dados do novo projeto.",
    };
  }

  if (
    parsed.data.start_date &&
    parsed.data.target_end_date &&
    parsed.data.target_end_date < parsed.data.start_date
  ) {
    return {
      ok: false,
      error: "A data prevista de conclusão não pode ser anterior à data de início.",
    };
  }

  const supabase = await createClient();

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .insert({
      client_id: parsed.data.client_id,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      status: "planning",
      progress_percent: 0,
      start_date: parsed.data.start_date || null,
      target_end_date: parsed.data.target_end_date || null,
      created_by: admin.userId,
    })
    .select("id")
    .single();

  if (projectError || !project) {
    return {
      ok: false,
      error: "Não foi possível criar o projeto.",
    };
  }

  const defaultMilestones: ReadonlyArray<{
    title: string;
    description: string;
    status: MilestoneStatus;
    sort_order: number;
  }> = [
    {
      title: "Planeamento",
      description: "Levantamento de requisitos, âmbito e calendário de execução.",
      status: "planning",
      sort_order: 1,
    },
    {
      title: "Em Curso",
      description: "Desenvolvimento e execução técnica das tarefas previstas.",
      status: "planning",
      sort_order: 2,
    },
    {
      title: "Revisão",
      description: "Validação de entregáveis e recolha de feedback do cliente.",
      status: "planning",
      sort_order: 3,
    },
    {
      title: "Concluído",
      description: "Aprovação final, entrega de ativos e fecho do projeto.",
      status: "planning",
      sort_order: 4,
    },
  ];

  const { error: milestonesError } = await supabase
    .from("milestones")
    .insert(
      defaultMilestones.map((milestone) => ({
        project_id: project.id,
        title: milestone.title,
        description: milestone.description,
        status: milestone.status,
        sort_order: milestone.sort_order,
      }))
    );

  if (milestonesError) {
    return {
      ok: false,
      error: "Projeto criado, mas falhou a criação dos marcos iniciais.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: project.id,
    actor_id: admin.userId,
    actor_email: admin.email,
    actor_nif: admin.nif,
    entity_type: "project",
    entity_id: project.id,
    entity_version: null,
    action: "project.created",
    metadata: {
      name: parsed.data.name,
      client_id: parsed.data.client_id,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: true, data: { projectId: project.id } };
}

export async function updateMilestoneStatusAction(
  milestoneId: string,
  status: MilestoneStatus
): Promise<AdminActionResult> {
  let admin;
  try {
    admin = await requireAdminAal2();
  } catch (error) {
    return {
      ok: false,
      error: getSafeErrorMessage(error, "Acesso negado."),
    };
  }

  const parsedId = z
    .uuid("Identificador de marco inválido.")
    .safeParse(milestoneId);
  const parsedStatus = milestoneStatusSchema.safeParse(status);

  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "Dados do marco inválidos." };
  }

  const supabase = await createClient();

  const { data: milestone, error: updateError } = await supabase
    .from("milestones")
    .update({
      status: parsedStatus.data,
      completed_at:
        parsedStatus.data === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", parsedId.data)
    .select("id, project_id, title, status")
    .single();

  if (updateError || !milestone) {
    return {
      ok: false,
      error: "Não foi possível atualizar o estado do marco.",
    };
  }

  const { data: projectMilestones } = await supabase
    .from("milestones")
    .select("status")
    .eq("project_id", milestone.project_id);

  const list = projectMilestones ?? [];
  const total = list.length;
  const completedCount = list.filter((m) => m.status === "completed").length;
  const inReviewCount = list.filter((m) => m.status === "review").length;
  const inProgressCount = list.filter((m) => m.status === "in_progress").length;

  const progressPercent =
    total > 0 ? Math.round((completedCount / total) * 100) : 0;

  let nextProjectStatus: ProjectStatus = "planning";
  if (total > 0 && completedCount === total) {
    nextProjectStatus = "completed";
  } else if (inProgressCount > 0) {
    nextProjectStatus = "in_progress";
  } else if (inReviewCount > 0) {
    nextProjectStatus = "review";
  } else if (completedCount > 0) {
    nextProjectStatus = "in_progress";
  }

  await supabase
    .from("projects")
    .update({
      progress_percent: progressPercent,
      status: nextProjectStatus,
    })
    .eq("id", milestone.project_id);

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: milestone.project_id,
    actor_id: admin.userId,
    actor_email: admin.email,
    actor_nif: admin.nif,
    entity_type: "project",
    entity_id: milestone.project_id,
    entity_version: null,
    action: "milestone.status_updated",
    metadata: {
      milestone_id: milestone.id,
      milestone_title: milestone.title,
      new_status: parsedStatus.data,
      project_progress_percent: progressPercent,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: true };
}

export async function createQuoteAction(
  payload: unknown
): Promise<AdminActionResult<{ quoteId: string }>> {
  let admin;
  try {
    admin = await requireAdminAal2();
  } catch (error) {
    return {
      ok: false,
      error: getSafeErrorMessage(error, "Acesso negado."),
    };
  }

  const parsed = createQuoteSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Verifique os dados do orçamento.",
    };
  }

  // Strictly recompute all totals server-side — never trust client totals.
  const { subtotalCents, vatCents, totalCents } = calculateQuoteTotals(
    parsed.data.line_items,
    parsed.data.vat_regime
  );

  const supabase = await createClient();

  const { data: quote, error: insertError } = await supabase
    .from("quotes")
    .insert({
      project_id: parsed.data.project_id,
      quote_number: parsed.data.quote_number,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      version: 1,
      status: "sent",
      valid_until: parsed.data.valid_until,
      line_items: parsed.data.line_items,
      subtotal_cents: subtotalCents,
      vat_regime: parsed.data.vat_regime,
      vat_cents: vatCents,
      total_cents: totalCents,
      currency: "EUR",
    })
    .select("id, version")
    .single();

  if (insertError || !quote) {
    const isDuplicate = insertError?.code === "23505";
    return {
      ok: false,
      error: isDuplicate
        ? "Já existe um orçamento com esse número."
        : "Não foi possível criar o orçamento.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: parsed.data.project_id,
    actor_id: admin.userId,
    actor_email: admin.email,
    actor_nif: admin.nif,
    entity_type: "quote",
    entity_id: quote.id,
    entity_version: quote.version,
    action: "quote.created",
    metadata: {
      quote_number: parsed.data.quote_number,
      title: parsed.data.title,
      subtotal_cents: subtotalCents,
      vat_regime: parsed.data.vat_regime,
      vat_cents: vatCents,
      total_cents: totalCents,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: true, data: { quoteId: quote.id } };
}

export async function uploadInvoiceAction(
  formData: FormData
): Promise<AdminActionResult<{ invoiceId: string }>> {
  let admin;
  try {
    admin = await requireAdminAal2();
  } catch (error) {
    return {
      ok: false,
      error: getSafeErrorMessage(error, "Acesso negado."),
    };
  }

  const projectId = String(formData.get("project_id") ?? "").trim();
  const invoiceNumber = String(formData.get("invoice_number") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const issueDate = String(formData.get("issue_date") ?? "").trim();
  const dueDate = String(formData.get("due_date") ?? "").trim();
  const rawAmountEuros = String(formData.get("amount_euros") ?? "")
    .trim()
    .replace(",", ".");
  const vatRegimeRaw = String(formData.get("vat_regime") ?? "normal_23").trim();
  const paymentIban = String(formData.get("payment_iban") ?? "").trim() || null;
  const paymentMbway =
    String(formData.get("payment_mbway") ?? "").trim() || null;
  const paymentEntity =
    String(formData.get("payment_entity") ?? "").trim() || null;
  const paymentReference =
    String(formData.get("payment_reference") ?? "").trim() || null;
  const fileEntry = formData.get("file");

  if (!z.uuid().safeParse(projectId).success) {
    return { ok: false, error: "Selecione um projeto válido." };
  }

  if (invoiceNumber.length < 3 || invoiceNumber.length > 80) {
    return {
      ok: false,
      error: "O número da fatura AT deve ter entre 3 e 80 caracteres.",
    };
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(issueDate) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)
  ) {
    return { ok: false, error: "As datas de emissão e vencimento são inválidas." };
  }

  if (dueDate < issueDate) {
    return {
      ok: false,
      error: "A data de vencimento não pode ser anterior à data de emissão.",
    };
  }

  const amountNumber = Number(rawAmountEuros);
  if (!Number.isFinite(amountNumber) || amountNumber < 0) {
    return { ok: false, error: "O valor da fatura em euros é inválido." };
  }
  const amountCents = Math.round(amountNumber * 100);

  const parsedVat = vatRegimeSchema.safeParse(vatRegimeRaw);
  if (!parsedVat.success) {
    return { ok: false, error: "Regime de IVA inválido." };
  }

  if (!(fileEntry instanceof File)) {
    return { ok: false, error: "Selecione o ficheiro PDF da fatura AT." };
  }

  const validation = validateUploadFile(
    { name: fileEntry.name, type: fileEntry.type, size: fileEntry.size },
    "invoices"
  );

  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const storagePath = `${projectId}/${Date.now()}-${validation.sanitizedFileName}`;
  const supabase = await createClient();

  const fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
  if (!hasValidMagicBytes(fileBytes, "application/pdf")) {
    return {
      ok: false,
      error: "Conteúdo do ficheiro inválido. Envie um PDF oficial válido.",
    };
  }

  const { error: uploadError } = await supabase.storage
    .from("invoices")
    .upload(storagePath, fileBytes, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: "Não foi possível carregar o ficheiro PDF da fatura.",
    };
  }

  const { data: invoice, error: insertError } = await supabase
    .from("invoices")
    .insert({
      project_id: projectId,
      invoice_number: invoiceNumber,
      description,
      issue_date: issueDate,
      due_date: dueDate,
      amount_cents: amountCents,
      vat_regime: parsedVat.data as VatRegime,
      currency: "EUR",
      status: "unpaid",
      pdf_storage_path: storagePath,
      pdf_file_name: validation.sanitizedFileName,
      payment_iban: paymentIban,
      payment_mbway: paymentMbway,
      payment_entity: paymentEntity,
      payment_reference: paymentReference,
    })
    .select("id")
    .single();

  if (insertError || !invoice) {
    await supabase.storage.from("invoices").remove([storagePath]);
    const isDuplicate = insertError?.code === "23505";
    return {
      ok: false,
      error: isDuplicate
        ? "Já existe uma fatura com esse número."
        : "Não foi possível registar a fatura no cofre.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: projectId,
    actor_id: admin.userId,
    actor_email: admin.email,
    actor_nif: admin.nif,
    entity_type: "invoice",
    entity_id: invoice.id,
    entity_version: null,
    action: "invoice.uploaded",
    metadata: {
      invoice_number: invoiceNumber,
      amount_cents: amountCents,
      vat_regime: parsedVat.data,
      pdf_file_name: validation.sanitizedFileName,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: true, data: { invoiceId: invoice.id } };
}

export async function updateInvoiceStatusAction(
  invoiceId: string,
  status: InvoiceStatus
): Promise<AdminActionResult> {
  let admin;
  try {
    admin = await requireAdminAal2();
  } catch (error) {
    return {
      ok: false,
      error: getSafeErrorMessage(error, "Acesso negado."),
    };
  }

  const parsedId = z
    .uuid("Identificador de fatura inválido.")
    .safeParse(invoiceId);
  const parsedStatus = invoiceStatusSchema.safeParse(status);

  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "Dados de atualização da fatura inválidos." };
  }

  const supabase = await createClient();

  const { data: invoice, error: updateError } = await supabase
    .from("invoices")
    .update({
      status: parsedStatus.data,
      paid_at:
        parsedStatus.data === "paid" ? new Date().toISOString() : null,
    })
    .eq("id", parsedId.data)
    .select("id, project_id, invoice_number, status")
    .single();

  if (updateError || !invoice) {
    return {
      ok: false,
      error: "Não foi possível atualizar o estado da fatura.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: invoice.project_id,
    actor_id: admin.userId,
    actor_email: admin.email,
    actor_nif: admin.nif,
    entity_type: "invoice",
    entity_id: invoice.id,
    entity_version: null,
    action: "invoice.status_updated",
    metadata: {
      invoice_number: invoice.invoice_number,
      new_status: parsedStatus.data,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: true };
}

export async function uploadDeliverableAction(
  formData: FormData
): Promise<AdminActionResult<{ deliverableId: string }>> {
  let admin;
  try {
    admin = await requireAdminAal2();
  } catch (error) {
    return {
      ok: false,
      error: getSafeErrorMessage(error, "Acesso negado."),
    };
  }

  const projectId = String(formData.get("project_id") ?? "").trim();
  const rawMilestoneId = String(formData.get("milestone_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const rawVersion = Number(formData.get("version") ?? "1");
  const fileEntry = formData.get("file");

  if (!z.uuid().safeParse(projectId).success) {
    return { ok: false, error: "Selecione um projeto válido." };
  }

  const milestoneId =
    rawMilestoneId && z.uuid().safeParse(rawMilestoneId).success
      ? rawMilestoneId
      : null;

  if (title.length < 2 || title.length > 160) {
    return {
      ok: false,
      error: "O título do entregável deve ter entre 2 e 160 caracteres.",
    };
  }

  const version =
    Number.isInteger(rawVersion) && rawVersion >= 1 ? rawVersion : 1;

  if (!(fileEntry instanceof File)) {
    return { ok: false, error: "Selecione o ficheiro do entregável." };
  }

  const validation = validateUploadFile(
    { name: fileEntry.name, type: fileEntry.type, size: fileEntry.size },
    "deliverables"
  );

  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const storagePath = `${projectId}/${Date.now()}-${validation.sanitizedFileName}`;
  const supabase = await createClient();

  const fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
  if (!hasValidMagicBytes(fileBytes, fileEntry.type)) {
    return {
      ok: false,
      error:
        "O conteúdo binário do ficheiro não corresponde ao formato declarado.",
    };
  }

  const { error: uploadError } = await supabase.storage
    .from("deliverables")
    .upload(storagePath, fileBytes, {
      contentType: fileEntry.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: "Não foi possível carregar o ficheiro do entregável.",
    };
  }

  const { data: deliverable, error: insertError } = await supabase
    .from("deliverables")
    .insert({
      project_id: projectId,
      milestone_id: milestoneId,
      title,
      description,
      version,
      status: "pending_review",
      file_path: storagePath,
      file_name: validation.sanitizedFileName,
      file_mime_type: fileEntry.type,
      file_size_bytes: fileEntry.size,
    })
    .select("id")
    .single();

  if (insertError || !deliverable) {
    await supabase.storage.from("deliverables").remove([storagePath]);
    return {
      ok: false,
      error: "Não foi possível registar o entregável.",
    };
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  await supabase.from("audit_logs").insert({
    project_id: projectId,
    actor_id: admin.userId,
    actor_email: admin.email,
    actor_nif: admin.nif,
    entity_type: "deliverable",
    entity_id: deliverable.id,
    entity_version: version,
    action: "deliverable.uploaded",
    metadata: {
      title,
      file_name: validation.sanitizedFileName,
      file_mime_type: fileEntry.type,
      file_size_bytes: fileEntry.size,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: true, data: { deliverableId: deliverable.id } };
}
