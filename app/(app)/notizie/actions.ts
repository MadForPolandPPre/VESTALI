"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { setReadSchema, setSavedSchema } from "./_lib/item-schema";

type Result = { ok: boolean };

function refresh() {
  revalidatePath("/notizie");
  revalidatePath("/notizie/salvati");
  revalidatePath("/notizie/approfondimenti/[slug]", "page");
}

/** Saves an item for later (with a snapshot of its title and link) or removes it. */
export async function setSaved(input: unknown): Promise<Result> {
  const parsed = setSavedSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { saved, item } = parsed.data;
  // Row Level Security also limits both operations to the person's own rows.
  const { error } = saved
    ? await supabase.from("news_saved").upsert(
        {
          user_id: user.id,
          item_key: item.key,
          kind: item.kind,
          title: item.title,
          url: item.url,
          source_name: item.sourceName,
          lang: item.lang,
        },
        { onConflict: "user_id,item_key", ignoreDuplicates: true },
      )
    : await supabase.from("news_saved").delete().eq("user_id", user.id).eq("item_key", item.key);
  if (error) {
    console.error("[notizie] setSaved failed:", error.message);
    return { ok: false };
  }

  refresh();
  return { ok: true };
}

/** Marks an item as read, or as not read again. */
export async function setRead(input: unknown): Promise<Result> {
  const parsed = setReadSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { read, key } = parsed.data;
  const { error } = read
    ? await supabase
        .from("news_read")
        .upsert({ user_id: user.id, item_key: key }, { onConflict: "user_id,item_key", ignoreDuplicates: true })
    : await supabase.from("news_read").delete().eq("user_id", user.id).eq("item_key", key);
  if (error) {
    console.error("[notizie] setRead failed:", error.message);
    return { ok: false };
  }

  refresh();
  return { ok: true };
}
