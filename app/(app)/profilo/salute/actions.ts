"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { healthSaveSchema } from "./schema";

export type HealthResult = { ok: true } | { ok: false; error: string };

const GENERIC_ERROR = "Non è stato possibile salvare. Riprova tra qualche minuto.";
const SESSION_ERROR = "La sessione è scaduta. Esci e accedi di nuovo.";

/** Creates or replaces the user's health information. Requires consent. */
export async function saveHealthInfo(input: unknown): Promise<HealthResult> {
  const parsed = healthSaveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? GENERIC_ERROR };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: SESSION_ERROR };

  const { choice, entries } = parsed.data;
  // consent_at and updated_at are set by the database.
  const { error } = await supabase.from("health_info").upsert(
    {
      user_id: user.id,
      no_relevant_conditions: choice === "none",
      entries: choice === "none" ? [] : entries,
    },
    { onConflict: "user_id" },
  );
  if (error) return { ok: false, error: GENERIC_ERROR };

  revalidatePath("/profilo");
  return { ok: true };
}

/** Withdrawing consent deletes all of the user's health information. */
export async function withdrawHealthConsent(): Promise<HealthResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: SESSION_ERROR };

  const { error } = await supabase.from("health_info").delete().eq("user_id", user.id);
  if (error) return { ok: false, error: "Non è stato possibile cancellare i dati. Riprova tra qualche minuto." };

  revalidatePath("/profilo");
  return { ok: true };
}
