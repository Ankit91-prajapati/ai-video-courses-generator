import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

/**
 * Generated audio goes to ./storage/audio (served by /api/audio/[name]) or to a Supabase bucket.
 * Files are not written to /public because Next.js does not serve files added after build.
 */

const LOCAL_DIR = path.join(process.cwd(), "storage", "audio");
const SAFE_NAME = /^[a-zA-Z0-9._-]+$/;

export const isSafeAudioName = (name: string) => SAFE_NAME.test(name) && !name.includes("..");

type SaveInput = { name: string; buffer: Buffer; contentType: string };

export async function saveAudio({ name, buffer, contentType }: SaveInput): Promise<string> {
  if (!isSafeAudioName(name)) throw new Error(`Unsafe audio file name: ${name}`);

  if (env().AUDIO_STORAGE === "supabase") {
    const { createClient } = await import("@supabase/supabase-js");
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET } = env();
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("AUDIO_STORAGE=supabase needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const objectPath = `tts/${name}`;
    const { error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(objectPath, buffer, { contentType, upsert: true });
    if (error) throw new Error(`Supabase upload failed: ${error.message}`);

    return supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(objectPath).data.publicUrl;
  }

  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_DIR, name), buffer);
  return `/api/audio/${name}`;
}

export async function readLocalAudio(name: string): Promise<Buffer | null> {
  if (!isSafeAudioName(name)) return null;
  try {
    return await readFile(path.join(LOCAL_DIR, name));
  } catch {
    return null;
  }
}
