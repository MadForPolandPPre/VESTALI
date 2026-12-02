"use server";

import { revalidatePath } from "next/cache";
import { LOGIN_REQUIRED, requireUser } from "@/lib/auth";
import { getItem } from "./_lib/catalog";
import { currentYearMonth, isFutureMonth, toIsoDate } from "./_lib/schedule";
import { YEARS_BACK, deleteReminderSchema, saveReminderSchema, type ReminderFormState } from "./_lib/schema";

const GENERIC_ERROR = "Non siamo riusciti a salvare. Controlla la connessione e riprova.";

function error(message: string, field?: "month" | "year"): ReminderFormState {
  return { status: "error", message, field, at: Date.now() };
}

/** Saves (or changes) the month of the last test or vaccine for one item. */
export async function saveReminder(_prev: ReminderFormState, formData: FormData): Promise<ReminderFormState> {
  const parsed = saveReminderSchema.safeParse({
    item: formData.get("item"),
    month: formData.get("month"),
    year: formData.get("year"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const key = issue?.path[0];
    const field = key === "month" || key === "year" ? key : undefined;
    return error(issue?.message ?? GENERIC_ERROR, field);
  }

  const { item, month, year } = parsed.data;
  const today = currentYearMonth();
  if (isFutureMonth({ year, month }, today)) return error("La data non può essere nel futuro.", "month");
  if (year < today.year - YEARS_BACK) return error("Scegli un anno dall’elenco.", "year");

  // Guests (and expired sessions) get the shared "Serve un account" message.
  const auth = await requireUser();
  if (!auth) return error(LOGIN_REQUIRED.error);
  const { supabase, user } = auth;

  // Row Level Security also limits this to the user's own rows.
  const { error: dbError } = await supabase.from("prevention_reminders").upsert(
    {
      user_id: user.id,
      item_code: item,
      last_done: toIsoDate({ year, month }),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,item_code" },
  );
  if (dbError) {
    console.error("[prevenzione] Could not save reminder:", dbError.message);
    return error(GENERIC_ERROR);
  }

  revalidatePath("/prevenzione");
  return { status: "saved", message: `Promemoria salvato: ${getItem(item).title}.`, at: Date.now() };
}

/** Removes the reminder for one item. */
export async function deleteReminder(_prev: ReminderFormState, formData: FormData): Promise<ReminderFormState> {
  const parsed = deleteReminderSchema.safeParse({ item: formData.get("item") });
  if (!parsed.success) return error(GENERIC_ERROR);

  // Guests (and expired sessions) get the shared "Serve un account" message.
  const auth = await requireUser();
  if (!auth) return error(LOGIN_REQUIRED.error);
  const { supabase, user } = auth;

  const { error: dbError } = await supabase
    .from("prevention_reminders")
    .delete()
    .eq("user_id", user.id)
    .eq("item_code", parsed.data.item);
  if (dbError) {
    console.error("[prevenzione] Could not delete reminder:", dbError.message);
    return error("Non siamo riusciti a eliminare il promemoria. Riprova.");
  }

  revalidatePath("/prevenzione");
  return { status: "deleted", message: `Promemoria eliminato: ${getItem(parsed.data.item).title}.`, at: Date.now() };
}
