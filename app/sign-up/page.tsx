import { redirect } from "next/navigation";
import { isWebAppConfigured } from "@/lib/env";
import { SignUpForm } from "./sign-up-form";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  if (!isWebAppConfigured()) {
    redirect("/setup");
  }
  return <SignUpForm />;
}
