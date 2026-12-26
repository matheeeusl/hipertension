"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { GuestReadingsOffer } from "@/components/measure/GuestReadingsOffer";
import { Footer } from "@/components/shared/Footer";
import { useLocale } from "@/contexts/LocaleContext";
import { useAuth } from "@/hooks/useAuth";

/** What is on every screen: the name, the tabs and the way to Settings. */
export const AppFrame = ({ children }: { children: ReactNode }) => {
  const { t } = useLocale();
  const { status } = useAuth();
  // Addresses end in a slash on the published site.
  const path = usePathname().replace(/(.)\/$/, "$1");

  // The full set shows while sign-in is checked, so the published pages contain it.
  const tabs =
    status === "signedOut"
      ? [
          { href: "/", label: t.auth.signIn },
          { href: "/pressure", label: t.nav.pressure },
        ]
      : [
          { href: "/", label: t.nav.overview },
          { href: "/pressure", label: t.nav.pressure },
          { href: "/weight", label: t.nav.weight },
          { href: "/temperature", label: t.nav.temperature },
          { href: "/compare", label: t.nav.compare },
        ];
  const isCurrent = (href: string) => (path === href ? "page" : undefined);
  const page = [...tabs, { href: "/settings", label: t.nav.settings }].find((p) => p.href === path);

  return (
    <div className="flex min-h-dvh flex-col">
      <title>{page ? `${page.label} | ${t.appName}` : t.appName}</title>
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto max-w-4xl px-4">
          <div className="flex items-center justify-between pt-2">
            <span className="font-bold">{t.appName}</span>
            <Link
              href="/settings"
              aria-label={t.nav.settings}
              aria-current={isCurrent("/settings")}
              className="flex size-11 items-center justify-center rounded-full hover:bg-card aria-[current=page]:bg-card aria-[current=page]:text-primary"
            >
              <Settings size={20} aria-hidden />
            </Link>
          </div>
          <nav
            aria-label={t.nav.label}
            className={`-mx-4 flex overflow-x-auto px-4 text-[13px] min-[360px]:text-[15px] ${
              status === "signedOut" ? "gap-6" : "justify-between gap-1 min-[360px]:gap-2 md:justify-start md:gap-6"
            }`}
          >
            {tabs.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isCurrent(href)}
                className="flex min-h-11 items-center whitespace-nowrap border-b-[3px] border-transparent -outline-offset-2 hover:border-border aria-[current=page]:border-primary aria-[current=page]:font-bold"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <GuestReadingsOffer />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5">{children}</main>
      <Footer />
    </div>
  );
};
