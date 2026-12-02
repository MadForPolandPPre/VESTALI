import { PageHeader } from "@/components/shared/page-header";
import { createClient } from "@/lib/supabase/server";
import { AiutoGuest } from "./components/AiutoGuest";
import { HelpVolunteerClient } from "./components/HelpVolunteerClient";

export default async function AiutoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Guests: how it works, and a sign-in popup on "ask for help" and "volunteer".
  // Never requests, names or neighborhoods (see "Guest mode" in AGENTS.md).
  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Aiuto e Volontariato"
          description="Chiedi una mano per le attività di tutti i giorni o offri il tuo tempo alla comunità."
        />
        <AiutoGuest />
      </div>
    );
  }

  // Run server-side expiration check on load so expired requests immediately transition
  await supabase.rpc("sync_expired_requests");

  const [
    profileRes,
    volunteerRes,
    requestsRes,
    myOffersRes,
    incomingOffersRes,
    conversationsRes,
    notificationsRes,
    blocksRes,
    reportsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, city, country_code, timezone, is_moderator, terms_accepted_version, terms_accepted_at"
      )
      .eq("id", user.id)
      .single(),
    supabase
      .from("volunteer_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("discoverable_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("volunteer_offers")
      .select("*, request:assistance_requests(id, title, city, scheduled_for, status, private_address)")
      .eq("volunteer_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("volunteer_offers")
      .select("*, volunteer:profiles!volunteer_offers_volunteer_id_fkey(id, full_name, verification_level)")
      .order("created_at", { ascending: false }),
    supabase
      .from("conversations")
      .select(`
        *,
        request:assistance_requests(id, title, status),
        requester:profiles!conversations_requester_id_fkey(id, full_name),
        volunteer:profiles!conversations_volunteer_id_fkey(id, full_name),
        messages(id, sender_id, body, read_at, created_at)
      `)
      .order("last_message_at", { ascending: false }),
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .is("dismissed_at", null)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("user_blocks")
      .select("blocked_id, blocked:profiles!user_blocks_blocked_id_fkey(full_name)")
      .eq("blocker_id", user.id),
    supabase
      .from("moderation_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const profile = profileRes.data ?? {
    id: user.id,
    full_name: null,
    city: "Roma",
    country_code: "IT",
    timezone: "Europe/Rome",
    is_moderator: false,
    terms_accepted_version: null,
    terms_accepted_at: null,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Aiuto e Volontariato"
        description="Chiedi una mano per le attività di tutti i giorni o offri il tuo tempo alla comunità."
      />
      <HelpVolunteerClient
        currentUser={profile}
        requests={(requestsRes.data as any) ?? []}
        volunteerProfile={(volunteerRes.data as any) ?? null}
        myOffers={myOffersRes.data ?? []}
        incomingOffers={incomingOffersRes.data ?? []}
        conversations={conversationsRes.data ?? []}
        notifications={notificationsRes.data ?? []}
        blockedUsers={blocksRes.data ?? []}
        moderationReports={reportsRes.data ?? []}
      />
    </div>
  );
}
