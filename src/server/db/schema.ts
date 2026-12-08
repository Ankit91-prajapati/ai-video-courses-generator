import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import type { CourseLayout } from "@/features/courses/types";

// Column names are derived in snake_case (see `casing` in db/index.ts and drizzle.config.ts).

export const courseType = pgEnum("course_type", ["full-course", "quick-explain-video"]);

export const users = pgTable("users", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: varchar({ length: 255 }).notNull(),
  credits: integer().notNull().default(2),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const courses = pgTable(
  "courses",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Public identifier used in URLs
    courseId: varchar({ length: 64 }).notNull().unique(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseName: varchar({ length: 255 }).notNull(),
    userInput: text().notNull(),
    type: courseType().notNull().default("full-course"),
    courseLayout: jsonb().$type<CourseLayout>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("courses_user_id_idx").on(table.userId)],
);

export const slides = pgTable(
  "slides",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    courseId: varchar({ length: 64 })
      .notNull()
      .references(() => courses.courseId, { onDelete: "cascade" }),
    chapterId: varchar({ length: 255 }).notNull(),
    slideId: varchar({ length: 255 }).notNull().unique(),
    slideIndex: integer().notNull(),
    title: varchar({ length: 255 }).notNull().default(""),
    narration: text().notNull(),
    audioUrl: text(),
    html: text().notNull(),
    revealKeys: jsonb().$type<string[]>().notNull().default([]),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("slides_course_id_idx").on(table.courseId),
    unique("slides_chapter_order_unq").on(table.courseId, table.chapterId, table.slideIndex),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type CourseRow = typeof courses.$inferSelect;
export type SlideRow = typeof slides.$inferSelect;
