import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database, UserRole } from "./database.types";

export async function createClient() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Variáveis de ambiente Supabase em falta (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)."
    );
  }

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where mutating cookies is not allowed.
          // Session refresh is handled in proxy/middleware via updateSession().
        }
      },
    },
  });
}

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
  nif: string | null;
  aal: "aal1" | "aal2" | null;
  profile: Database["public"]["Tables"]["profiles"]["Row"];
}

/**
 * Verifies the authenticated user on the server using getUser() (never trusting cookies/getSession alone)
 * and loads the user's profile and MFA Assurance Level (aal1 vs aal2).
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const [{ data: profile }, { data: aalData }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!profile) {
    return null;
  }

  const aal =
    aalData?.currentLevel === "aal2"
      ? "aal2"
      : aalData?.currentLevel === "aal1"
        ? "aal1"
        : null;

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    role: profile.role,
    nif: profile.nif,
    aal,
    profile,
  };
}

/**
 * Enforces BOTH admin role AND mandatory 2FA (aal2) for privileged Server Actions.
 * Throws a safe PT-PT error if either condition fails.
 */
export async function requireAdminAal2(): Promise<AuthContext> {
  const context = await getAuthContext();

  if (!context) {
    throw new Error("Sessão expirada ou inválida. Inicie sessão novamente.");
  }

  if (context.role !== "admin") {
    throw new Error("Acesso negado. Apenas administradores podem executar esta ação.");
  }

  if (context.aal !== "aal2") {
    throw new Error(
      "Autenticação de dois fatores (2FA) obrigatória para aceder à administração."
    );
  }

  return context;
}
