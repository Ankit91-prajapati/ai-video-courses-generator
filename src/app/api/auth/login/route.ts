import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { signSession, setSessionCookie } from "@/server/auth/session";
import { getDb, schema } from "@/server/db";
import { HttpError, parseBody, route } from "@/server/http";

export const runtime = "nodejs";

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: z.string().min(1, "Enter your password"),
});

export const POST = route(async (req: Request) => {
  const { email, password } = await parseBody(req, bodySchema);

  const [user] = await getDb().select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !valid) throw new HttpError(401, "Email or password is incorrect");

  const sessionUser = { id: user.id, name: user.name, email: user.email };
  const response = NextResponse.json(sessionUser);
  setSessionCookie(response, await signSession(sessionUser));
  return response;
});
