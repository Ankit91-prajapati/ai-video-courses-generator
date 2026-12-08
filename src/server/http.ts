import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { LlmError } from "@/server/ai/llm";
import { getSession } from "@/server/auth/session";
import type { SessionUser } from "@/features/courses/types";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) throw new HttpError(401, "Sign in to continue");
  return user;
}

/** Parse a JSON body with a zod schema; throws HttpError(400) on bad input. */
export async function parseBody<T>(req: Request, schema: { parse: (value: unknown) => T }): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
  return schema.parse(body);
}

/** Wrap a route handler so errors become consistent JSON responses. */
export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      if (error instanceof ZodError) {
        const message = error.issues[0]?.message ?? "Invalid request";
        return NextResponse.json({ error: message }, { status: 400 });
      }
      if (error instanceof LlmError) {
        console.error("[llm]", error.attempts);
        return NextResponse.json({ error: error.message }, { status: 502 });
      }
      console.error("[api]", error instanceof Error ? error.stack : error);
      return NextResponse.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}
