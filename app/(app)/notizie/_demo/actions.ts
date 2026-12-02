"use server";

// TEMPORARY DEMO ONLY: see personas.ts.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_COOKIE, DEMO_PERSONAS } from "./personas";

const personaSchema = z.enum(DEMO_PERSONAS.map((p) => p.id) as [string, ...string[]]);

export async function chooseDemoPersona(formData: FormData) {
  const parsed = personaSchema.safeParse(formData.get("persona"));
  if (parsed.success) {
    (await cookies()).set(DEMO_COOKIE, parsed.data, {
      path: "/notizie",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  // Start again without filters: the new persona may not have the topic that was selected.
  redirect("/notizie");
}
