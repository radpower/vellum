import { z } from "zod";
import { nifSchema } from "./nif";
import { postalCodeSchema } from "./postal-code";

const DEFAULT_FALLBACK_PATH = "/portal";

/**
 * Prevents Open Redirect vulnerabilities by permitting ONLY relative paths
 * starting with a single forward slash `/`. Rejects `//evil.com`, `/\evil.com`,
 * absolute URLs, and control characters.
 */
export function sanitizeNextRedirect(
  rawNext: string | null | undefined,
  fallback: string = DEFAULT_FALLBACK_PATH
): string {
  if (!rawNext || typeof rawNext !== "string") {
    return fallback;
  }

  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\r\n\t\0\\]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://vellum.local");
    if (parsed.origin !== "http://vellum.local") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export const adminLoginSchema = z.object({
  email: z.email("Introduza um endereço de email válido.").trim().toLowerCase(),
  password: z
    .string()
    .min(1, "A palavra-passe é obrigatória.")
    .max(256, "A palavra-passe excede o limite permitido."),
  next: z.string().optional(),
});

export const clientOtpRequestSchema = z.object({
  email: z.email("Introduza um endereço de email válido.").trim().toLowerCase(),
  next: z.string().optional(),
});

export const clientOtpVerifySchema = z.object({
  email: z.email("Introduza um endereço de email válido.").trim().toLowerCase(),
  token: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "O código de verificação deve ter exatamente 6 dígitos."),
  next: z.string().optional(),
});

/**
 * Strict allowlist schema for client profile updates.
 * Intentionally excludes `role` to prevent mass-assignment privilege escalation.
 */
export const clientProfileUpdateSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "O nome completo deve ter pelo menos 2 caracteres.")
      .max(120, "O nome completo não pode exceder 120 caracteres."),
    company_name: z
      .string()
      .trim()
      .max(160, "A designação da empresa não pode exceder 160 caracteres.")
      .optional()
      .nullable(),
    nif: nifSchema,
    postal_code: postalCodeSchema,
    fiscal_address: z
      .string()
      .trim()
      .min(4, "A morada fiscal é obrigatória.")
      .max(240, "A morada fiscal não pode exceder 240 caracteres."),
    city: z
      .string()
      .trim()
      .min(2, "A localidade é obrigatória.")
      .max(100, "A localidade não pode exceder 100 caracteres."),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{9,20}$/, "Número de telefone inválido.")
      .optional()
      .nullable(),
  })
  .strict();
