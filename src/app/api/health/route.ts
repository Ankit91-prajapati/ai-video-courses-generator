import { getTableConfig } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { env, keyList } from "@/lib/env";
import { getDb, schema } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toSnake = (value: string) => value.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);

type Step = { ok: boolean; detail?: unknown };

/**
 * Development-only diagnostics: open http://localhost:3000/api/health
 * Checks environment, database connection, tables and columns, and a real query.
 * Never returns secret values.
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const report: Record<string, Step> = {};
  const stackOf = (error: unknown) => (error instanceof Error ? (error.stack ?? error.message) : String(error));

  // 1. environment
  try {
    const e = env();
    report.env = {
      ok: true,
      detail: {
        llmKeys: {
          gemini: keyList(e.GEMINI_API_KEYS, e.GEMINI_API_KEY).length,
          groq: keyList(e.GROQ_API_KEYS, e.GROQ_API_KEY).length,
          openrouter: keyList(e.OPENROUTER_API_KEYS, e.OPENROUTER_API_KEY).length,
        },
        tts: e.TTS_PROVIDER,
        audioStorage: e.AUDIO_STORAGE,
      },
    };
  } catch (error) {
    report.env = { ok: false, detail: stackOf(error) };
    return NextResponse.json(report, { status: 500 });
  }

  const db = getDb();

  // 2. connection
  try {
    await db.execute(sql`select 1`);
    report.connection = { ok: true };
  } catch (error) {
    report.connection = { ok: false, detail: stackOf(error) };
    return NextResponse.json(report, { status: 500 });
  }

  // 3. tables and columns: schema.ts versus the real database
  try {
    const rows = (await db.execute(
      sql`select table_name, column_name from information_schema.columns where table_schema = 'public'`,
    )) as unknown as { rows?: Array<{ table_name: string; column_name: string }> } | Array<{ table_name: string; column_name: string }>;
    const list = Array.isArray(rows) ? rows : (rows.rows ?? []);

    const actual = new Map<string, Set<string>>();
    for (const row of list) {
      if (!actual.has(row.table_name)) actual.set(row.table_name, new Set());
      actual.get(row.table_name)!.add(row.column_name);
    }

    const problems: string[] = [];
    for (const table of [schema.users, schema.courses, schema.slides]) {
      const config = getTableConfig(table);
      const have = actual.get(config.name);
      if (!have) {
        problems.push(`table "${config.name}" is missing`);
        continue;
      }
      const expected = config.columns.map((column) => toSnake(column.name));
      for (const name of expected) if (!have.has(name)) problems.push(`${config.name}.${name} is missing in the database`);
      for (const name of have) if (!expected.includes(name)) problems.push(`${config.name}.${name} exists in the database but not in schema.ts`);
    }

    report.schema = problems.length
      ? { ok: false, detail: [...problems, "Fix: drop old tables and run `npm run db:push` against THIS DATABASE_URL"] }
      : { ok: true };
  } catch (error) {
    report.schema = { ok: false, detail: stackOf(error) };
  }

  // 4. a real drizzle query, so query building and column casing are exercised
  try {
    await db.select({ id: schema.users.id, email: schema.users.email }).from(schema.users).limit(1);
    await db.select({ id: schema.courses.id }).from(schema.courses).limit(1);
    await db.select({ id: schema.slides.id }).from(schema.slides).limit(1);
    report.queries = { ok: true };
  } catch (error) {
    report.queries = { ok: false, detail: stackOf(error) };
  }

  const ok = Object.values(report).every((step) => step.ok);
  return NextResponse.json({ ok, ...report }, { status: ok ? 200 : 500 });
}
