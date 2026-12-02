import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Sun, TriangleAlert, Wind } from "lucide-react";
import { Card } from "@/components/shared/card";
import { PageHeader } from "@/components/shared/page-header";
import { adviceSchema } from "@/lib/home/advice";
import { getActiveAlerts } from "@/lib/home/alerts";
import { addDays, lastDays, romeDate, romeHour, todayLong } from "@/lib/home/dates";
import { BUILT_IN_HABITS, builtInHabit, logKey, type LogMap, type TrackedHabit } from "@/lib/home/habits";
import { selectNudges, type DismissedNudges } from "@/lib/home/nudges";
import { preventionForAge } from "@/lib/home/prevention";
import { getTodayWeather } from "@/lib/home/weather";
import { itemSentence } from "@/lib/home/voice-shared";
import { getOptionalUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ageInYears } from "@/lib/validation";
import { Call112 } from "./call-112";
import { EmergencyButtons, EmergencyCall } from "./emergency-call";
import { GuestHome } from "./guest-home";
import { HabitsCard } from "./habits-card";
import { NudgesCard } from "./nudges-card";
import { PlanCard, type SavedPlan } from "./plan-card";
import { SettingsCard } from "./settings-card";
import { ShowMore } from "./show-more";
import { StoryTipsCard } from "./story-tips-card";
import { readStoryTips } from "./story-tips";
import { ShowAll } from "./show-all";
import { TodayAdvice } from "./today-advice";
import { ViewSwitch } from "./view-switch";
import { VoiceCard } from "./voice-card";
import { VoiceBusyProvider } from "./voice-context";

export const metadata: Metadata = { title: "Home" };

function greeting(hour: number) {
  if (hour >= 5 && hour < 13) return "Buongiorno";
  if (hour >= 13 && hour < 18) return "Buon pomeriggio";
  return "Buonasera";
}

