import { AppShell } from "@/components/shared/app-shell";
import { getOptionalUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Guests may open the public sections (see PUBLIC_PAGES in lib/supabase/proxy.ts).
  // Pages that need an account check it themselves, e.g. /profilo.
  const user = await getOptionalUser();
  return <AppShell isLoggedIn={!!user}>{children}</AppShell>;
}
