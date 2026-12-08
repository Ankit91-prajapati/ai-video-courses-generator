import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { env } from "@/lib/env";
import type { SessionUser } from "@/features/courses/types";

const COOKIE_NAME = "session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const secretKey = () => new TextEncoder().encode(env().JWT_SECRET);

export async function signSession(user: SessionUser): Promise<string> {
  return new SignJWT({ name: user.name, email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

async function verifySession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || typeof payload.email !== "string") return null;
    return { id, email: payload.email, name: typeof payload.name === "string" ? payload.name : "" };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return token ? verifySession(token) : null;
}

const cookieOptions = () => ({
  httpOnly: true,
  secure: env().NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set({ name: COOKIE_NAME, value: token, maxAge: MAX_AGE_SECONDS, ...cookieOptions() });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({ name: COOKIE_NAME, value: "", maxAge: 0, ...cookieOptions() });
}
