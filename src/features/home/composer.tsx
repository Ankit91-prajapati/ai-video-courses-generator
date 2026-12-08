"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-provider";
import type { CourseKind, CourseSummary } from "@/features/courses/types";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { TOPIC_SUGGESTIONS } from "./suggestions";

const KINDS: Array<{ value: CourseKind; label: string }> = [
  { value: "full-course", label: "Full course" },
  { value: "quick-explain-video", label: "Quick explainer" },
];

export function Composer() {
  const router = useRouter();
  const { user } = useAuth();
  const [topic, setTopic] = useState("");
  const [kind, setKind] = useState<CourseKind>("full-course");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    if (topic.trim().length < 3) {
      toast.error("Describe the topic in a few words first.");
      return;
    }
    if (!user) {
      router.push("/sign-in?redirect=/");
      return;
    }

    setPending(true);
    const toastId = toast.loading("Writing the outline…");
    try {
      const course = await api<CourseSummary>("/api/courses", { method: "POST", json: { userInput: topic, type: kind } });
      toast.success("Outline ready. Building the video next.", { id: toastId });
      router.push(`/course/${course.courseId}`);
    } catch (error) {
      toast.error(errorMessage(error), { id: toastId });
      setPending(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit} className="rounded-xl border border-border bg-card p-3 focus-within:border-ring/60">
        <label htmlFor="topic" className="sr-only">
          Course topic
        </label>
        <Textarea
          id="topic"
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          placeholder="What should the course teach? For example: React hooks for beginners"
          rows={3}
          maxLength={1000}
          className="min-h-20 resize-none border-0 bg-transparent px-2 text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Format" className="flex rounded-lg bg-background/70 p-0.5">
            {KINDS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={kind === option.value}
                onClick={() => setKind(option.value)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  kind === option.value ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {pending ? "Generating" : "Generate course"}
          </Button>
        </div>
      </form>

      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Topic ideas">
        {TOPIC_SUGGESTIONS.map((suggestion) => (
          <li key={suggestion.title}>
            <button
              type="button"
              onClick={() => setTopic(suggestion.prompt)}
              className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground transition-colors hover:border-ring/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {suggestion.title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
