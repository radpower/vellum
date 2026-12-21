import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";
import { describe, it, before, after } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function walkFiles(dir, exts) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

describe("Vector 1 — Privilege Escalation & GDPR Cooldown Protection", () => {
  const sql = read("supabase/migrations/0001_initial_schema.sql");

  it("enables Row Level Security on all 8 core tables", () => {
    const tables = [
      "profiles",
      "projects",
      "milestones",
      "quotes",
      "deliverables",
      "comments",
      "invoices",
      "audit_logs",
    ];
    for (const table of tables) {
      assert.match(
        sql,
        new RegExp(`alter table public\\.${table} enable row level security;`, "i"),
        `RLS missing on table: ${table}`
      );
    }
  });

  it("uses auth.role() (not current_user) in prevent_profile_role_change()", () => {
    const fnMatch = sql.match(
      /create or replace function public\.prevent_profile_role_change[\s\S]*?\$\$;/i
    );
    assert.ok(fnMatch, "prevent_profile_role_change() not found");
    const body = fnMatch[0];
    assert.match(body, /auth\.role\(\)\s+in\s+\('authenticated',\s*'anon'\)/i);
    assert.doesNotMatch(body, /\bcurrent_user\b/i);
  });

  it("blocks direct authenticated/anon updates to profiles.role and last_gdpr_export_at", () => {
    const fnMatch = sql.match(
      /create or replace function public\.prevent_profile_role_change[\s\S]*?\$\$;/i
    );
    assert.ok(fnMatch, "prevent_profile_role_change() not found");
    const body = fnMatch[0];
    assert.match(body, /new\.role\s+is\s+distinct\s+from\s+old\.role/i);
    assert.match(
      body,
      /new\.last_gdpr_export_at\s+is\s+distinct\s+from\s+old\.last_gdpr_export_at/i
    );
    assert.match(body, /vellum\.allow_gdpr_export_update/i);
  });

  it("keeps audit_logs strictly append-only (REVOKE + BEFORE UPDATE/DELETE trigger)", () => {
    assert.match(
      sql,
      /revoke\s+update,\s*delete,\s*truncate\s+on\s+public\.audit_logs\s+from\s+anon,\s*authenticated;/i
    );
    assert.match(
      sql,
      /create trigger trg_prevent_audit_log_mutation[\s\S]*?before update or delete on public\.audit_logs/i
    );
    assert.doesNotMatch(
      sql,
      /create policy[\s\S]*?on public\.audit_logs\s+for\s+(update|delete)/i
    );
  });

  it("enforces atomic 1h cooldown via request_gdpr_export RPC", () => {
    const rpcMatch = sql.match(
      /create or replace function public\.request_gdpr_export[\s\S]*?\$\$;/i
    );
    assert.ok(rpcMatch, "request_gdpr_export() not found");
    assert.match(rpcMatch[0], /interval\s+'1 hour'/i);
    assert.match(rpcMatch[0], /for\s+update/i);
    assert.match(rpcMatch[0], /set_config\('vellum\.allow_gdpr_export_update',\s*'true',\s*true\)/i);
  });
});

