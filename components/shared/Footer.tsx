"use client";

import { useLocale } from "@/contexts/LocaleContext";

export const Footer = () => {
  const { t } = useLocale();
  return (
    <footer className="border-t px-4 py-4 text-center text-xs text-muted-foreground">
      {t.copyright}
    </footer>
  );
};
