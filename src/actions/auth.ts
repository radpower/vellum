"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  adminLoginSchema,
  clientOtpRequestSchema,
  clientOtpVerifySchema,
  sanitizeNextRedirect,
} from "@/lib/validators";

const NEUTRAL_OTP_MESSAGE =
  "Se o endereço de email estiver registado, receberá um código de verificação de 6 dígitos dentro de instantes.";

export interface OtpRequestResult {
  ok: boolean;
  message?: string;
  error?: string;
  email?: string;
  next?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export async function requestClientOtpAction(
  formData: FormData
): Promise<OtpRequestResult> {
  const rawEmail = formData.get("email");
  const rawNext = formData.get("next");

  const parsed = clientOtpRequestSchema.safeParse({
    email: typeof rawEmail === "string" ? rawEmail : "",
    next: typeof rawNext === "string" ? rawNext : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Introduza um endereço de email válido.",
    };
  }

  const safeNext = sanitizeNextRedirect(parsed.data.next, "/portal");

  try {
    const supabase = await createClient();
    await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        shouldCreateUser: false,
      },
    });
  } catch {
    // Anti-enumeration: swallow upstream lookup failures so attackers cannot
    // infer whether an email address exists in the system.
  }

  return {
    ok: true,
    message: NEUTRAL_OTP_MESSAGE,
    email: parsed.data.email,
    next: safeNext,
  };
}

export async function verifyClientOtpAction(
  formData: FormData
): Promise<AuthActionResult> {
  const rawEmail = formData.get("email");
  const rawToken = formData.get("token");
  const rawNext = formData.get("next");

  const parsed = clientOtpVerifySchema.safeParse({
    email: typeof rawEmail === "string" ? rawEmail : "",
    token: typeof rawToken === "string" ? rawToken : "",
    next: typeof rawNext === "string" ? rawNext : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Verifique o email e o código de 6 dígitos.",
    };
  }

  const safeNext = sanitizeNextRedirect(parsed.data.next, "/portal");
  const supabase = await createClient();

  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: "email",
  });

  if (error) {
    return {
      ok: false,
      error:
        "Código de verificação inválido ou expirado. Peça um novo código e tente novamente.",
    };
  }

  redirect(safeNext);
}

export async function adminLoginAction(
  formData: FormData
): Promise<AuthActionResult> {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");
  const rawNext = formData.get("next");

  const parsed = adminLoginSchema.safeParse({
    email: typeof rawEmail === "string" ? rawEmail : "",
    password: typeof rawPassword === "string" ? rawPassword : "",
    next: typeof rawNext === "string" ? rawNext : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Verifique as credenciais introduzidas.",
    };
  }

  const supabase = await createClient();
  const { data: authData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

  if (signInError || !authData.user) {
    return {
      ok: false,
      error: "Credenciais inválidas.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: "Credenciais inválidas.",
    };
  }

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (aalData?.currentLevel !== "aal2") {
    redirect("/admin/2fa");
  }

  const safeNext = sanitizeNextRedirect(parsed.data.next, "/admin");
  redirect(safeNext.startsWith("/admin") ? safeNext : "/admin");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
