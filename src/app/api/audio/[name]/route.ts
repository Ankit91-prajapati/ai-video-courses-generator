import { NextResponse } from "next/server";
import { readLocalAudio } from "@/server/storage/audio";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = await readLocalAudio(name);
  if (!file) return NextResponse.json({ error: "Audio not found" }, { status: 404 });

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": name.endsWith(".mp3") ? "audio/mpeg" : "audio/wav",
      "Content-Length": String(file.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
