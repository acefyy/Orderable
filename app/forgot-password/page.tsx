"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { BrandLockup } from "@/components/orderable/brand-lockup";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/account/email-status", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ configured: boolean }>)
      .then((status) => setConfigured(status.configured))
      .catch(() => setConfigured(false));
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), redirectTo: `${window.location.origin}/reset-password` }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(body.message || body.error || "Could not request a password reset.");
      }
      setMessage("If an account exists for this email, a password reset link is on its way.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request a password reset.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background-full p-6">
      <div className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-sm sm:p-8">
        <BrandLockup className="px-0" />
        <h1 className="mt-8 text-title-1-medium text-text-primary">Forgot password?</h1>
        <p className="mt-1 text-body-regular text-text-secondary">Enter your account email and we’ll send a reset link.</p>
        {configured === false ? (
          <p className="mt-6 rounded-xl bg-background-secondary-default p-4 text-body-regular text-text-secondary" role="status">
            Password reset is unavailable because email delivery is not configured.
          </p>
        ) : (
          <form className="mt-6 flex flex-col gap-4" onSubmit={submit}>
            <Input label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} isRequired />
            <Button type="submit" disabled={busy || configured !== true}>
              {busy ? "Sending…" : "Send reset link"}
            </Button>
            {message && <p role="status" className="text-body-2-regular text-text-secondary">{message}</p>}
            {error && <p role="alert" className="text-body-2-regular text-text-error-primary">{error}</p>}
          </form>
        )}
        <p className="mt-6 text-body-2-regular text-text-secondary"><Link className="text-accent-600 underline" href="/sign-in">Back to sign in</Link></p>
      </div>
    </main>
  );
}
