
import { NextResponse } from "next/server";
import { openAudio, isSafeAudioName } from "@/server/storage/audio";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;

  if (!isSafeAudioName(name)) {
    return NextResponse.json({ error: "Invalid audio filename" }, { status: 400 });
  }

  // Keep your existing authentication and course-ownership check here,
  // before allowing access to the audio.
  
  const audio = await openAudio(name);

  if (!audio) {
    return NextResponse.json({ error: "Audio not found" }, { status: 404 });
  }

  if (audio.kind === "redirect") {
    return NextResponse.redirect(audio.url);
  }

  const contentType = name.toLowerCase().endsWith(".mp3")
    ? "audio/mpeg"
    : "audio/wav";

  return new Response(new Uint8Array(audio.buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(audio.buffer.length),
      "Cache-Control": "private, no-store",
    },
  });
}
