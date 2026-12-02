"use client";

import { useMemo, useState } from "react";
import { BookOpen, CircleCheck, PenSquare, SlidersHorizontal } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { useLoginRequired } from "@/components/shared/login-required-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  STORY_TOPICS,
  STORY_TYPES,
  type StoryRecord,
  type StoryTopic,
  type StoryType,
} from "@/lib/stories/constants";
import type { RankedStory } from "@/lib/stories/ranking";
import { StoryCard } from "./story-card";
import { StoryForm } from "./story-form";
import { TopicOnboarding } from "./topic-onboarding";

interface StorieClientProps {
  /** Guests: read-only "Recenti" feed; every write action opens the "Serve un account" dialog. */
  isGuest: boolean;
  forYouStories: RankedStory[];
  recentStories: StoryRecord[];
  myReviewStories: StoryRecord[];
  savedStoryIds: string[];
  helpfulStoryIds: string[];
  habitStoryIds: string[];
  initialChosenTopics: StoryTopic[];
  showOnboarding: boolean;
}

type FeedTab = "per_te" | "recenti" | "salvate";

export function StorieClient({
  isGuest,
  forYouStories,
  recentStories,
  myReviewStories,
  savedStoryIds,
  helpfulStoryIds,
  habitStoryIds,
  initialChosenTopics,
  showOnboarding,
}: StorieClientProps) {
  const [tab, setTab] = useState<FeedTab>(isGuest ? "recenti" : "per_te");
  // Shown after a story is published, so the author knows where to find it.
  const [notice, setNotice] = useState<string | null>(null);
  const { askToLogin, loginDialog } = useLoginRequired();
  const [topicFilter, setTopicFilter] = useState<StoryTopic | "all">("all");
  const [typeFilter, setTypeFilter] = useState<StoryType | "all">("all");
  const [over50Only, setOver50Only] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStory, setEditingStory] = useState<StoryRecord | null>(null);
  const [topicsEditorOpen, setTopicsEditorOpen] = useState(showOnboarding);

  const savedSet = useMemo(() => new Set(savedStoryIds), [savedStoryIds]);
  const helpfulSet = useMemo(() => new Set(helpfulStoryIds), [helpfulStoryIds]);
  const habitSet = useMemo(() => new Set(habitStoryIds), [habitStoryIds]);

  const activeStories = useMemo(() => {
    let base: Array<StoryRecord & { whyReason?: string | null }>;
    if (tab === "per_te") {
      base = forYouStories;
    } else if (tab === "recenti") {
      base = recentStories;
    } else {
      base = recentStories.filter((s) => savedSet.has(s.id));
    }

    return base.filter((story) => {
      if (topicFilter !== "all" && !story.topics.includes(topicFilter)) return false;
      if (typeFilter !== "all" && story.story_type !== typeFilter) return false;
      if (over50Only && !story.is_over_50) return false;
      return true;
    });
  }, [tab, forYouStories, recentStories, savedSet, topicFilter, typeFilter, over50Only]);

  const filtersActive = topicFilter !== "all" || typeFilter !== "all" || over50Only;

  function clearFilters() {
    setTopicFilter("all");
    setTypeFilter("all");
    setOver50Only(false);
  }

  function openNewStory() {
    if (isGuest) return askToLogin("per raccontare la tua storia");
    setEditingStory(null);
    setNotice(null);
    setFormOpen(true);
  }

  function handleEdit(story: StoryRecord) {
    setEditingStory(story);
    setFormOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Storie"
        description="Esperienze reali di chi affronta ogni giorno prevenzione, salute e abitudini."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() =>
                isGuest ? askToLogin("per scegliere i tuoi argomenti") : setTopicsEditorOpen((prev) => !prev)
              }
            >
              <SlidersHorizontal className="mr-2 h-5 w-5" aria-hidden="true" />
              I miei argomenti
            </Button>
            <Button type="button" size="lg" onClick={openNewStory}>
              <PenSquare className="mr-2 h-5 w-5" aria-hidden="true" />
              Racconta la tua storia
            </Button>
          </div>
        }
      />

      {topicsEditorOpen && (
        <TopicOnboarding
          initialTopics={initialChosenTopics}
          onClose={() => setTopicsEditorOpen(false)}
        />
      )}

      {formOpen && (
        <StoryForm
          existingStory={editingStory}
          onCancel={() => {
            setFormOpen(false);
            setEditingStory(null);
          }}
          onSuccess={() => {
            const edited = editingStory !== null;
            setFormOpen(false);
            setEditingStory(null);
            // The newest story is at the top of "Recenti"; filters could hide it.
            clearFilters();
            setTab("recenti");
            setNotice(
              edited
                ? "Storia aggiornata. La trovi in «Recenti»."
                : "Storia pubblicata. La trovi qui sotto, in cima a «Recenti».",
            );
          }}
        />
      )}

      {notice && (
        <p
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary bg-primary-soft p-4 text-lg font-bold text-primary-strong"
        >
          <CircleCheck aria-hidden="true" className="mt-1 size-6 shrink-0" />
          {notice}
        </p>
      )}

      {/* Author's stories currently under review */}
      {myReviewStories.length > 0 && (
        <section aria-label="Le tue storie in revisione" className="space-y-4">
          {myReviewStories.map((story) => (
            <StoryCard
              key={story.id}
              story={story}
              isGuest={isGuest}
              onRequireLogin={askToLogin}
              isHelpful={helpfulSet.has(story.id)}
              isSaved={savedSet.has(story.id)}
              isHabitAdded={habitSet.has(story.id)}
              onEdit={handleEdit}
            />
          ))}
        </section>
      )}

      {/* Feed Tabs */}
      <div
        role="tablist"
        aria-label="Sezioni del feed storie"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {(
          [
            { id: "per_te", label: "Per te" },
            { id: "recenti", label: "Recenti" },
            { id: "salvate", label: "Salvate" },
          ] as const
        )
          // Guests only see "Recenti": "Per te" and "Salvate" need an account.
          .filter((item) => !isGuest || item.id === "recenti")
          .map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-11 rounded-lg px-4 py-2 text-base font-semibold transition-colors ${
                active
                  ? "bg-primary-strong text-primary-foreground"
                  : "bg-card text-foreground hover:bg-primary-soft"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="filter-topic">Argomento</Label>
          <select
            id="filter-topic"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value as StoryTopic | "all")}
            className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground"
          >
            <option value="all">Tutti gli argomenti</option>
            {STORY_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-type">Tipo di storia</Label>
          <select
            id="filter-type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as StoryType | "all")}
            className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground"
          >
            <option value="all">Tutti i tipi</option>
            {STORY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            aria-pressed={over50Only}
            onClick={() => setOver50Only((v) => !v)}
            className={`min-h-11 w-full rounded-lg border px-4 py-2 text-base font-medium transition-colors ${
              over50Only
                ? "border-primary-strong bg-secondary-soft text-secondary-strong"
                : "border-input bg-background text-foreground hover:bg-secondary-soft/40"
            }`}
          >
            Voci over 50
          </button>
        </div>
      </div>

      {/* Feed list */}
      {activeStories.length === 0 ? (
        filtersActive ? (
          <EmptyState
            icon={SlidersHorizontal}
            title="Nessuna storia con questi filtri"
            description="Togli i filtri per vedere tutte le storie."
            action={
              <Button type="button" size="lg" onClick={clearFilters}>
                Togli i filtri
              </Button>
            }
          />
        ) : tab === "salvate" ? (
          <EmptyState
            icon={BookOpen}
            title="Nessuna storia salvata"
            description="Quando salvi una storia, la ritrovi qui per rileggerla con calma."
            action={
              <Button type="button" size="lg" onClick={() => setTab("per_te")}>
                Guarda le storie
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={PenSquare}
            title="Ancora nessuna storia"
            description="Racconta un'esperienza che può essere utile a qualcun altro."
            action={
              <Button type="button" size="lg" onClick={openNewStory}>
                Racconta la tua storia
              </Button>
            }
          />
        )
      ) : (
        <div className="space-y-6">
          {activeStories.map((story) => (
            <StoryCard
              key={story.id}
              story={story}
              isGuest={isGuest}
              onRequireLogin={askToLogin}
              isHelpful={helpfulSet.has(story.id)}
              isSaved={savedSet.has(story.id)}
              isHabitAdded={habitSet.has(story.id)}
              whyReason={tab === "per_te" ? story.whyReason : null}
              onEdit={handleEdit}
            />
          ))}
        </div>
      )}

      {loginDialog}
    </div>
  );
}
