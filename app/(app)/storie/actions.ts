"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { REPORT_REASONS, STORY_TOPICS, STORY_TYPES } from "@/lib/stories/constants";
import { checkStoryContent } from "@/lib/stories/moderation";

const storySchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(10, "Scrivi almeno 10 caratteri.")
      .max(1000, "Massimo 1.000 caratteri."),
    story_type: z.enum(STORY_TYPES, { message: "Scegli un tipo di storia." }),
    topics: z
      .array(z.enum(STORY_TOPICS))
      .min(1, "Scegli almeno un argomento.")
      .max(3, "Puoi scegliere al massimo 3 argomenti."),
    tip: z
      .string()
      .trim()
      .max(120, "Il consiglio può avere al massimo 120 caratteri.")
      .optional()
      .or(z.literal("")),
    signature_mode: z.enum(["first_name", "anonymous"]),
    is_over_50: z.boolean().default(false),
    written_on_behalf: z.boolean().default(false),
    behalf_name: z.string().trim().max(60).optional().or(z.literal("")),
    behalf_consent: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.written_on_behalf) {
      if (!data.behalf_name || data.behalf_name.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["behalf_name"],
          message: "Inserisci il nome o uno pseudonimo della persona.",
        });
      }
      if (!data.behalf_consent) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["behalf_consent"],
          message: "Conferma che la persona ha dato il suo consenso.",
        });
      }
    }
  });

export interface StoryActionResult {
  ok: boolean;
  error?: string;
  flagged?: boolean;
  explanation?: string | null;
  isSelfHarm?: boolean;
}

export async function createOrUpdateStoryAction(
  storyId: string | null,
  rawInput: unknown
): Promise<StoryActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Devi accedere per pubblicare una storia." };
  }

  const parsed = storySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Controlla i campi compilati.",
    };
  }

  const data = parsed.data;
  const combinedText = `${data.body}\n${data.tip ?? ""}`;
  const modResult = await checkStoryContent(combinedText);

  // Resolve first name safely from profile or auth metadata (never expose full name/city/birth_date)
  let firstName = "Membro";
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const rawFirst =
    (profile as { first_name?: string | null; full_name?: string | null } | null)?.first_name ??
    (profile as { first_name?: string | null; full_name?: string | null } | null)?.full_name?.split(" ")[0] ??
    (user.user_metadata?.first_name as string | undefined);

  if (rawFirst && rawFirst.trim()) {
    firstName = rawFirst.trim().split(/\s+/)[0];
  }

  const authorSignature = data.written_on_behalf
    ? data.behalf_name!.trim()
    : data.signature_mode === "anonymous"
      ? "Anonimo"
      : firstName;

  const payload = {
    author_id: user.id,
    author_signature: authorSignature,
    is_over_50: data.is_over_50,
    written_on_behalf: data.written_on_behalf,
    behalf_name: data.written_on_behalf ? data.behalf_name!.trim() : null,
    behalf_consent: data.written_on_behalf ? data.behalf_consent : false,
    story_type: data.story_type,
    topics: data.topics,
    body: data.body,
    tip: data.tip ? data.tip : null,
    status: modResult.flagged ? ("in_revisione" as const) : ("published" as const),
    moderation_reason: modResult.flagged ? modResult.explanation : null,
    updated_at: new Date().toISOString(),
  };

  if (storyId) {
    const { error } = await supabase
      .from("stories")
      .update(payload)
      .eq("id", storyId)
      .eq("author_id", user.id);

    if (error) {
      return { ok: false, error: "Impossibile aggiornare la storia." };
    }
  } else {
    const { error } = await supabase.from("stories").insert(payload);
    if (error) {
      return { ok: false, error: "Impossibile salvare la storia." };
    }
  }

  revalidatePath("/storie");

  if (modResult.flagged) {
    return {
      ok: true,
      flagged: true,
      explanation: modResult.explanation,
      isSelfHarm: modResult.isSelfHarm,
    };
  }

  return { ok: true };
}

export async function deleteStoryAction(storyId: string): Promise<{ ok: boolean; error?: string }> {
  const idParsed = z.string().uuid().safeParse(storyId);
  if (!idParsed.success) return { ok: false, error: "Storia non valida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Accesso richiesto." };

  const { error } = await supabase
    .from("stories")
    .delete()
    .eq("id", idParsed.data)
    .eq("author_id", user.id);

  if (error) return { ok: false, error: "Impossibile eliminare la storia." };

  revalidatePath("/storie");
  return { ok: true };
}

export async function toggleHelpfulAction(storyId: string): Promise<{ ok: boolean }> {
  const idParsed = z.string().uuid().safeParse(storyId);
  if (!idParsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { data: existing } = await supabase
    .from("story_helpful")
    .select("story_id")
    .eq("user_id", user.id)
    .eq("story_id", idParsed.data)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("story_helpful")
      .delete()
      .eq("user_id", user.id)
      .eq("story_id", idParsed.data);
  } else {
    await supabase
      .from("story_helpful")
      .insert({ user_id: user.id, story_id: idParsed.data });
  }

  revalidatePath("/storie");
  return { ok: true };
}

export async function toggleSaveStoryAction(storyId: string): Promise<{ ok: boolean }> {
  const idParsed = z.string().uuid().safeParse(storyId);
  if (!idParsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { data: existing } = await supabase
    .from("story_saves")
    .select("story_id")
    .eq("user_id", user.id)
    .eq("story_id", idParsed.data)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("story_saves")
      .delete()
      .eq("user_id", user.id)
      .eq("story_id", idParsed.data);
  } else {
    await supabase
      .from("story_saves")
      .insert({ user_id: user.id, story_id: idParsed.data });
  }

  revalidatePath("/storie");
  return { ok: true };
}

export async function addTipToHabitsAction(
  storyId: string,
  tipText: string
): Promise<{ ok: boolean; error?: string }> {
  const parsed = z
    .object({
      storyId: z.string().uuid(),
      tipText: z.string().trim().min(1).max(120),
    })
    .safeParse({ storyId, tipText });

  if (!parsed.success) return { ok: false, error: "Consiglio non valido." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Accesso richiesto." };

  const { error } = await supabase.from("habit_suggestions").upsert(
    {
      user_id: user.id,
      story_id: parsed.data.storyId,
      tip_text: parsed.data.tipText,
    },
    { onConflict: "user_id,story_id" }
  );

  if (error) return { ok: false, error: "Impossibile salvare il consiglio." };

  revalidatePath("/storie");
  return { ok: true };
}

export async function reportStoryAction(
  storyId: string,
  reason: string
): Promise<{ ok: boolean; error?: string }> {
  const parsed = z
    .object({
      storyId: z.string().uuid(),
      reason: z.enum(REPORT_REASONS),
    })
    .safeParse({ storyId, reason });

  if (!parsed.success) return { ok: false, error: "Motivo non valido." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Accesso richiesto." };

  const { error } = await supabase.from("story_reports").insert({
    reporter_id: user.id,
    story_id: parsed.data.storyId,
    reason: parsed.data.reason,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Hai già segnalato questa storia." };
    }
    return { ok: false, error: "Impossibile inviare la segnalazione." };
  }

  revalidatePath("/storie");
  return { ok: true };
}

export async function saveUserTopicsAction(topics: string[]): Promise<{ ok: boolean }> {
  const parsed = z.array(z.enum(STORY_TOPICS)).safeParse(topics);
  if (!parsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  await supabase.from("user_story_topics").upsert(
    {
      user_id: user.id,
      topics: parsed.data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  revalidatePath("/storie");
  return { ok: true };
}
