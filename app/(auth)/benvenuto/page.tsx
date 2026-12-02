import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HealthIntro } from "@/app/(app)/profilo/salute/health-intro";
import { Card } from "@/components/shared/card";
import { safeReturnTo } from "@/lib/return-to";
import { createClient } from "@/lib/supabase/server";
import { HealthStep } from "./health-step";

export const metadata: Metadata = { title: "La tua salute" };

// Registration step 3. The account was created at step 2, so this page needs a login
// (proxy.ts already protects it) and skipping it can never block registration.
type Props = { searchParams: Promise<{ next?: string | string[] }> };

export default async function BenvenutoPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const returnTo = safeReturnTo(Array.isArray(next) ? next[0] : next) ?? "/home";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/accedi");

  return (
    <Card>
      <p className="font-bold text-muted-foreground">Passo 3 di 3</p>
      <h1 className="mt-1 mb-4 text-3xl font-bold">La tua salute (facoltativo)</h1>
      <p className="mb-4">Il tuo account è pronto. Se vuoi, aggiungi qualche informazione sulla tua salute.</p>
      <HealthIntro />
      <HealthStep returnTo={returnTo} />
    </Card>
  );
}
