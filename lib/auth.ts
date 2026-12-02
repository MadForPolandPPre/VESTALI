// Auth helpers for Server Components and Server Actions. Server only.
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** The logged-in user, or null for guests. Use it in pages that guests may open. */
export async function getOptionalUser(): Promise<User | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/**
 * For Server Actions that write data. Returns the user and a Supabase client,
 * or null for guests: then return LOGIN_REQUIRED.
 *
 *   const auth = await requireUser();
 *   if (!auth) return LOGIN_REQUIRED;
 *   const { supabase, user } = auth;
 */
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

export type LoginRequiredResult = { ok: false; loginRequired: true; error: string };

/** What a write action returns to a guest. The page then shows the "Serve un account" dialog. */
export const LOGIN_REQUIRED: LoginRequiredResult = {
  ok: false,
  loginRequired: true,
  error: "Serve un account per farlo. Accedi o registrati.",
};
