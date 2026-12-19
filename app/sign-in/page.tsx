import { redirect } from "next/navigation";
import { isWebAppConfigured } from "@/lib/env";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  if (!isWebAppConfigured()) {
    redirect("/setup");
  }
  return <SignInForm />;
}
