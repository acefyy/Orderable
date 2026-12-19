"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { BrandLockup } from "@/components/orderable/brand-lockup";

export function ResetPasswordForm({ token, invalidToken }: { token: string; invalidToken: boolean }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(invalidToken || !token ? "This password reset link is invalid or has expired." : "");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || invalidToken || password.length < 8 || password !== confirmation) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(body.message || body.error || "Could not reset your password.");
      }
      router.replace("/sign-in?passwordReset=1");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reset your password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background-full p-6">
      <div className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-sm sm:p-8">
        <BrandLockup className="px-0" />
        <h1 className="mt-8 text-title-1-medium text-text-primary">Set a new password</h1>
        <p className="mt-1 text-body-regular text-text-secondary">Choose a password with at least 8 characters.</p>
        <form className="mt-6 flex flex-col gap-4" onSubmit={submit}>
          <Input label="New password" type="password" autoComplete="new-password" value={password} onChange={setPassword} isRequired />
          <Input label="Confirm new password" type="password" autoComplete="new-password" value={confirmation} onChange={setConfirmation} isRequired />
          {password && confirmation && password !== confirmation && <p className="text-body-2-regular text-text-error-primary">Passwords do not match.</p>}
          <Button type="submit" disabled={busy || !token || invalidToken || password.length < 8 || password !== confirmation}>
            {busy ? "Updating…" : "Reset password"}
          </Button>
          {error && <p role="alert" className="text-body-2-regular text-text-error-primary">{error}</p>}
        </form>
        <p className="mt-6 text-body-2-regular text-text-secondary"><Link className="text-accent-600 underline" href="/sign-in">Back to sign in</Link></p>
      </div>
    </main>
  );
}
