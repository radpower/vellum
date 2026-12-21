export { isValidPortugueseNIF, nifSchema } from "./nif";
export { POSTAL_CODE_REGEX, postalCodeSchema } from "./postal-code";
export {
  VAT_REGIMES,
  vatRegimeSchema,
  calculateVatCents,
  calculateQuoteTotals,
  quoteLineItemSchema,
  createQuoteSchema,
  type VatRegimeCode,
} from "./vat";
export {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  BLOCKED_EXTENSIONS,
  sanitizeFileName,
  validateUploadFile,
  hasValidMagicBytes,
  type UploadBucket,
  type UploadFileDescriptor,
  type FileValidationResult,
} from "./file";
export {
  sanitizeNextRedirect,
  adminLoginSchema,
  clientOtpRequestSchema,
  clientOtpVerifySchema,
  clientProfileUpdateSchema,
} from "./auth";
