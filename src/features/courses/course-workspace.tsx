"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-provider"; 
import { CoursePlayer } from "@/features/player/course-player";
import { useSlideDurations } from "@/features/player/use-slide-durations";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { Chapter, Course, Slide } from "./types";

type ChapterStatus = "idle" | "generating" | "failed";

export function CourseWorkspace({ courseId }: { courseId: string }) {
  const { user, loading: authLoading } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<Record<string, ChapterStatus>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});
  const autoStarted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    api<Course>(`/api/courses/${courseId}`)
      .then((data) => !cancelled && setCourse(data))
      .catch((error) => !cancelled && setLoadError(errorMessage(error)));
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const generateChapter = useCallback(
    async (chapter: Chapter) => {
      setStatus((current) => ({ ...current, [chapter.chapterId]: "generating" }));
      setFailures((current) => {
        const next = { ...current };
        delete next[chapter.chapterId];
        return next;
      });
      try {
        const result = await api<{ slides: Slide[] }>(
          `/api/courses/${courseId}/chapters/${chapter.chapterId}/slides`,
          { method: "POST" },
        );
        setCourse((current) =>
          current
            ? {
                ...current,
                slides: [...current.slides.filter((slide) => slide.chapterId !== chapter.chapterId), ...result.slides],
              }
            : current,
        );
        setStatus((current) => ({ ...current, [chapter.chapterId]: "idle" }));
      } catch (error) {
        const message = "Free tier limit reached. Please try again after some time";
        setStatus((current) => ({ ...current, [chapter.chapterId]: "failed" }));
        setFailures((current) => ({ ...current, [chapter.chapterId]: message }));
        if (!(error instanceof ApiError && error.status === 401)) toast.error(`${chapter.chapterTitle}: ${message}`);
      }
    },
    [courseId],
  );

  // Build any chapters that have no slides yet, one at a time to stay inside free-tier rate limits.
  useEffect(() => {
    if (!course || authLoading || !user || autoStarted.current) return;
    const missing = course.courseLayout.chapters.filter(
      (chapter) => !course.slides.some((slide) => slide.chapterId === chapter.chapterId),
    );
    if (missing.length === 0) return;

    autoStarted.current = true;
    (async () => {
      for (const chapter of missing) await generateChapter(chapter);
    })();
  }, [course, user, authLoading, generateChapter]);

  const ordered = useMemo(() => {
    if (!course) return [];
    return course.courseLayout.chapters.flatMap((chapter) =>
      course.slides.filter((slide) => slide.chapterId === chapter.chapterId).sort((a, b) => a.slideIndex - b.slideIndex),
    );
  }, [course]);

  const { durations, ready } = useSlideDurations(ordered);

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24">
        <h1 className="text-2xl font-semibold">We couldn’t open this course</h1>
        <p className="mt-2 text-muted-foreground">{loadError}</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="aspect-video w-full max-w-3xl rounded-xl" />
      </div>
    );
  }

  const { courseLayout: layout } = course;
  const chaptersReady = layout.chapters.filter((chapter) => course.slides.some((slide) => slide.chapterId === chapter.chapterId)).length;
  const allReady = chaptersReady === layout.chapters.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <header className="max-w-3xl">
        <Badge variant="secondary">{layout.level}</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-5xl">{course.courseName}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{layout.courseDescription}</p>
      </header>

      <section className="mt-8 max-w-4xl" aria-label="Full course video">
        {chaptersReady > 0 ? (
          <CoursePlayer slides={ordered} durations={durations} ready={ready} />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground">
            {!authLoading && !user ? "Sign in to build this course." : "Your video appears here once the first chapter is ready."}
          </div>
        )}
        {!allReady && user && (
          <p className="mt-3 text-sm text-muted-foreground" role="status">
            {chaptersReady} of {layout.chapters.length} chapters ready. The full video grows as each one finishes.
          </p>
        )}
      </section>

      <section className="mt-14" aria-labelledby="chapters-title">
        <h2 id="chapters-title" className="text-2xl font-semibold tracking-tight">
          Chapters
        </h2>
        <ol className="mt-6 space-y-6">
          {layout.chapters.map((chapter, index) => {
            const chapterSlides = ordered.filter((slide) => slide.chapterId === chapter.chapterId);
            return (
              <ChapterRow
                key={chapter.chapterId}
                index={index}
                chapter={chapter}
                slides={chapterSlides}
                durations={durations}
                durationsReady={ready}
                status={status[chapter.chapterId] ?? "idle"}
                failure={failures[chapter.chapterId]}
                canGenerate={Boolean(user)}
                onGenerate={() => generateChapter(chapter)}
              />
            );
          })}
        </ol>
      </section>
    </div>
  );
}

type RowProps = {
  index: number;
  chapter: Chapter;
  slides: Slide[];
  durations: Record<string, number>;
  durationsReady: boolean;
  status: ChapterStatus;
  failure?: string;
  canGenerate: boolean;
  onGenerate: () => void;
};

function ChapterRow({ index, chapter, slides, durations, durationsReady, status, failure, canGenerate, onGenerate }: RowProps) {
  const hasSlides = slides.length > 0;

  return (
    <li className="grid gap-6 rounded-xl border border-border bg-card p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div>
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent font-mono text-sm">{index + 1}</span>
          <h3 className="text-lg leading-snug font-semibold">{chapter.chapterTitle}</h3>
        </div>
        <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
          {chapter.subContent.map((point) => (
            <li key={point} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-track-slides" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>

        <div className="mt-5 text-sm" role="status">
          {status === "generating" ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="bars-loader" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              Writing slides and recording voice-over…
            </span>
          ) : status === "failed" ? (
            <div className="space-y-2">
              <p className="flex items-start gap-2 text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {failure ?? "This chapter didn’t finish."}
              </p>
              {canGenerate && (
                <Button size="sm" variant="outline" onClick={onGenerate}>
                  Try this chapter again
                </Button>
              )}
            </div>
          ) : hasSlides ? (
            <span className="flex items-center gap-2 text-track-slides">
              <CheckCircle2 className="size-4" /> {slides.length} {slides.length === 1 ? "slide" : "slides"} ready
            </span>
          ) : canGenerate ? (
            <Button size="sm" onClick={onGenerate}>
              Generate this chapter
            </Button>
          ) : null}
        </div>
      </div>

      <div>
        {hasSlides ? (
          <CoursePlayer slides={slides} durations={durations} ready={durationsReady} />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-background/60 text-sm text-muted-foreground">
            {status === "generating" ? "Rendering…" : "No video yet"}
          </div>
        )}
      </div>
    </li>
  );
}
