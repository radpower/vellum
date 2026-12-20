import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/supabase/server";
import { PrivacyClient } from "./privacy-client";

async function PrivacyContent() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login?next=/portal/privacidade");
  }

  return <PrivacyClient profile={auth.profile} />;
}

export default function PrivacyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas p-8">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="h-10 w-56 animate-pulse rounded-lg bg-surface" />
            <div className="h-80 w-full animate-pulse rounded-xl bg-surface" />
          </div>
        </div>
      }
    >
      <PrivacyContent />
    </Suspense>
  );
}
