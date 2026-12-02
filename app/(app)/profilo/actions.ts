"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function setVolunteer(input: unknown): Promise<{ ok: boolean }> {
  const parsed = z.boolean().safeParse(input);
  if (!parsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  // Row Level Security also limits this to the user's own row.
  const { error } = await supabase.from("profiles").update({ is_volunteer: parsed.data }).eq("id", user.id);
  if (error) return { ok: false };

  revalidatePath("/profilo");
  return { ok: true };
}
