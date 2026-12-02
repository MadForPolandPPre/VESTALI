import Link from "next/link";
import { ArrowRight, BookOpen, HandHeart, ListChecks, PenLine, Sparkles } from "lucide-react";
import { Card } from "@/components/shared/card";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { EmergencyButtons } from "./emergency-call";
import { PlanCard } from "./plan-card";

type StoryPreview = {
  id: string;
  author_signature: string;
  written_on_behalf: boolean;
  behalf_name: string | null;
  story_type: string;
  body: string;
  created_at: string;
};

const ACCOUNT_BENEFITS = [
  { icon: ListChecks, text: "Segnare le tue abitudini ogni giorno" },
  { icon: Sparkles, text: "Ricevere consigli su misura per te" },
  { icon: PenLine, text: "Raccontare la tua storia" },
  { icon: HandHeart, text: "Fare volontariato o chiedere un favore" },
];

const LINK = "font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground";

/** Home for visitors without an account: no habits, nudges, saved tips or prevention reminders. */
export async function GuestHome() {
  // Published stories through the public function: never includes who wrote them.
  const supabase = await createClient();
  const { data } = await supabase
    .rpc("published_stories")
    .select("id, author_signature, written_on_behalf, behalf_name, story_type, body, created_at")
    .order("created_at", { ascending: false })
    .limit(3);
  const stories = (data ?? []) as StoryPreview[];

  return (
    <div className="grid max-w-3xl gap-6">
      {/* Same header shape as the members' Home (title, one short line, emergency buttons),
          so the 112 and 116 117 buttons keep their full size. The welcome text goes below. */}
      <PageHeader
        className="mb-0"
        title={`Benvenuti su ${SITE_NAME}`}
        description={SITE_TAGLINE}
        actions={<EmergencyButtons />}
      />

      <p className="max-w-2xl text-lg">
        Uno spazio per prendersi cura di sé a ogni età. Chi è giovane costruisce abitudini sane e fa prevenzione
        presto, chi è più grande resta attivo e al sicuro. E tutti possono aiutarsi a vicenda.
      </p>

      <PlanCard saved={null} guest />

      <Card title="Dalle storie della comunità">
        {stories.length === 0 ? (
          <p>
            Non ci sono ancora storie.{" "}
            <Link href="/storie" className={LINK}>
              Vai alle storie
            </Link>
          </p>
        ) : (
          <>
            <ul className="grid gap-3">
              {stories.map((story) => (
                <li key={story.id} className="rounded-lg border-2 border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">
                      {story.written_on_behalf
                        ? `Raccontata da ${story.behalf_name ?? story.author_signature}`
                        : story.author_signature}
                    </span>
                    <span className="rounded-md bg-primary-soft px-2.5 py-0.5 text-sm font-medium text-primary-strong">
                      {story.story_type}
                    </span>
                  </div>
                  <p className="mt-2">{excerpt(story.body)}</p>
                </li>
              ))}
            </ul>
            <Link href="/storie" className={`mt-4 inline-flex min-h-11 items-center gap-2 ${LINK}`}>
              <BookOpen aria-hidden="true" className="size-5" />
              Leggi tutte le storie
              <ArrowRight aria-hidden="true" className="size-5" />
            </Link>
          </>
        )}
      </Card>

      <Card title="Con un account puoi…">
        <ul className="grid gap-3 sm:grid-cols-2">
          {ACCOUNT_BENEFITS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              {text}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/registrati?next=%2Fhome">Registrati</Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/accedi?next=%2Fhome">Ho già un account</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}

function excerpt(text: string, max = 180) {
  return text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`;
}
