import { NextResponse } from "next/server";
import { z } from "zod";
import { createCourse, listCourses } from "@/server/services/courses";
import { parseBody, requireUser, route } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const createSchema = z.object({
  userInput: z.string().trim().min(3, "Describe the topic in a few words").max(1000),
  type: z.enum(["full-course", "quick-explain-video"]).default("full-course"),
});

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json({ courses: await listCourses(user.id) });
});

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, createSchema);
  return NextResponse.json(await createCourse(user.id, input), { status: 201 });
});