describe("Vector 2 — Admin 2FA (aal2) Enforcement", () => {
  const sql = read("supabase/migrations/0001_initial_schema.sql");
  const adminActions = read("src/actions/admin.ts");
  const adminPage = read("src/app/admin/page.tsx");
  const serverLib = read("src/lib/supabase/server.ts");

  it("is_admin_aal2() checks BOTH JWT aal='aal2' AND profiles.role='admin'", () => {
    const fnMatch = sql.match(
      /create or replace function public\.is_admin_aal2[\s\S]*?\$\$;/i
    );
    assert.ok(fnMatch, "is_admin_aal2() not found");
    assert.match(fnMatch[0], /'aal'/i);
    assert.match(fnMatch[0], /'aal2'/i);
    assert.match(fnMatch[0], /p\.role\s*=\s*'admin'/i);
  });

  it("all admin RLS policies call public.is_admin_aal2()", () => {
    const adminPolicies = sql.match(/create policy\s+"[^"]*admin[^"]*"[\s\S]*?;/gi) ?? [];
    assert.ok(adminPolicies.length >= 10, "Expected admin RLS policies");
    for (const policy of adminPolicies) {
      assert.match(
        policy,
        /public\.is_admin_aal2\(\)/i,
        `Admin policy missing is_admin_aal2(): ${policy.slice(0, 80)}`
      );
    }
  });

  it("every exported Server Action in src/actions/admin.ts calls requireAdminAal2()", () => {
    const exportedFns = adminActions.split(/export async function\s+/).slice(1);
    assert.ok(exportedFns.length >= 6, "Expected >= 6 admin server actions");
    for (const fnChunk of exportedFns) {
      const name = fnChunk.match(/^(\w+)/)?.[1] ?? "unknown";
      const bodyStart = fnChunk.slice(0, 450);
      assert.match(
        bodyStart,
        /await requireAdminAal2\(\)/,
        `Admin action "${name}" does not guard entry with requireAdminAal2()`
      );
    }
  });

  it("requireAdminAal2() enforces both role==='admin' and aal==='aal2'", () => {
    assert.match(serverLib, /context\.role\s*!==\s*"admin"/);
    assert.match(serverLib, /context\.aal\s*!==\s*"aal2"/);
  });

  it("admin page server component redirects non-admins and non-aal2 sessions", () => {
    assert.match(adminPage, /auth\.role\s*!==\s*"admin"/);
    assert.match(adminPage, /auth\.aal\s*!==\s*"aal2"/);
    assert.match(adminPage, /redirect\("\/admin\/2fa"\)/);
  });
});

