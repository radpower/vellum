import { z } from "zod";

export const POSTAL_CODE_REGEX = /^\d{4}-\d{3}$/;

export const postalCodeSchema = z
  .string()
  .trim()
  .regex(POSTAL_CODE_REGEX, {
    message: "O Código Postal deve seguir o formato português XXXX-XXX (ex.: 1200-109).",
  });
