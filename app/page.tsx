"use client";

import { LoginForm } from "@/components/auth/LoginForm";
import { SignInGate } from "@/components/auth/SignInGate";
import { Overview, OverviewPlaceholder } from "@/components/overview/Overview";

/** The Overview, or the sign-in form at the same address, so signing in loads no other page. */
export default function OverviewPage() {
  return (
    <SignInGate placeholder={<OverviewPlaceholder />} guest={<LoginForm />}>
      <Overview />
    </SignInGate>
  );
}
