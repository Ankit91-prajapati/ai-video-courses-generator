import type { Metadata } from "next";
import { CourseWorkspace } from "@/features/courses/course-workspace";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <CourseWorkspace courseId={courseId} />;
}
