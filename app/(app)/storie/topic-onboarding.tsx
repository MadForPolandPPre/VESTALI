"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Card } from "@/components/shared/card";
import { Button } from "@/components/ui/button";
import { STORY_TOPICS, type StoryTopic } from "@/lib/stories/constants";
import { saveUserTopicsAction } from "./actions";

interface TopicOnboardingProps {
  initialTopics: StoryTopic[];
  onClose?: () => void;
}

export function TopicOnboarding({ initialTopics, onClose }: TopicOnboardingProps) {
  const [selected, setSelected] = useState<StoryTopic[]>(initialTopics);
  const [isPending, startTransition] = useTransition();

  function toggleTopic(topic: StoryTopic) {
    setSelected((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  }

  function handleConfirm(topicsToSave: StoryTopic[]) {
    startTransition(async () => {
      await saveUserTopicsAction(topicsToSave);
      onClose?.();
    });
  }

  return (
    <Card title="I miei argomenti">
      <div className="space-y-4">
        <p className="text-base text-muted-foreground">
          Scegli gli argomenti che ti interessano di più per ricevere storie adatte a te. Puoi cambiarli quando vuoi.
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Argomenti di interesse">
          {STORY_TOPICS.map((topic) => {
            const isSelected = selected.includes(topic);
            return (
              <button
                key={topic}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleTopic(topic)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 py-2 text-base font-medium transition-colors ${
                  isSelected
                    ? "border-primary bg-primary-soft text-primary-strong"
                    : "border-input bg-background text-foreground hover:bg-primary-soft/50"
                }`}
              >
                {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{topic}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            type="button"
            size="lg"
            disabled={isPending}
            onClick={() => handleConfirm(selected)}
          >
            {isPending ? "Salvataggio..." : "Conferma argomenti"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isPending}
            onClick={() => handleConfirm([])}
          >
            Salta per ora
          </Button>
        </div>
      </div>
    </Card>
  );
}
