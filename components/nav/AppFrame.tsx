"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";
import { GuestReadingsOffer } from "@/components/guest/GuestReadingsOffer";
import { AddBar } from "@/components/reading/AddBar";
import { ReadingPanelProvider, useReadingPanel } from "@/components/reading/ReadingPanelProvider";
import { Footer } from "@/components/shared/Footer";
import { useLocale } from "@/contexts/LocaleContext";
import { useAuth } from "@/hooks/useAuth";
import { usePagePath } from "@/hooks/usePagePath";

/** Where the panel for readings leaves a message when signing out interrupted it. */
const NoticePlace = () => <div ref={useReadingPanel().setNoticePlace} />;

/** What is on every screen: the name, the tabs, the way to Settings and the way to add a reading. */
export const AppFrame = ({ children }: { children: ReactNode }) => {
  const { t } = useLocale();
  const { status } = useAuth();
  const path = usePagePath();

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

  const isSignInPage = status === "signedOut" && path === "/";

  return (
    <ReadingPanelProvider>
      <div className="flex min-h-dvh flex-col">
        {page && <title>{`${page.label} | ${t.appName}`}</title>}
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
              className={`-mx-4 flex overflow-x-auto px-4 text-[0.8125rem] min-[360px]:text-[0.9375rem] ${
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
        <NoticePlace />
        <GuestReadingsOffer />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5">{children}</main>
        <Footer />
        {!isSignInPage && <AddBar />}
      </div>
    </ReadingPanelProvider>
  );
};
