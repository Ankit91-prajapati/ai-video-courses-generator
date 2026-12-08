import { CourseLibrary } from "@/features/courses/course-library";
import { Hero } from "@/features/home/hero";

export default function HomePage() {
  return (
    <>
      <Hero />
      <CourseLibrary />
    </>
  );
}
