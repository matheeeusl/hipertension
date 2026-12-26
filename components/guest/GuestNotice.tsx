"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";

/** Tells a guest that readings don't outlive this tab, and how to keep them. */
export const GuestNotice = () => {
  const { t } = useLocale();
  return (
    <div className="flex gap-3 rounded-lg bg-card px-4 pb-1 pt-3">
      <Info size={20} aria-hidden className="mt-0.5 shrink-0 text-primary" />
      <div>
        <p>{t.guestReadings.notice}</p>
        {/* Signing in offers to move them to the account. */}
        <Link
          href="/"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
        >
          {t.guestReadings.signIn}
        </Link>
      </div>
    </div>
  );
};
