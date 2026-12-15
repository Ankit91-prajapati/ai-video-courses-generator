import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient ,} from "@supabase/supabase-js";
import { env } from "@/lib/env";


/**
 * Generated voice-over storage.
 *
 * - Supabase: a PRIVATE bucket. Files are never public; the app hands out short-lived signed URLs
 *   after checking that the signed-in user owns the course (see /api/audio/[name]).
 * - Local: ./storage/audio on disk, for development or a single server.
 *
 * Either way the URL saved in the database is the stable app URL `/api/audio/<name>`,
 * so switching backends never invalidates stored data.
 */

const LOCAL_DIR = path.join(process.cwd(), "storage", "audio");
const SAFE_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,200}\.(wav|mp3)$/;
const SIGNED_URL_SECONDS = 300;

export const isSafeAudioName = (name: string) => SAFE_NAME.test(name) && !name.includes("..");

export const audioUrlFor = (name: string) => `/api/audio/${name}`;

export type AudioBackend = "supabase" | "local";

export function audioBackend(): AudioBackend {
  const { AUDIO_STORAGE, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env();
  const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

  if (AUDIO_STORAGE === "supabase") {
    if (!hasSupabase) throw new Error("AUDIO_STORAGE=supabase needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    return "supabase";
  }
  if (AUDIO_STORAGE === "local") return "local";
  return hasSupabase ? "supabase" : "local";
}

const globalForSupabase = globalThis as unknown as { __supabase?: SupabaseClient };

function supabase(): SupabaseClient {
  globalForSupabase.__supabase ??= createClient(env().SUPABASE_URL!, env().SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return globalForSupabase.__supabase;
}

const objectKey = (name: string) => `tts/${name}`;

type SaveInput = { name: string; buffer: Buffer; contentType: string };

/** Stores the file and returns the app URL to save in the database. */
export async function saveAudio({ name, buffer, contentType }: SaveInput): Promise<string> {
  if (!isSafeAudioName(name)) throw new Error("Unsafe audio file name");

  if (audioBackend() === "supabase") {
    const { error } = await supabase()
      .storage.from(env().SUPABASE_BUCKET)
      .upload(objectKey(name), buffer, { contentType, upsert: true, cacheControl: "3600" });
    if (error) throw new Error(`Supabase upload failed: ${error.message}`);
  } else {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(path.join(LOCAL_DIR, name), buffer, { mode: 0o600 });
  }

  return audioUrlFor(name);
}

export type AudioSource =
  | { kind: "redirect"; url: string }
  | { kind: "file"; buffer: Buffer };

/** Resolves a stored file for an already-authorised request. */
export async function openAudio(name: string): Promise<AudioSource | null> {
  if (!isSafeAudioName(name)) return null;

  if (audioBackend() === "supabase") {
    const { data, error } = await supabase()
      .storage.from(env().SUPABASE_BUCKET)
      .createSignedUrl(objectKey(name), SIGNED_URL_SECONDS);
    return error || !data?.signedUrl ? null : { kind: "redirect", url: data.signedUrl };
  }

  try {
    return { kind: "file", buffer: await readFile(path.join(LOCAL_DIR, name)) };
  } catch {
    return null;
  }
}

/** Used by /api/health: confirms the Supabase bucket exists and is private. */
export async function inspectAudioStorage(): Promise<{ backend: AudioBackend; ok: boolean; problem?: string }> {
  if (audioBackend() === "local") return { backend: "local", ok: true };

  const bucket = env().SUPABASE_BUCKET;
  const { data, error } = await supabase().storage.getBucket(bucket);
  if (error || !data) {
    return { backend: "supabase", ok: false, problem: `Bucket "${bucket}" not found. Run: npm run storage:setup` };
  }
  if (data.public) {
    return { backend: "supabase", ok: false, problem: `Bucket "${bucket}" is PUBLIC. Run: npm run storage:setup to make it private` };
  }
  return { backend: "supabase", ok: true };
}
