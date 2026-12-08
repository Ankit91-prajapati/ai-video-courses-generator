import { NextResponse } from "next/server";
import { getCourse, deleteCourse } from "@/server/services/courses";
import { HttpError, requireUser, route } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ courseId: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const { courseId } = await params;
  const course = await getCourse(courseId);
  if (!course) throw new HttpError(404, "Course not found");
  return NextResponse.json(course);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { courseId } = await params;
  await deleteCourse(user.id, courseId);
  return NextResponse.json({ ok: true });
});
