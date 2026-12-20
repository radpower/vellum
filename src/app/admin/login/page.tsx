import { Suspense } from "react";
import { sanitizeNextRedirect } from "@/lib/validators";
import { AdminLoginForm } from "./admin-login-client";

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function AdminLoginContent({ searchParams }: AdminLoginPageProps) {
  const params = await searchParams;
  const safeNext = sanitizeNextRedirect(params.next, "/admin");
  return <AdminLoginForm initialNext={safeNext} />;
}

export default function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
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
        <AdminLoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
