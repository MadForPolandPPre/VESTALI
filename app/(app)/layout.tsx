import { redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // proxy.ts already redirects logged-out users; this is a second safety net.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/accedi");

  return <AppShell>{children}</AppShell>;
}
