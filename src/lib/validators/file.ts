export type UploadBucket = "invoices" | "quotes" | "deliverables";

export const ALLOWED_MIME_TYPES: Record<UploadBucket, readonly string[]> = {
  invoices: ["application/pdf"],
  quotes: ["application/pdf"],
  deliverables: [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "application/zip",
  ],
} as const;

export const MAX_FILE_SIZE_BYTES: Record<UploadBucket, number> = {
  invoices: 10 * 1024 * 1024, // 10 MB
  quotes: 10 * 1024 * 1024, // 10 MB
  deliverables: 50 * 1024 * 1024, // 50 MB
} as const;

/**
 * Dangerous extensions strictly rejected across all buckets to prevent Stored XSS.
 */
export const BLOCKED_EXTENSIONS = [
  ".svg",
  ".svgz",
  ".html",
  ".htm",
  ".xhtml",
  ".js",
  ".mjs",
  ".cjs",
] as const;

const ALLOWED_EXTENSIONS_BY_MIME: Record<string, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "application/zip": [".zip"],
};

export interface UploadFileDescriptor {
  name: string;
  type: string;
  size: number;
}

export type FileValidationResult =
  | { valid: true; sanitizedFileName: string }
  | { valid: false; error: string };

function getLowerExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot === -1) return "";
  return fileName.slice(lastDot).toLowerCase();
}

export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "documento";
  return base
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

/**
 * Validates file name extension, MIME type whitelist, and size limit.
 * Explicitly blocks .svg and .html (and related active content formats) against Stored XSS.
 */
export function validateUploadFile(
  file: UploadFileDescriptor,
  bucket: UploadBucket
): FileValidationResult {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { valid: false, error: "O nome do ficheiro é inválido." };
  }

  const lowerName = trimmedName.toLowerCase();
  const ext = getLowerExtension(lowerName);

  // Reject any blocked extension (including double extensions like foo.svg.pdf or direct .svg/.html)
  if (BLOCKED_EXTENSIONS.some((blocked) => ext === blocked || lowerName.endsWith(blocked))) {
    return {
      valid: false,
      error: "Tipo de ficheiro bloqueado por segurança (SVG, HTML e scripts não são permitidos).",
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: "O ficheiro está vazio." };
  }

  const maxSize = MAX_FILE_SIZE_BYTES[bucket];
  if (file.size > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024));
    return {
      valid: false,
      error: `O ficheiro excede o tamanho máximo permitido (${maxMb} MB).`,
    };
  }

  const allowedMimes = ALLOWED_MIME_TYPES[bucket];
  const normalizedMime = file.type.trim().toLowerCase();
  if (!allowedMimes.includes(normalizedMime)) {
    return {
      valid: false,
      error: `Formato de ficheiro não permitido (${normalizedMime || "desconhecido"}).`,
    };
  }

  const expectedExts = ALLOWED_EXTENSIONS_BY_MIME[normalizedMime] ?? [];
  if (!expectedExts.includes(ext)) {
    return {
      valid: false,
      error: "A extensão do ficheiro não corresponde ao tipo MIME declarado.",
    };
  }

  return {
    valid: true,
    sanitizedFileName: sanitizeFileName(trimmedName),
  };
}
