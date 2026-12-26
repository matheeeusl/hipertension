"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LocaleSwitch } from "@/components/nav/LocaleSwitch";
import { ThemeSwitch } from "@/components/nav/ThemeSwitch";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useAuth } from "@/hooks/useAuth";

const row = "flex flex-wrap items-center justify-between gap-3 py-4";

/** Open to everyone, so it doesn't wait for the sign-in check. */
export default function SettingsPage() {
  const { t } = useLocale();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      router.push("/");
    } catch {
      toast.error(t.settings.signOutError);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold">{t.nav.settings}</h1>
      <div className="divide-y">
        <div className={row}>
          <span>{t.settings.language}</span>
          <LocaleSwitch />
        </div>
        <div className={row}>
          <span>{t.settings.theme}</span>
          <ThemeSwitch />
        </div>
        {user && (
          <div className={row}>
            <span className="break-all">{user.email}</span>
            <Button variant="outline" size="lg" onClick={handleSignOut} disabled={isSigningOut}>
              {t.nav.signOut}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
