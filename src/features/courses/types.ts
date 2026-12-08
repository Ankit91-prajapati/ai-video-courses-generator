// Pure types shared by server and client. Do not import server code here.

export type CourseLevel = "Beginner" | "Intermediate" | "Advanced";
export type CourseKind = "full-course" | "quick-explain-video";

export type Chapter = {
  chapterId: string;
  chapterTitle: string;
  subContent: string[];
};

export type CourseLayout = {
  courseName: string;
  courseDescription: string;
  level: CourseLevel;
  totalChapters: number;
  chapters: Chapter[];
};

export type Slide = {
  slideId: string;
  chapterId: string;
  slideIndex: number;
  title: string;
  narration: string;
  audioUrl: string | null;
  html: string;
  revealKeys: string[];
};

export type CourseSummary = {
  courseId: string;
  courseName: string;
  userInput: string;
  type: CourseKind;
  createdAt: string;
  courseLayout: CourseLayout;
};

export type Course = CourseSummary & {
  slides: Slide[];
};

export type SessionUser = {
  id: number;
  name: string;
  email: string;
};