export default async function HomePage() {
  // Guests get a welcome page; members see their Home exactly as before.
  const user = await getOptionalUser();
  if (!user) return <GuestHome />;
  const supabase = await createClient();

  const today = romeDate();
  const week = lastDays(7, today);

  const [{ data: profile }, { data: habitRows }, { data: logRows }, { data: planRow }, { data: settings }, tips] =
    await Promise.all([
      supabase
        .from("profiles_with_age_group")
        .select("first_name, birth_date, city, age_group")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.from("user_habits").select("habit_key, kind, label, active, created_at").eq("user_id", user.id),
      supabase
        .from("habit_logs")
        .select("habit_key, log_date, value")
        .eq("user_id", user.id)
        .gte("log_date", week[0])
        .lte("log_date", today),
      supabase.from("daily_plans").select("plan_text, advice").eq("user_id", user.id).eq("plan_date", today).maybeSingle(),
      supabase.from("home_settings").select("*").eq("user_id", user.id).maybeSingle(),
      readStoryTips(supabase, user.id),
    ]);

  const city: string = profile?.city ?? "";
  const [weather, alerts] = await Promise.all([city ? getTodayWeather(city) : Promise.resolve(null), getActiveAlerts(city)]);
  const heatAlert = alerts.some((a) => a.kind === "heat");

  // Habits and logs
  const habits: TrackedHabit[] = (habitRows ?? []).flatMap((row) => {
    const custom = String(row.habit_key).startsWith("custom_");
    const def = custom ? { key: String(row.habit_key), label: String(row.label ?? ""), kind: "yesno" as const } : builtInHabit(row.habit_key);
    return def ? [{ ...def, active: !!row.active, custom, createdAt: String(row.created_at) }] : [];
  });
  const order = (h: TrackedHabit) => (h.custom ? 100 : BUILT_IN_HABITS.findIndex((b) => b.key === h.key));
  habits.sort((a, b) => order(a) - order(b));
  const logs: LogMap = {};
  for (const row of logRows ?? []) logs[logKey(row.log_date, row.habit_key)] = Number(row.value);

  const nudges = selectNudges({
    today,
    logs,
    tracked: habits.filter((h) => h.active).map((h) => ({ key: h.key, since: romeDate(new Date(h.createdAt)) })),
    heatAlert,
    dismissed: (settings?.dismissed_nudges as DismissedNudges) ?? {},
  });

  // Today's saved plan: shown again on reload, without calling the AI.
  const savedAdvice = planRow?.plan_text ? adviceSchema.safeParse(planRow.advice) : null;
  const saved: SavedPlan =
    planRow?.plan_text && savedAdvice?.success
      ? {
          plan: planRow.plan_text,
          advice: savedAdvice.data,
          source: planRow.advice?.source === "ai" ? "ai" : "fallback",
          limitReached: !!planRow.advice?.limitReached,
        }
      : null;

  // Prevention reminders, by age computed on the server.
  const prevention = profile?.birth_date ? preventionForAge(ageInYears(profile.birth_date)) : [];

  // Weather and nudges sit behind "Mostra di più"; the hint says what is inside.
  const extras = [
    weather ? "il meteo di oggi" : null,
    nudges.length === 1 ? "1 consiglio per te" : nudges.length > 1 ? `${nudges.length} consigli per te` : null,
  ].filter((part): part is string => part !== null);
  const extrasHint = extras.length > 0 ? capitalize(extras.join(" e ")) : "";

  // "Vista semplice": chosen in home_settings, otherwise on for Senior users and off for Young users.
  const simple: boolean =
    typeof settings?.simple_view === "boolean" ? settings.simple_view : profile?.age_group === "senior";

  const greetingTitle = `${greeting(romeHour())}${profile?.first_name ? `, ${profile.first_name}` : ""}`;

  const alertBanners = (
    <>
      {alerts.map((alert) => (
          <div key={alert.id} role="alert" className="flex gap-3 rounded-xl border-2 border-warning bg-warning-soft p-4 sm:p-5">
            <TriangleAlert aria-hidden="true" className="mt-1 size-7 shrink-0 text-warning-strong" />
            <div>
              <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
                {alert.title}
                {alert.demo && (
                  <span className="rounded-full bg-warning px-3 py-0.5 text-sm font-bold text-warning-foreground">Demo</span>
                )}
              </p>
              <p className="mt-1">{alert.message}</p>
            </div>
          </div>
        ))}
    </>
  );

  // Check-in cards, weekly view and the other cards: the full Home ("Mostra tutto" in the simple view).
  const otherCards = (
    <>
      <HabitsCard habits={habits} logs={logs} today={today} yesterday={addDays(today, -1)} week={week} />

        {extras.length > 0 && (
          <ShowMore hint={extrasHint}>
            {weather && (
              <section aria-labelledby="meteo-oggi" className="rounded-xl border border-border bg-card px-5 py-4 sm:px-6">
                <h2 id="meteo-oggi" className="text-xl leading-snug">
                  Oggi a {weather.place}
                </h2>
                <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
                  <div className="flex items-center gap-2">
                    <Sun aria-hidden="true" className="size-6 shrink-0 text-primary-strong" />
                    <dt>Massima</dt>
                    <dd className="font-bold">{weather.maxTemp} °C</dd>
                  </div>
                  {weather.aqiLabel && (
                    <div className="flex items-center gap-2">
                      <Wind aria-hidden="true" className="size-6 shrink-0 text-primary-strong" />
                      <dt>Aria</dt>
                      <dd className="font-bold">{weather.aqiLabel}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-2 text-sm text-muted-foreground">
                  Dati:{" "}
                  <a href="https://open-meteo.com/" className="underline underline-offset-4" target="_blank" rel="noopener noreferrer">
                    Open-Meteo
                  </a>
                </p>
              </section>
            )}
            {nudges.length > 0 && <NudgesCard nudges={nudges} />}
          </ShowMore>
        )}

        {tips !== null && (
          <StoryTipsCard tips={tips} trackedLabels={habits.filter((h) => h.custom && h.active).map((h) => h.label)} />
        )}

        {prevention.length > 0 && (
          <Card title="Prevenzione per te">
            <ul className="grid gap-4">
              {prevention.map((entry) => (
                <li key={entry.id}>
                  <p>{entry.text}</p>
                  <a
                    href={entry.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong"
                  >
                    Fonte: {entry.sourceLabel}
                    <ExternalLink aria-hidden="true" className="size-4" />
                    <span className="sr-only">(si apre in una nuova scheda)</span>
                  </a>
                </li>
              ))}
            </ul>
            <Link href="/prevenzione" className="mt-6 inline-block font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong">
              Tutti gli esami e i vaccini
            </Link>
          </Card>
        )}

        <SettingsCard initial={!!settings?.use_habits_for_stories} />
    </>
  );

  if (simple) {
    // What was logged today, as short sentences, plus at most one nudge as a sentence. No buttons.
    const todaySentences = habits
      .filter((h) => h.active)
      .flatMap((h) => {
        const value = logs[logKey(today, h.key)];
        if (value === undefined) return [];
        if (h.custom) return value === 1 ? [`Fatto: ${h.label}.`] : [];
        return [itemSentence({ habit: h.key, value, day: "today" })];
      });
    const nudgeSentence = nudges[0]?.noticed ?? null;

    return (
      <VoiceBusyProvider>
        <div className="grid max-w-3xl gap-6">
          <PageHeader className="mb-0" title={greetingTitle} description={todayLong()} />
          {alertBanners}
          <Call112 size="lg" className="w-full text-xl sm:w-auto sm:justify-self-start" />
          <VoiceCard />
          <section aria-labelledby="today-summary" className="rounded-xl border border-border bg-card p-6 sm:p-8">
            <h2 id="today-summary" className="text-2xl leading-snug font-bold">
              {todaySentences.length > 0 ? "Oggi hai già registrato:" : "Oggi non hai ancora registrato niente."}
            </h2>
            {todaySentences.length > 0 && (
              <ul className="mt-3 space-y-1 text-xl">
                {todaySentences.map((sentence) => (
                  <li key={sentence}>{sentence}</li>
                ))}
              </ul>
            )}
            {nudgeSentence && <p className="mt-4 text-xl text-muted-foreground">{nudgeSentence}</p>}
          </section>
          <TodayAdvice saved={saved} />
          <ShowAll>
            <EmergencyCall service="116117" size="lg" className="w-full sm:w-auto sm:justify-self-start" />
            <PlanCard saved={null} />
            {otherCards}
          </ShowAll>
          <ViewSwitch simple />
        </div>
      </VoiceBusyProvider>
    );
  }

  return (
    <VoiceBusyProvider>
      <div className="grid max-w-3xl gap-6">
        {alertBanners}

        <PageHeader className="mb-0" title={greetingTitle} description={todayLong()} actions={<EmergencyButtons />} />

        {/* Anyone can talk instead of tapping. */}
        <VoiceCard />

        {/* Keyed by plan so a plan saved by voice shows its advice here after the refresh. */}
        <PlanCard key={saved?.plan ?? "none"} saved={saved} />

        {otherCards}

        <ViewSwitch simple={false} />
      </div>
    </VoiceBusyProvider>
  );
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
