"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { RiArrowRightLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";

export default function SignUpPage() {
  const [name, setName] = useState("");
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
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      if (response.ok) router.push("/");
      else
        setError(
          "Account creation was not available. Check your details or configure the database connection.",
        );
    } catch {
      setError("Could not connect to Orderable. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background-full p-6">
      <div className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Image
            src="/brand/logos/svg/orderable-symbol-light.svg"
            alt=""
            width={36}
            height={36}
            unoptimized
            className="size-9"
          />
          <Image
            src="/brand/logos/svg/orderable-wordmark-light.svg"
            alt="orderable"
            width={180}
            height={33}
            unoptimized
            className="h-5 w-auto"
          />
        </div>
        <h1 className="mt-8 text-title-1-medium text-text-primary">Create your workspace</h1>
        <p className="mt-1 text-body-regular text-text-secondary">
          Start organizing the orders arriving in WhatsApp.
        </p>
        <form className="mt-6 flex flex-col gap-4" onSubmit={submit}>
          <Input label="Your name" value={name} onChange={setName} isRequired />
          <Input label="Email" type="email" value={email} onChange={setEmail} isRequired />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            minLength={8}
            isRequired
            hint="Use at least 8 characters."
          />
          <Button type="submit" trailingIcon={RiArrowRightLine} disabled={loading}>
            {loading ? "Creating account…" : "Create account"}
          </Button>
          {error && (
            <p role="alert" className="text-body-2-regular text-text-error-primary">
              {error}
            </p>
          )}
        </form>
        <p className="mt-6 text-body-2-regular text-text-secondary">
          Already have a workspace?{" "}
          <a className="text-accent-700 underline" href="/sign-in">
            Sign in
          </a>
        </p>
      </div>
    </main>
  );
}
