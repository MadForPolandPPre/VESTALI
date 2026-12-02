import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserRound } from "lucide-react";
import { Card } from "@/components/shared/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { HealthCard, type HealthView } from "./salute/health-card";
import { parseStoredEntries } from "./salute/schema";
import { LogoutButton } from "./logout-button";
import { VolunteerToggle } from "./volunteer-toggle";

export const metadata: Metadata = { title: "Profilo" };

type Profile = {
  first_name: string;
  last_name: string;
  city: string;
  is_volunteer: boolean;
  age_group: "young" | "senior";
};

const AGE_GROUPS = {
  young: { label: "Giovani", range: "da 18 a 50 anni", className: "bg-secondary-soft text-secondary-strong" },
  senior: { label: "Senior", range: "da 51 anni in su", className: "bg-primary-soft text-primary-strong" },
} as const;

export default async function ProfiloPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/accedi");

  // The view adds age_group, computed from the birth date. RLS: only your own row is visible.
  const [{ data: profile }, { data: healthRow }] = await Promise.all([
    supabase
      .from("profiles_with_age_group")
      .select("first_name, last_name, city, is_volunteer, age_group")
      .eq("id", user.id)
      .maybeSingle<Profile>(),
    // Private health information: RLS returns only the user's own row.
    supabase
      .from("health_info")
      .select("consent_at, updated_at, no_relevant_conditions, entries")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!profile) {
    return (
      <>
        <PageHeader title="Profilo" />
        <EmptyState
          icon={UserRound}
          title="Profilo non trovato"
          description="Non riusciamo a caricare i tuoi dati. Esci e accedi di nuovo; se il problema resta, contatta il team."
          action={<LogoutButton />}
        />
      </>
    );
  }

  const group = AGE_GROUPS[profile.age_group];
  const health: HealthView = healthRow
    ? {
        consentDate: formatDate(healthRow.consent_at),
        updatedDate: formatDate(healthRow.updated_at),
        noRelevantConditions: healthRow.no_relevant_conditions,
        entries: parseStoredEntries(healthRow.entries),
      }
    : null;

  return (
    <>
      <PageHeader title="Profilo" actions={<LogoutButton />} />
      <div className="grid max-w-2xl gap-6">
        <Card title="I tuoi dati">
          <dl className="grid gap-4">
            <div>
              <dt className="text-muted-foreground">Nome e cognome</dt>
              <dd className="text-xl font-bold">
                {profile.first_name} {profile.last_name}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Città</dt>
              <dd className="text-xl font-bold">{profile.city}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Fascia d&apos;età</dt>
              <dd className="mt-1">
                <span className={cn("inline-block rounded-full px-4 py-1 font-bold", group.className)}>
                  {group.label}, {group.range}
                </span>
                <span className="mt-1 block text-muted-foreground">Visibile solo a te.</span>
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Volontariato">
          <VolunteerToggle initial={profile.is_volunteer} />
        </Card>

        <HealthCard health={health} />
      </div>
    </>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "Europe/Rome" }).format(new Date(value));
}
