"use client";

import Link from "next/link";
import { useLocale } from "@/contexts/LocaleContext";

/** For an address that no page has. GitHub Pages shows it too, as 404.html. */
export default function NotFoundPage() {
  const { t } = useLocale();
  return (
    <div className="space-y-3">
      <title>{`${t.notFound.title} | ${t.appName}`}</title>
      <h1 className="text-2xl font-bold">{t.notFound.title}</h1>
      <p className="text-muted-foreground">{t.notFound.hint}</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
      >
        {t.notFound.toStart}
      </Link>
    </div>
  );
}
