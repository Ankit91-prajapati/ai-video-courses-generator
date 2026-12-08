"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage } from "@/lib/api";
import type { SessionUser } from "@/features/courses/types";
import { useAuth } from "./auth-provider";

type Mode = "sign-in" | "sign-up";

const COPY = {
  "sign-in": {
    title: "Sign in",
    lead: "Pick up where you left off.",
    submit: "Sign in",
    busy: "Signing in",
    endpoint: "/api/auth/login",
    swapText: "New here?",
    swapLink: "Create an account",
    swapHref: "/sign-up",
  },
  "sign-up": {
    title: "Create your account",
    lead: "Free to start. Your first courses are on us.",
    submit: "Create account",
    busy: "Creating account",
    endpoint: "/api/auth/register",
    swapText: "Already have an account?",
    swapLink: "Sign in",
    swapHref: "/sign-in",
  },
} as const;

export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const router = useRouter();
  const search = useSearchParams();
  const { setUser } = useAuth();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form) as Record<string, string>;

    setPending(true);
    try {
      const user = await api<SessionUser>(copy.endpoint, { method: "POST", json: payload });
      setUser(user);
      const next = search.get("redirect");
      router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="font-heading text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{copy.lead}</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        {mode === "sign-up" && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" autoComplete="name" required />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            minLength={mode === "sign-up" ? 8 : undefined}
            required
          />
          {mode === "sign-up" && <p className="text-xs text-muted-foreground">Use at least 8 characters.</p>}
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? `${copy.busy}…` : copy.submit}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        {copy.swapText}{" "}
        <Link href={copy.swapHref} className="font-medium text-primary underline-offset-4 hover:underline">
          {copy.swapLink}
        </Link>
      </p>
    </div>
  );
}
