"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiArrowRightLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { BrandLockup } from "@/components/orderable/brand-lockup";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, rememberMe: true }),
      });
      if (response.ok) {
        router.push("/");
        router.refresh();
      } else if (response.status === 503) {
        setError("Sign-in is temporarily unavailable. Please try again shortly.");
      } else {
        const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
        setError(body.message || body.error || "Invalid email or password. Please try again.");
      }
    } catch {
      setError("Could not connect to Orderable. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background-full p-6">
      <div className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-sm sm:p-8">
        <BrandLockup className="px-0" />
        <h1 className="mt-8 text-title-1-medium text-text-primary">Welcome back</h1>
        <p className="mt-1 text-body-regular text-text-secondary">
          Review your WhatsApp orders in one clear inbox.
        </p>
        <form className="mt-6 flex flex-col gap-4" onSubmit={submit}>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            isRequired
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            isRequired
          />
          <div className="-mt-2 text-end">
            <Link className="text-body-2-regular text-accent-600 underline" href="/forgot-password">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" trailingIcon={RiArrowRightLine} disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
            >
              {error}
            </p>
          )}
        </form>
        <p className="mt-6 text-body-2-regular text-text-secondary">
          New to Orderable?{" "}
          <Link className="text-accent-600 underline" href="/sign-up">
            Create your workspace
          </Link>
        </p>
      </div>
    </main>
  );
}
