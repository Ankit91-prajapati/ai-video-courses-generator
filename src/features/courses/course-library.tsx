"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-provider";
import { api, errorMessage } from "@/lib/api";
import { CourseCard } from "./course-card";
import type { CourseSummary } from "./types";

export function CourseLibrary() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setCourses(null);
      return;
    }
    let cancelled = false;
    api<{ courses: CourseSummary[] }>("/api/courses")
      .then((data) => !cancelled && setCourses(data.courses))
      .catch((error) => {
        if (!cancelled) {
          setCourses([]);
          toast.error(errorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function remove(courseId: string) {
    setDeletingId(courseId);
    try {
      await api(`/api/courses/${courseId}`, { method: "DELETE" });
      setCourses((current) => current?.filter((course) => course.courseId !== courseId) ?? null);
      toast.success("Course deleted");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeletingId(null);
    }
  }

  if (!user) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-20" aria-labelledby="library-title">
      <h2 id="library-title" className="text-2xl font-semibold tracking-tight">
        Your courses
      </h2>

      {courses === null ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <p className="mt-4 max-w-md text-muted-foreground">
          No courses yet. Describe a topic above and your first course will show up here.
        </p>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.courseId} course={course} deleting={deletingId === course.courseId} onDelete={remove} />
          ))}
        </div>
      )}
    </section>
  );
}
