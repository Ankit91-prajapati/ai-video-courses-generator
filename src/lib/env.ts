import { z } from "zod";

/**
 * Server-side environment, validated once on first use.
 * Validation is lazy so `next build` does not need every secret present.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Database (Neon Postgres free tier works)
  DATABASE_URL: z.url(),

  // Auth
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

  // LLM providers. Each accepts one key (…_API_KEY) or several (…_API_KEYS, comma separated)
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_API_KEYS: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_API_KEYS: z.string().optional(),
  GROQ_MODEL: z.string().default("llama-3.3-70b-versatile"),
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_API_KEYS: z.string().optional(),
  OPENROUTER_MODEL: z.string().default("qwen/qwen3-coder:free"),

  // Which providers to try, in order, for each kind of work
  LLM_ORDER_OUTLINE: z.string().default("gemini,groq,openrouter"),
  LLM_ORDER_CODE: z.string().default("openrouter,gemini,groq"),

  // Voice-over
  TTS_PROVIDER: z.enum(["kokoro", "none"]).default("kokoro"),
  KOKORO_VOICE: z.string().default("af_heart"),

  // Where generated audio is stored
  AUDIO_STORAGE: z.enum(["local", "supabase"]).default("local"),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_BUCKET: z.string().default("ai-audio-store"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;

  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}\nSee .env.example.`);
  }

  cached = parsed.data;
  return cached;
}

/** Split a comma separated list of keys, ignoring blanks. */
export function keyList(...values: Array<string | undefined>): string[] {
  return values
    .flatMap((value) => (value ?? "").split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}
