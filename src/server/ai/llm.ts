import OpenAI from "openai";
import type { z } from "zod";
import { env, keyList } from "@/lib/env";

/**
 * One OpenAI-compatible client for several free-tier providers.
 * Providers are tried in order; a failure (rate limit, bad JSON, schema mismatch)
 * falls through to the next one.
 */

export type LlmTask = "outline" | "code";

type ProviderName = "gemini" | "groq" | "openrouter";

type ProviderConfig = {
  baseURL: string;
  model: string;
  keys: string[];
  /** Whether `response_format: json_object` is reliably supported. */
  jsonMode: boolean;
};

const BASE_URLS: Record<ProviderName, string> = {
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

function providerConfig(name: ProviderName): ProviderConfig {
  const e = env();
  switch (name) {
    case "gemini":
      return {
        baseURL: BASE_URLS.gemini,
        model: e.GEMINI_MODEL,
        keys: keyList(e.GEMINI_API_KEYS, e.GEMINI_API_KEY),
        jsonMode: true,
      };
    case "groq":
      return {
        baseURL: BASE_URLS.groq,
        model: e.GROQ_MODEL,
        keys: keyList(e.GROQ_API_KEYS, e.GROQ_API_KEY),
        jsonMode: true,
      };
    case "openrouter":
      return {
        baseURL: BASE_URLS.openrouter,
        model: e.OPENROUTER_MODEL,
        keys: keyList(e.OPENROUTER_API_KEYS, e.OPENROUTER_API_KEY),
        jsonMode: false,
      };
  }
}

const isProviderName = (value: string): value is ProviderName =>
  value === "gemini" || value === "groq" || value === "openrouter";

const rotation = new Map<ProviderName, number>();

function nextKey(name: ProviderName, keys: string[]): string {
  const index = rotation.get(name) ?? 0;
  rotation.set(name, index + 1);
  return keys[index % keys.length];
}

function providersFor(task: LlmTask): ProviderName[] {
  const order = task === "code" ? env().LLM_ORDER_CODE : env().LLM_ORDER_OUTLINE;
  return order
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(isProviderName);
}

/** Pull a JSON value out of text that may be wrapped in a markdown fence or prose. */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced?.[1] ?? trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const first = candidate.search(/[{[]/);
    const last = Math.max(candidate.lastIndexOf("}"), candidate.lastIndexOf("]"));
    if (first >= 0 && last > first) {
      return JSON.parse(candidate.slice(first, last + 1));
    }
    throw new Error("Model did not return JSON");
  }
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly attempts: string[],
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export async function generateJson<S extends z.ZodType>(options: {
  task: LlmTask;
  system: string;
  user: string;
  schema: S;
  temperature?: number;
}): Promise<z.infer<S>> {
  const attempts: string[] = [];
  const providers = providersFor(options.task);

  for (const name of providers) {
    const config = providerConfig(name);
    if (config.keys.length === 0) {
      attempts.push(`${name}: no API key configured`);
      continue;
    }

    try {
      const client = new OpenAI({
        apiKey: nextKey(name, config.keys),
        baseURL: config.baseURL,
        timeout: 120_000,
        maxRetries: 0,
      });

      const completion = await client.chat.completions.create({
        model: config.model,
        temperature: options.temperature ?? 0.3,
        messages: [
          { role: "system", content: options.system },
          { role: "user", content: options.user },
        ],
        ...(config.jsonMode ? { response_format: { type: "json_object" as const } } : {}),
      });

      const text = completion.choices[0]?.message?.content;
      if (!text) throw new Error("empty response");

      return options.schema.parse(extractJson(text));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      attempts.push(`${name}: ${reason.slice(0, 200)}`);
      console.warn(`[llm] ${name} failed for ${options.task}:`, reason);
    }
  }

  throw new LlmError(
    "Could not generate content. Add a free API key for Gemini, Groq or OpenRouter in .env.local, or try again in a minute.",
    attempts,
  );
}
