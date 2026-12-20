import { z } from "zod";

export const VAT_REGIMES = {
  normal_23: {
    code: "normal_23",
    rate: 0.23,
    label: "IVA 23% (Taxa Normal)",
  },
  intermediate_13: {
    code: "intermediate_13",
    rate: 0.13,
    label: "IVA 13% (Taxa Intermédia)",
  },
  reduced_6: {
    code: "reduced_6",
    rate: 0.06,
    label: "IVA 6% (Taxa Reduzida)",
  },
  exempt_art53: {
    code: "exempt_art53",
    rate: 0,
    label: "Isento - Art.º 53.º",
  },
} as const;

export type VatRegimeCode = keyof typeof VAT_REGIMES;

export const vatRegimeSchema = z.enum([
  "normal_23",
  "intermediate_13",
  "reduced_6",
  "exempt_art53",
]);

/**
 * Calculates Portuguese VAT in integer cents from a subtotal in integer cents.
 * Always returns 0 for `exempt_art53`.
 */
export function calculateVatCents(
  subtotalCents: number,
  regime: VatRegimeCode
): number {
  if (!Number.isInteger(subtotalCents) || subtotalCents < 0) {
    throw new Error("O subtotal em cêntimos deve ser um número inteiro não negativo.");
  }

  const rate = VAT_REGIMES[regime].rate;
  if (rate === 0) {
    return 0;
  }

  return Math.round(subtotalCents * rate);
}

export function calculateQuoteTotals(
  lineItems: ReadonlyArray<{ quantity: number; unit_price_cents: number }>,
  regime: VatRegimeCode
): { subtotalCents: number; vatCents: number; totalCents: number } {
  const subtotalCents = lineItems.reduce(
    (sum, item) => sum + Math.round(item.quantity * item.unit_price_cents),
    0
  );
  const vatCents = calculateVatCents(subtotalCents, regime);
  return {
    subtotalCents,
    vatCents,
    totalCents: subtotalCents + vatCents,
  };
}

export const quoteLineItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "A descrição da linha é obrigatória.")
    .max(240, "A descrição da linha não pode exceder 240 caracteres."),
  quantity: z
    .number()
    .positive("A quantidade deve ser superior a zero.")
    .max(10000, "A quantidade excede o limite permitido."),
  unit_price_cents: z
    .number()
    .int("O preço unitário deve ser expresso em cêntimos inteiros.")
    .min(0, "O preço unitário não pode ser negativo."),
});

export const createQuoteSchema = z.object({
  project_id: z.uuid("Identificador de projeto inválido."),
  quote_number: z
    .string()
    .trim()
    .min(3, "O número do orçamento é obrigatório.")
    .max(60, "O número do orçamento não pode exceder 60 caracteres."),
  title: z
    .string()
    .trim()
    .min(3, "O título do orçamento é obrigatório.")
    .max(160, "O título não pode exceder 160 caracteres."),
  description: z.string().trim().max(2000).optional(),
  valid_until: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "A data de validade deve usar o formato AAAA-MM-DD."),
  vat_regime: vatRegimeSchema,
  line_items: z
    .array(quoteLineItemSchema)
    .min(1, "Adicione pelo menos uma linha ao orçamento.")
    .max(100, "O orçamento não pode ter mais de 100 linhas."),
});
