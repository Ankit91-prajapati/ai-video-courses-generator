# VidCourse

Describe a topic and VidCourse writes the course outline, generates animated slide code, records a voice-over and plays the result as a video. Every AI piece has a free option.

## Free AI stack

| Job | Default tool | Why |
| --- | --- | --- |
| Course outline | Gemini 2.5 Flash (Google AI Studio), falls back to Llama 3.3 70B on Groq | Free tiers, reliable JSON |
| Slide code (HTML/CSS/Tailwind) | Qwen3 Coder via OpenRouter (`:free`), falls back to Gemini, then Groq | Code-tuned model |
| Voice-over | Kokoro 82M, runs locally (Apache-2.0) | No API key, no per-character cost |
| Video | Remotion Player, slides and audio synced in the browser | Free for individuals and teams of up to 3 |
| Database | Neon Postgres + Drizzle ORM | Free tier |

Providers are tried in the order set by `LLM_ORDER_OUTLINE` and `LLM_ORDER_CODE`. Free-tier limits and model names change, so models are env vars.

## Setup

```bash
npm install
cp .env.example .env.local     # fill in DATABASE_URL, JWT_SECRET and at least one LLM key
npm run db:push                # creates the tables (use db:generate + db:migrate for versioned migrations)
npm run dev
```

The first voice-over downloads the Kokoro model (~90 MB) from Hugging Face, so the first chapter is slower. Set `TTS_PROVIDER=none` for silent videos.

## Structure

```
src/
  app/                    routes only
    (auth)/sign-in, sign-up
    api/auth, courses, audio
    course/[courseId]
  features/               UI grouped by feature
    auth/ courses/ home/ player/
  components/             ui/ (shadcn), layout/, providers
  server/                 server-only code
    ai/                   llm.ts (provider fallback), prompts, course-generator, tts
    auth/                 session (JWT cookie)
    db/                   schema.ts, index.ts
    services/             courses.ts (business logic)
    storage/              audio.ts (local or Supabase)
  lib/                    env.ts (validated config), api.ts, utils.ts
```

Route handlers stay thin: validate with zod, call a service, return JSON.
