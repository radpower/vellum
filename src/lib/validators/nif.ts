import { z } from "zod";

const VALID_SINGLE_PREFIXES = new Set(["1", "2", "3", "5", "6", "8"]);
const VALID_DOUBLE_PREFIXES = new Set([
  "45",
  "70",
  "71",
  "72",
  "74",
  "75",
  "77",
  "78",
  "79",
  "90",
  "91",
  "98",
  "99",
]);

/**
 * Validates a Portuguese NIF (Número de Identificação Fiscal) using the official
 * prefix rules and modulo-11 check digit algorithm.
 */
export function isValidPortugueseNIF(raw: string): boolean {
  const nif = raw.replace(/\s+/g, "");

  if (!/^\d{9}$/.test(nif)) {
    return false;
  }

  const firstDigit = nif[0];
  const firstTwoDigits = nif.slice(0, 2);

  if (
    !VALID_SINGLE_PREFIXES.has(firstDigit) &&
    !VALID_DOUBLE_PREFIXES.has(firstTwoDigits)
  ) {
    return false;
  }

  let total = 0;
  for (let i = 0; i < 8; i++) {
    total += Number(nif[i]) * (9 - i);
  }

  const remainder = total % 11;
  const checkDigit = remainder < 2 ? 0 : 11 - remainder;

  return checkDigit === Number(nif[8]);
}

export const nifSchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, ""))
  .refine((value) => /^\d{9}$/.test(value), {
    message: "O NIF deve conter exatamente 9 dígitos numéricos.",
  })
  .refine((value) => isValidPortugueseNIF(value), {
    message: "NIF português inválido (falha na verificação matemática módulo 11).",
  });
