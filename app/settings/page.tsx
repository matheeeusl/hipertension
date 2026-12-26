"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { ChoiceGroup } from "@/components/shared/ChoiceGroup";
import { LanguageChoice } from "@/components/shared/LanguageChoice";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useAuth } from "@/hooks/useAuth";
import { unitLabel } from "@/utils/measurementTypes";

const row = "flex flex-wrap items-center justify-between gap-3 py-4";

/** Open to everyone, so it doesn't wait for the sign-in check. */
export default function SettingsPage() {
  const { t } = useLocale();
  const { theme = "system", setTheme } = useTheme();
  const { unit, setUnit } = useTemperatureUnit();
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
          <LanguageChoice />
        </div>
        <div className={row}>
          <span>{t.settings.theme}</span>
          <ChoiceGroup
            label={t.settings.theme}
            options={[
              { value: "system", label: t.settings.themes.device },
              { value: "light", label: t.settings.themes.light },
              { value: "dark", label: t.settings.themes.dark },
            ]}
            value={theme}
            onChange={setTheme}
          />
        </div>
        <div className={row}>
          <span>{t.settings.temperatureUnit}</span>
          <ChoiceGroup
            label={t.settings.temperatureUnit}
            options={[
              { value: "C", label: unitLabel("temperature", "C") },
              { value: "F", label: unitLabel("temperature", "F") },
            ]}
            value={unit}
            onChange={setUnit}
          />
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
