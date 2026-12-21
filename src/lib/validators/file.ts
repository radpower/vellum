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

/**
 * Verifies the actual binary header (magic bytes) of an uploaded file against
 * its declared MIME type, defending against extension/MIME spoofing (e.g.
 * an SVG or HTML payload disguised with a `.pdf` extension).
 */
export function hasValidMagicBytes(
  bytes: Uint8Array,
  mimeType: string
): boolean {
  const normalized = mimeType.trim().toLowerCase();

  switch (normalized) {
    case "application/pdf":
      // %PDF-
      return (
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
      );
    case "image/png":
      // 89 50 4E 47 0D 0A 1A 0A
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case "image/jpeg":
      // FF D8 FF
      return (
        bytes.length >= 3 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff
      );
    case "image/webp":
      // RIFF....WEBP
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    case "application/zip":
      // PK\x03\x04 (standard), PK\x05\x06 (empty), or PK\x07\x08 (spanned)
      return (
        bytes.length >= 4 &&
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
          (bytes[2] === 0x05 && bytes[3] === 0x06) ||
          (bytes[2] === 0x07 && bytes[3] === 0x08))
      );
    default:
      return false;
  }
}
