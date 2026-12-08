"use client";

import { Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { CourseSummary } from "./types";

const TRACK_COLORS = ["bg-track-outline", "bg-track-script", "bg-track-slides", "bg-track-voice"];

const hash = (value: string) => [...value].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

type Props = {
  course: CourseSummary;
  deleting: boolean;
  onDelete: (courseId: string) => void;
};

export function CourseCard({ course, deleting, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const chapters = course.courseLayout.chapters;
  const seed = hash(course.courseId);

  return (
    <article className="group relative overflow-hidden rounded-xl border border-border bg-card transition-colors focus-within:border-ring/60 hover:border-ring/60">
      <Link href={`/course/${course.courseId}`} className="block focus-visible:outline-none">
        {/* Thumbnail: one clip per chapter, like the course's own timeline */}
        <div className="relative aspect-video overflow-hidden bg-background/70 p-4">
          <div className="flex h-full flex-col justify-center gap-2" aria-hidden="true">
            {chapters.map((chapter, index) => (
              <div
                key={chapter.chapterId}
                className={`h-3 rounded-sm opacity-90 ${TRACK_COLORS[(seed + index) % TRACK_COLORS.length]}`}
                style={{ width: `${55 + ((seed >> (index * 3)) % 40)}%`, marginLeft: `${(index * 9) % 24}%` }}
              />
            ))}
          </div>
          <span className="absolute right-2 bottom-2 rounded bg-background/90 px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"}
          </span>
        </div>

        <div className="space-y-1.5 p-4">
          <h3 className="line-clamp-2 text-base leading-snug font-semibold">{course.courseName}</h3>
          <p className="line-clamp-2 text-sm text-muted-foreground">{course.courseLayout.courseDescription}</p>
          <p className="pt-1 text-xs text-muted-foreground">
            {course.type === "full-course" ? "Full course" : "Quick explainer"} · {course.courseLayout.level} ·{" "}
            {formatDate(course.createdAt)}
          </p>
        </div>
      </Link>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-2 right-2 bg-background/80 text-muted-foreground hover:text-destructive"
            aria-label={`Delete ${course.courseName}`}
            disabled={deleting}
          >
            {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this course?</AlertDialogTitle>
            <AlertDialogDescription>
              “{course.courseName}” and its slides and voice-over will be removed. This can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep course</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => onDelete(course.courseId)}>
              Delete course
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
