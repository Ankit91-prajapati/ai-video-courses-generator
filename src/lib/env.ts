
import { z } from "zod";

/**
 * Server-side environment, validated once on first use.
 * Validation is lazy so next build does not need every secret present.
 */
const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    // Database
    DATABASE_URL: z.url(),

    // Auth
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

    // Gemini
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_API_KEYS: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-2.5-flash"),

    // Groq
    GROQ_API_KEY: z.string().optional(),
    GROQ_API_KEYS: z.string().optional(),
    GROQ_MODEL: z.string().default("llama-3.3-70b-versatile"),

    // OpenRouter
    OPENROUTER_API_KEY: z.string().optional(),
    OPENROUTER_API_KEYS: z.string().optional(),
    OPENROUTER_MODEL: z.string().default("qwen/qwen3-coder:free"),

    // LLM provider order
    LLM_ORDER_OUTLINE: z.string().default("gemini,groq,openrouter"),
    LLM_ORDER_CODE: z.string().default("openrouter,gemini,groq"),

    // Text-to-speech: FonadaLabs
    TTS_PROVIDER: z.enum(["fonadalabs", "none"]).default("fonadalabs"),

    FONADALABS_API_KEY: z.string().optional(),
    FONADALABS_MODEL: z.string().default("klone_v3_flash"),
    FONADALABS_VOICE_ID: z.string().optional(),
    FONADALABS_LANGUAGE: z.string().default("hi"),

    // Audio storage
    AUDIO_STORAGE: z.enum(["local", "supabase"]).default("local"),

    SUPABASE_URL: z.string().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
    SUPABASE_BUCKET: z.string().default("ai-audio-store"),
  })
  .superRefine((data, ctx) => {
    if (data.TTS_PROVIDER === "fonadalabs") {
      if (!data.FONADALABS_API_KEY?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["FONADALABS_API_KEY"],
          message: "FonadaLabs API key is required.",
        });
      }

      if (!data.FONADALABS_VOICE_ID?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["FONADALABS_VOICE_ID"],
          message: "FonadaLabs voice ID is required.",
        });
      }
    }

    if (data.AUDIO_STORAGE === "supabase") {
      if (!data.SUPABASE_URL?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["SUPABASE_URL"],
          message: "Supabase URL is required when AUDIO_STORAGE=supabase.",
        });
      }

      if (!data.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["SUPABASE_SERVICE_ROLE_KEY"],
          message: "Supabase service role key is required when AUDIO_STORAGE=supabase.",
        });
      }
    }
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

    throw new Error(
      `Invalid environment configuration:\n${details}\nSee .env.example.`
    );
  }

  cached = parsed.data;
  return cached;
}

/** Split comma-separated API keys, ignoring blanks. */
export function keyList(...values: Array<string | undefined>): string[] {
  return values
    .flatMap((value) => (value ?? "").split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}
