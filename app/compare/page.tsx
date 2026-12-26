"use client";

import { SignInGate } from "@/components/auth/SignInGate";
import { Compare, ComparePlaceholder } from "@/components/compare/Compare";

export default function ComparePage() {
  return (
    <SignInGate placeholder={<ComparePlaceholder />}>
      <Compare />
    </SignInGate>
  );
}
