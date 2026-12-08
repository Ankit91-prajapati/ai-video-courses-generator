import { NextResponse } from "next/server";
import { generateChapter } from "@/server/services/courses";
import { requireUser, route } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Slide code generation plus voice-over can take a while on free tiers.
export const maxDuration = 300;

type Ctx = { params: Promise<{ courseId: string; chapterId: string }> };

export const POST = route(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { courseId, chapterId } = await params;
  const slides = await generateChapter(user.id, courseId, chapterId);
  return NextResponse.json({ slides });
});
