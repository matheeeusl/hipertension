"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { SignInGate } from "@/components/auth/SignInGate";
import { Skeleton } from "@/components/shared/PageState";
import { useLocale } from "@/contexts/LocaleContext";

const OverviewPlaceholder = () => (
  <div className="space-y-3">
    <Skeleton className="mb-5 h-8 w-40" />
    <Skeleton className="h-20 rounded-2xl" />
    <Skeleton className="h-20 rounded-2xl" />
    <Skeleton className="h-20 rounded-2xl" />
  </div>
);

/** Holds the place of the Overview: only the way to each measurement type so far. */
const Overview = () => {
  const { t } = useLocale();
  const types = [
    { href: "/pressure", name: t.measurementTypes.bloodPressure },
    { href: "/weight", name: t.measurementTypes.weight },
    { href: "/temperature", name: t.measurementTypes.temperature },
  ];
  return (
    <div className="space-y-3">
      <h1 className="mb-5 text-2xl font-bold">{t.nav.overview}</h1>
      {types.map(({ href, name }) => (
        <Link
          key={href}
          href={href}
          className="flex h-20 items-center justify-between rounded-2xl bg-card px-4 text-lg font-bold md:px-6"
        >
          {name}
          <ChevronRight size={18} aria-hidden className="text-muted-foreground" />
        </Link>
      ))}
    </div>
  );
};

/** The Overview, or the sign-in form at the same address, so signing in loads no other page. */
export default function OverviewPage() {
  return (
    <SignInGate placeholder={<OverviewPlaceholder />} guest={<LoginForm />}>
      <Overview />
    </SignInGate>
  );
}
