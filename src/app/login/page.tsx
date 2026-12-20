import { Suspense } from "react";
import { sanitizeNextRedirect } from "@/lib/validators";
import { ClientLoginForm } from "./login-client";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const safeNext = sanitizeNextRedirect(params.next, "/portal");
  return <ClientLoginForm initialNext={safeNext} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12"
    >
      <Suspense
        fallback={
          <div className="h-80 w-full max-w-md animate-pulse rounded-xl border border-border-subtle bg-surface" />
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
