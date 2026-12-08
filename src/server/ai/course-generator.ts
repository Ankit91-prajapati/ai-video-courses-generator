import { z } from "zod";
import type { Chapter, CourseLayout, CourseLevel } from "@/features/courses/types";
import { generateJson } from "./llm";
import { OUTLINE_SYSTEM_PROMPT, SLIDES_SYSTEM_PROMPT } from "./prompts";

const MAX_CHAPTERS = 3;
const MAX_POINTS = 3;

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/* ------------------------------ outline ------------------------------ */

const outlineSchema = z.object({
  courseName: z.string().trim().min(1),
  courseDescription: z.string().trim().min(1),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).catch("Beginner"),
  chapters: z
    .array(
      z.object({
        chapterId: z.string().optional(),
        chapterTitle: z.string().trim().min(1),
        subContent: z.array(z.string().trim().min(1)).min(1),
      }),
    )
    .min(1),
});

export async function generateCourseLayout(topic: string): Promise<CourseLayout> {
  const raw = await generateJson({
    task: "outline",
    system: OUTLINE_SYSTEM_PROMPT,
    user: `Course topic: ${topic}`,
    schema: outlineSchema,
    temperature: 0.2,
  });

  const used = new Set<string>();
  const chapters: Chapter[] = raw.chapters.slice(0, MAX_CHAPTERS).map((chapter, index) => {
    let chapterId = slugify(chapter.chapterId || chapter.chapterTitle) || `chapter-${index + 1}`;
    if (used.has(chapterId)) chapterId = `${chapterId}-${index + 1}`;
    used.add(chapterId);

    return {
      chapterId,
      chapterTitle: chapter.chapterTitle,
      subContent: chapter.subContent.slice(0, MAX_POINTS),
    };
  });

  return {
    courseName: raw.courseName,
    courseDescription: raw.courseDescription,
    level: raw.level as CourseLevel,
    totalChapters: chapters.length,
    chapters,
  };
}

/* ------------------------------ slides ------------------------------- */

const slidesSchema = z.object({
  slides: z
    .array(
      z.object({
        title: z.string().trim().default(""),
        subtitle: z.string().trim().default(""),
        narration: z.union([
          z.string(),
          z.object({ fullText: z.string() }).transform((value) => value.fullText),
        ]),
        html: z.string().min(50),
      }),
    )
    .min(1),
});

export type GeneratedSlide = {
  title: string;
  narration: string;
  html: string;
  revealKeys: string[];
};

/** Reveal keys actually present in the markup, in order. Never trust the model's own list. */
function revealKeysFromHtml(html: string): string[] {
  const keys = new Set<string>();
  for (const match of html.matchAll(/data-reveal\s*=\s*["']([^"']+)["']/g)) {
    keys.add(match[1]);
  }
  return [...keys];
}

export async function generateChapterSlides(input: {
  courseName: string;
  chapter: Chapter;
}): Promise<GeneratedSlide[]> {
  const points = input.chapter.subContent;

  const raw = await generateJson({
    task: "code",
    system: SLIDES_SYSTEM_PROMPT,
    user: JSON.stringify({
      courseName: input.courseName,
      chapterTitle: input.chapter.chapterTitle,
      points,
    }),
    // A short answer is a failed answer: require one slide per point so the next provider is tried.
    schema: slidesSchema.refine((value) => value.slides.length >= points.length, {
      message: "Model returned fewer slides than requested",
    }),
    temperature: 0.4,
  });

  return raw.slides.slice(0, points.length).map((slide, index) => ({
    title: slide.title || points[index],
    narration: slide.narration.trim(),
    html: slide.html,
    revealKeys: revealKeysFromHtml(slide.html),
  }));
}
