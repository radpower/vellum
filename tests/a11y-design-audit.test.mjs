import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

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

describe("WCAG 2.1 AA, Design Tokens & 60fps Motion Audit", () => {
  const globalsCss = read("src/app/globals.css");
  const layoutTsx = read("src/app/layout.tsx");
  const toastTsx = read("src/components/ui/toast-provider.tsx");
  const dialogTsx = read("src/components/ui/dialog.tsx");
  const srcUiFiles = walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);

  it("defines exact Vellum design tokens and reduced-motion rules in globals.css", () => {
    for (const token of [
      "--bg-canvas: #09090b;",
      "--bg-surface: #111114;",
      "--bg-elevated: #18181b;",
      "--border-subtle: #27272a;",
      "--border-interactive: #63636e;",
      "--text-primary: #fafafa;",
      "--text-secondary: #a1a1aa;",
      "--text-muted: #8e8e98;",
      "--focus-ring: #60a5fa;",
      "--status-success: #34d399;",
      "--status-warning: #fbbf24;",
      "--status-danger: #f87171;",
      ".tabular-financial",
      ".animate-vellum-enter",
      ".animate-vellum-modal",
      ".press-tactile",
      ".skip-link",
      "prefers-reduced-motion: reduce",
    ]) {
      assert.ok(globalsCss.includes(token), `Missing required token/rule: ${token}`);
    }
    assert.doesNotMatch(globalsCss, /#000000/i, "Pure #000000 is forbidden");
  });

  it("has zero semantic violations (no <div>/<span> with onClick)", () => {
    for (const file of srcUiFiles) {
      const content = fs.readFileSync(file, "utf8");
      const rel = path.relative(ROOT, file);
      assert.doesNotMatch(
        content,
        /<(div|span)\b[^>]*\bonClick\s*=/s,
        `Non-semantic clickable div/span found in ${rel}`
      );
    }
  });

  it("forbids zinc-500 and pure #000000 in all TSX/TS files", () => {
    for (const file of srcUiFiles) {
      const content = fs.readFileSync(file, "utf8");
      const rel = path.relative(ROOT, file);
      assert.doesNotMatch(content, /\bzinc-500\b/, `zinc-500 found in ${rel}`);
      assert.doesNotMatch(content, /#000000\b/i, `Pure #000000 found in ${rel}`);
    }
  });

  it("renders Portuguese skip link, lang='pt-PT', and polite aria-live toast region", () => {
    assert.match(layoutTsx, /lang="pt-PT"/);
    assert.match(layoutTsx, /className="skip-link"/);
    assert.match(layoutTsx, /Saltar para o conteúdo principal/);
    assert.match(toastTsx, /aria-live="polite"/);
    assert.match(toastTsx, /role="status"/);
  });

  it("uses Radix UI Dialog primitive for Escape/Tab focus management and GPU modal motion", () => {
    assert.match(dialogTsx, /Dialog as DialogPrimitive/);
    assert.match(dialogTsx, /animate-vellum-modal/);
    assert.match(dialogTsx, /aria-label="Fechar janela"/);
  });

  it("applies .tabular-financial on financial, NIF, IBAN, and date components", () => {
    for (const rel of [
      "src/components/pt-payment-card.tsx",
      "src/components/quote-card.tsx",
      "src/components/invoice-vault-card.tsx",
      "src/components/milestone-timeline.tsx",
    ]) {
      assert.match(
        read(rel),
        /tabular-financial/,
        `Missing .tabular-financial in ${rel}`
      );
    }
  });
});
