import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const standaloneDir = path.join(root, ".next", "standalone");
const staticSrc = path.join(root, ".next", "static");
const staticDest = path.join(standaloneDir, ".next", "static");
const publicSrc = path.join(root, "public");
const publicDest = path.join(standaloneDir, "public");

if (!fs.existsSync(standaloneDir)) {
  console.error(
    "Erro: .next/standalone não existe. Confirme que next.config.ts tem output: 'standalone' e corra 'next build'."
  );
  process.exit(1);
}

if (fs.existsSync(staticSrc)) {
  fs.mkdirSync(path.dirname(staticDest), { recursive: true });
  fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
  console.log("Copiado .next/static -> .next/standalone/.next/static");
}

if (fs.existsSync(publicSrc)) {
  fs.cpSync(publicSrc, publicDest, { recursive: true, force: true });
  console.log("Copiado public/ -> .next/standalone/public");
}

// Write ONLY public NEXT_PUBLIC_* variables into .next/standalone/.env
// so Next.js Server Components/Actions always have Supabase config at runtime.
// NEVER copy secret/private environment variables into the desktop bundle.
const publicVars = new Map();

const envLocalPath = path.join(root, ".env.local");
if (fs.existsSync(envLocalPath)) {
  const lines = fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (key.startsWith("NEXT_PUBLIC_") && value) {
      publicVars.set(key, value);
    }
  }
}

for (const [key, value] of Object.entries(process.env)) {
  if (key.startsWith("NEXT_PUBLIC_") && value) {
    publicVars.set(key, value);
  }
}

if (publicVars.size > 0) {
  const envOut = Array.from(publicVars.entries())
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  fs.writeFileSync(path.join(standaloneDir, ".env"), `${envOut}\n`, "utf8");
  console.log(
    `Escritas ${publicVars.size} variáveis NEXT_PUBLIC_* -> .next/standalone/.env`
  );
}

console.log("Preparação standalone concluída.");
