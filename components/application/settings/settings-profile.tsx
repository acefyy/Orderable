"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { SettingsCard } from "./settings-rows";

async function readError(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
  return body.message || body.error || fallback;
}

export function SettingsProfile({ onSaved }: { onSaved?: () => void } = {}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const [profileResponse, emailResponse] = await Promise.all([
        fetch("/api/account/profile", { cache: "no-store" }),
        fetch("/api/account/email-status", { cache: "no-store" }),
      ]);
      if (!profileResponse.ok) throw new Error(await readError(profileResponse, "Could not load your profile."));
      const data = (await profileResponse.json()) as {
        user: { name: string; email: string; emailVerified: boolean };
      };
      setName(data.user.name);
      setEmail(data.user.email);
      setEmailVerified(data.user.emailVerified);
      if (emailResponse.ok) {
        const status = (await emailResponse.json()) as { configured: boolean };
        setEmailConfigured(status.configured);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const runAction = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      onSaved?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request could not be completed.");
    } finally {
      setBusy(false);
    }
  };

  const saveName = () => runAction(async () => {
    const response = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) throw new Error(await readError(response, "Could not update your name."));
    const data = (await response.json()) as { user: { name: string } };
    setName(data.user.name);
    router.refresh();
  }, "Name saved.");

  const changePassword = () => runAction(async () => {
    const response = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: false }),
    });
    if (!response.ok) throw new Error(await readError(response, "Could not change your password."));
    setCurrentPassword("");
    setNewPassword("");
  }, "Password changed.");

  const revokeOtherSessions = () => runAction(async () => {
    const response = await fetch("/api/auth/revoke-other-sessions", { method: "POST" });
    if (!response.ok) throw new Error(await readError(response, "Could not sign out other sessions."));
  }, "Other sessions have been signed out.");

  const sendVerification = () => runAction(async () => {
    const response = await fetch("/api/auth/send-verification-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, callbackURL: "/" }),
    });
    if (!response.ok) throw new Error(await readError(response, "Could not send a verification email."));
  }, "Verification email sent.");

  const deleteAccount = () => runAction(async () => {
    const response = await fetch("/api/auth/delete-user", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: deletePassword }),
    });
    if (!response.ok) throw new Error(await readError(response, "Account deletion was stopped."));
    router.replace("/sign-in?accountDeleted=1");
    router.refresh();
  }, "Account deleted.");

  return (
    <div className="flex w-full flex-col gap-6">
      <SettingsCard className="gap-4 p-4">
        <div>
          <h3 className="text-headline-medium text-text-primary">Profile</h3>
          <p className="text-body-2-regular text-text-secondary">Your account name and sign-in email.</p>
        </div>
        <Input label="Name" autoComplete="name" value={name} onChange={setName} isDisabled={loading} />
        <Input label="Email" type="email" autoComplete="email" value={email} isDisabled />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="small" onClick={saveName} disabled={busy || loading || !name.trim()}>
            Save name
          </Button>
          <span className="text-body-2-regular text-text-secondary">
            {emailVerified ? "Email verified" : "Email not verified"}
          </span>
          {!emailVerified && (
            <Button variant="secondary" size="small" onClick={sendVerification} disabled={busy || !emailConfigured}>
              Send verification email
            </Button>
          )}
        </div>
        {!emailConfigured && <p className="text-body-2-regular text-text-secondary">Email verification is unavailable until email delivery is configured.</p>}
      </SettingsCard>

      <SettingsCard className="gap-4 p-4">
        <div>
          <h3 className="text-headline-medium text-text-primary">Password</h3>
          <p className="text-body-2-regular text-text-secondary">Choose a new password for your account.</p>
        </div>
        <Input label="Current password" type="password" autoComplete="current-password" value={currentPassword} onChange={setCurrentPassword} />
        <Input label="New password" type="password" autoComplete="new-password" value={newPassword} onChange={setNewPassword} />
        <div className="flex flex-wrap gap-3">
          <Button size="small" onClick={changePassword} disabled={busy || !currentPassword || newPassword.length < 8}>
            Change password
          </Button>
          <Button variant="secondary" size="small" onClick={revokeOtherSessions} disabled={busy}>
            Sign out other sessions
          </Button>
        </div>
      </SettingsCard>

      <SettingsCard className="gap-4 p-4">
        <div>
          <h3 className="text-headline-medium text-text-primary">Delete account</h3>
          <p className="text-body-2-regular text-text-secondary">This permanently removes your account and its stored data. Connected WhatsApp cleanup must be confirmed first.</p>
        </div>
        <Input label="Current password" type="password" autoComplete="current-password" value={deletePassword} onChange={setDeletePassword} />
        <Input label={'Type DELETE to confirm'} value={deleteConfirmation} onChange={setDeleteConfirmation} />
        <Button variant="secondary" size="small" onClick={deleteAccount} disabled={busy || !deletePassword || deleteConfirmation !== "DELETE"}>
          Delete account
        </Button>
      </SettingsCard>

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={error ? "text-body-2-regular text-text-error-primary" : "text-body-2-regular text-text-secondary"}>
          {error || message}
        </p>
      )}
    </div>
  );
}
