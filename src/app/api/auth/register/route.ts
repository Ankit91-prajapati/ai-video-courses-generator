import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { signSession, setSessionCookie } from "@/server/auth/session";
import { getDb, schema } from "@/server/db";
import { HttpError, parseBody, route } from "@/server/http";

export const runtime = "nodejs";

const bodySchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: z.string().min(8, "Use at least 8 characters").max(128),
});

export const POST = route(async (req: Request) => {
  const { name, email, password } = await parseBody(req, bodySchema);
  const db = getDb();

  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (existing) throw new HttpError(409, "An account with this email already exists");

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db.insert(schema.users).values({ name, email, passwordHash }).returning();

  const sessionUser = { id: user.id, name: user.name, email: user.email };
  const response = NextResponse.json(sessionUser, { status: 201 });
  setSessionCookie(response, await signSession(sessionUser));
  return response;
});
