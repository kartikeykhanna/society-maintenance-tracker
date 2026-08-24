"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/field";

// A client component: it holds state and responds to typing, so it ships JS to
// the browser. Compare with the list pages, which are server components and
// ship none. Rule of thumb: interactive => "use client", everything else stays
// on the server.

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget));

    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();

    if (!res.ok) {
      setError(json.error ?? "That didn't work. Try again.");
      setBusy(false);
      return;
    }
    // refresh() re-runs the server components so the new cookie is picked up.
    router.replace(json.role === "ADMIN" ? "/admin" : "/complaints");
    router.refresh();
  }

  return (
    <div>
      <p className="eyebrow">{isRegister ? "New resident" : "Welcome back"}</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">
        {isRegister ? "Create your account" : "Sign in"}
      </h1>

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        {isRegister && (
          <>
            <div>
              <Label htmlFor="name">Full name</Label>
              <Input id="name" name="name" required placeholder="Aravind Krishnan" />
            </div>
            <div>
              <Label htmlFor="flatNumber">Flat number</Label>
              <Input id="flatNumber" name="flatNumber" required placeholder="B-402" />
            </div>
          </>
        )}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required placeholder="you@example.com" />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={isRegister ? 8 : 1}
            placeholder={isRegister ? "At least 8 characters" : "••••••••"}
          />
        </div>

        <FieldError>{error}</FieldError>

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Just a moment…" : isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-concrete">
        {isRegister ? "Already registered? " : "New here? "}
        <Link
          href={isRegister ? "/login" : "/register"}
          className="font-medium text-ink underline underline-offset-4"
        >
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