describe("Vector 3 — Stored XSS Prevention (.svg / .html Upload Blocking)", () => {
  const sql = read("supabase/migrations/0001_initial_schema.sql");
  const clientPortal = read("src/actions/client-portal.ts");

  it("keeps all 3 storage buckets strictly private with no svg/html MIME types", () => {
    assert.match(sql, /'invoices'[\s\S]*?false[\s\S]*?array\['application\/pdf'\]/i);
    assert.match(sql, /'quotes'[\s\S]*?false[\s\S]*?array\['application\/pdf'\]/i);
    assert.match(sql, /'deliverables'[\s\S]*?false/i);
    const bucketsSection = sql.slice(sql.indexOf("insert into storage.buckets"));
    assert.doesNotMatch(bucketsSection, /image\/svg\+xml/i);
    assert.doesNotMatch(bucketsSection, /text\/html/i);
    assert.match(bucketsSection, /svg\|svgz\|html\|htm\|xhtml\|js/i);
  });

  it("issues short-lived (60s) signed download URLs with Content-Disposition attachment", () => {
    assert.match(clientPortal, /createSignedUrl\(invoice\.pdf_storage_path,\s*60,\s*\{\s*download:/);
    assert.match(
      clientPortal,
      /createSignedUrl\(deliverable\.file_path,\s*60,\s*\{\s*download:/
    );
  });
});

describe("Vector 4 — Secret Exposure & Static Hygiene", () => {
  const srcFiles = walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);

  it("never uses service_role or SUPABASE_SERVICE_ROLE_KEY in executable code inside src/", () => {
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      const codeOnly = content
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      const rel = path.relative(ROOT, file);
      assert.doesNotMatch(
        codeOnly,
        /service_role|SUPABASE_SERVICE_ROLE_KEY/i,
        `Secret key reference found in code of ${rel}`
      );
    }
  });

  it("never uses dangerouslySetInnerHTML inside src/", () => {
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      const rel = path.relative(ROOT, file);
      assert.doesNotMatch(
        content,
        /dangerouslySetInnerHTML/,
        `dangerouslySetInnerHTML found in ${rel}`
      );
    }
  });

  it("sets strict HTTP security headers in next.config.ts", () => {
    const config = read("next.config.ts");
    assert.match(config, /poweredByHeader:\s*false/);
    assert.match(config, /X-Frame-Options/);
    assert.match(config, /DENY/);
    assert.match(config, /X-Content-Type-Options/);
    assert.match(config, /nosniff/);
    assert.match(config, /Referrer-Policy/);
    assert.match(config, /Content-Security-Policy/);
  });
});

describe("Compiled PT Validators Unit Verification", () => {
  let tmpDir;
  let validators;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vellum-audit-"));
    const tscBin = path.join(ROOT, "node_modules", "typescript", "bin", "tsc");
    execFileSync(
      process.execPath,
      [
        tscBin,
        path.join(ROOT, "src", "lib", "validators", "index.ts"),
        "--outDir",
        tmpDir,
        "--module",
        "commonjs",
        "--moduleResolution",
        "node",
        "--target",
        "es2022",
        "--esModuleInterop",
        "--strict",
        "--skipLibCheck",
      ],
      { stdio: "pipe" }
    );
    process.env.NODE_PATH = path.join(ROOT, "node_modules");
    const Module = createRequire(import.meta.url)("node:module");
    Module._initPaths();
    const req = createRequire(import.meta.url);
    validators = req(path.join(tmpDir, "index.js"));
  });

  after(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("validates Portuguese NIF modulo-11 check digits", () => {
    for (const valid of ["509442013", "514283904", "516390244", "234567899"]) {
      assert.equal(validators.isValidPortugueseNIF(valid), true);
    }
    for (const invalid of ["123456788", "509442010", "000000000", "409442013", "50944201"]) {
      assert.equal(validators.isValidPortugueseNIF(invalid), false);
    }
  });

  it("validates Portuguese postal codes (XXXX-XXX)", () => {
    assert.equal(validators.postalCodeSchema.safeParse("1200-109").success, true);
    assert.equal(validators.postalCodeSchema.safeParse("1200109").success, false);
  });

  it("computes PT VAT accurately for 23%, 13%, 6%, and exempt_art53", () => {
    assert.equal(validators.calculateVatCents(10000, "normal_23"), 2300);
    assert.equal(validators.calculateVatCents(10000, "intermediate_13"), 1300);
    assert.equal(validators.calculateVatCents(10000, "reduced_6"), 600);
    assert.equal(validators.calculateVatCents(10000, "exempt_art53"), 0);
  });

  it("blocks .svg, .html, .htm, .xhtml, .js uploads and mismatched MIME", () => {
    assert.equal(
      validators.validateUploadFile(
        { name: "FT-2026-001.pdf", type: "application/pdf", size: 2048 },
        "invoices"
      ).valid,
      true
    );
    for (const [name, type] of [
      ["xss.svg", "image/svg+xml"],
      ["xss.html", "text/html"],
      ["spoof.svg", "application/pdf"],
      ["script.js", "application/javascript"],
      ["wrong.png", "image/png"],
    ]) {
      assert.equal(
        validators.validateUploadFile({ name, type, size: 1000 }, "invoices").valid,
        false,
        `Expected upload blocked: ${name}`
      );
    }
    assert.equal(
      validators.validateUploadFile(
        { name: "xss.svg", type: "image/svg+xml", size: 1000 },
        "deliverables"
      ).valid,
      false
    );
  });

  it("verifies binary magic bytes against spoofed file contents", () => {
    const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const validZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const validWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const fakeSvgAsPdf = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const fakeHtmlAsPng = new TextEncoder().encode("<html><script>alert(1)</script></html>");

    assert.equal(validators.hasValidMagicBytes(validPdf, "application/pdf"), true);
    assert.equal(validators.hasValidMagicBytes(validPng, "image/png"), true);
    assert.equal(validators.hasValidMagicBytes(validJpeg, "image/jpeg"), true);
    assert.equal(validators.hasValidMagicBytes(validZip, "application/zip"), true);
    assert.equal(validators.hasValidMagicBytes(validWebp, "image/webp"), true);
    assert.equal(validators.hasValidMagicBytes(fakeSvgAsPdf, "application/pdf"), false);
    assert.equal(validators.hasValidMagicBytes(fakeHtmlAsPng, "image/png"), false);
    assert.equal(validators.hasValidMagicBytes(validPdf, "image/svg+xml"), false);
  });

  it("prevents Open Redirect and mass-assignment of role", () => {
    assert.equal(validators.sanitizeNextRedirect("/portal/privacidade"), "/portal/privacidade");
    assert.equal(validators.sanitizeNextRedirect("https://evil.example"), "/portal");
    assert.equal(validators.sanitizeNextRedirect("//evil.example"), "/portal");
    assert.equal(validators.sanitizeNextRedirect("/\\evil.example"), "/portal");

    const parsed = validators.clientProfileUpdateSchema.safeParse({
      full_name: "Cliente Teste",
      nif: "514283904",
      postal_code: "1200-195",
      fiscal_address: "Largo do Carmo 18",
      city: "Lisboa",
      role: "admin",
    });
    assert.equal(parsed.success, false);
  });
});
