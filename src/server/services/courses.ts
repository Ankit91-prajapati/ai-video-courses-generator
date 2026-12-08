import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Course, CourseKind, CourseSummary, Slide } from "@/features/courses/types";
import { generateChapterSlides, generateCourseLayout } from "@/server/ai/course-generator";
import { synthesizeSpeech } from "@/server/ai/tts";
import { getDb, schema } from "@/server/db";
import { HttpError } from "@/server/http";
import { saveAudio } from "@/server/storage/audio";

const { courses, slides } = schema;

type CourseRow = typeof courses.$inferSelect;
type SlideRow = typeof slides.$inferSelect;

const toSummary = (row: CourseRow): CourseSummary => ({
  courseId: row.courseId,
  courseName: row.courseName,
  userInput: row.userInput,
  type: row.type,
  createdAt: row.createdAt.toISOString(),
  courseLayout: row.courseLayout,
});

const toSlide = (row: SlideRow): Slide => ({
  slideId: row.slideId,
  chapterId: row.chapterId,
  slideIndex: row.slideIndex,
  title: row.title,
  narration: row.narration,
  audioUrl: row.audioUrl,
  html: row.html,
  revealKeys: row.revealKeys,
});

export async function listCourses(userId: number): Promise<CourseSummary[]> {
  const rows = await getDb()
    .select()
    .from(courses)
    .where(eq(courses.userId, userId))
    .orderBy(desc(courses.createdAt));
  return rows.map(toSummary);
}

export async function createCourse(
  userId: number,
  input: { userInput: string; type: CourseKind },
): Promise<CourseSummary> {
  const layout = await generateCourseLayout(input.userInput);

  const [row] = await getDb()
    .insert(courses)
    .values({
      courseId: randomUUID(),
      userId,
      courseName: layout.courseName,
      userInput: input.userInput,
      type: input.type,
      courseLayout: layout,
    })
    .returning();

  return toSummary(row);
}

/** Course pages are readable by anyone holding the (unguessable) course id. */
export async function getCourse(courseId: string): Promise<Course | null> {
  const db = getDb();
  const [row] = await db.select().from(courses).where(eq(courses.courseId, courseId)).limit(1);
  if (!row) return null;

  const slideRows = await db
    .select()
    .from(slides)
    .where(eq(slides.courseId, courseId))
    .orderBy(slides.chapterId, slides.slideIndex);

  return { ...toSummary(row), slides: slideRows.map(toSlide) };
}

export async function deleteCourse(userId: number, courseId: string): Promise<void> {
  // Slides are removed by ON DELETE CASCADE.
  const deleted = await getDb()
    .delete(courses)
    .where(and(eq(courses.courseId, courseId), eq(courses.userId, userId)))
    .returning({ id: courses.id });

  if (deleted.length === 0) throw new HttpError(404, "Course not found");
}

/**
 * Writes the slides and voice-over for one chapter. Safe to call again:
 * existing slides for the chapter are replaced.
 */
export async function generateChapter(
  userId: number,
  courseId: string,
  chapterId: string,
): Promise<Slide[]> {
  const db = getDb();

  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.courseId, courseId), eq(courses.userId, userId)))
    .limit(1);
  if (!course) throw new HttpError(404, "Course not found");

  const chapter = course.courseLayout.chapters.find((item) => item.chapterId === chapterId);
  if (!chapter) throw new HttpError(404, "Chapter not found");

  const generated = await generateChapterSlides({ courseName: course.courseName, chapter });

  const rows: Array<typeof slides.$inferInsert> = [];
  for (const [index, slide] of generated.entries()) {
    const slideId = `${courseId}-${chapterId}-${String(index + 1).padStart(2, "0")}`;

    let audioUrl: string | null = null;
    try {
      const speech = await synthesizeSpeech(slide.narration);
      if (speech) {
        audioUrl = await saveAudio({
          name: `${slideId}.${speech.extension}`,
          buffer: speech.buffer,
          contentType: speech.contentType,
        });
      }
    } catch (error) {
      // The slide still plays without voice-over; the player estimates its length.
      console.error(`[tts] ${slideId} failed:`, error);
    }

    rows.push({
      courseId,
      chapterId,
      slideId,
      slideIndex: index + 1,
      title: slide.title,
      narration: slide.narration,
      audioUrl,
      html: slide.html,
      revealKeys: slide.revealKeys,
    });
  }

  await db.delete(slides).where(and(eq(slides.courseId, courseId), eq(slides.chapterId, chapterId)));
  const saved = await db.insert(slides).values(rows).returning();

  return saved.map(toSlide).sort((a, b) => a.slideIndex - b.slideIndex);
}
