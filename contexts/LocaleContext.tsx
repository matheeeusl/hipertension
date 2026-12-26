"use client";

import { createContext, useContext, useLayoutEffect, ReactNode } from "react";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import { translations, type Locale } from "@/locales";
import type { Translations } from "@/locales/en";
import { HIDE_WORDS, startingLocale } from "@/utils/startingLocale";

interface LocaleContextType {
  locale: Locale;
  t: Translations;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextType>({
  locale: "en",
  t: translations.en,
  setLocale: () => {},
});

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  const [chosen, setLocale] = useRememberedChoice("locale", startingLocale);
  const locale = chosen ?? "en";

  useLayoutEffect(() => {
    if (!chosen) return;
    document.documentElement.lang = chosen;
    document.documentElement.removeAttribute(HIDE_WORDS);
  }, [chosen]);

  return (
    <LocaleContext.Provider value={{ locale, t: translations[locale], setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
};

export const useLocale = () => useContext(LocaleContext);
