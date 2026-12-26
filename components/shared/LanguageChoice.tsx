"use client";

import { useLocale } from "@/contexts/LocaleContext";
import type { Locale } from "@/locales";
import { ChoiceGroup } from "./ChoiceGroup";

/** Each language is written in itself, so people find theirs whatever the page is in. */
const languages: { value: Locale; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "pt-BR", label: "Português", lang: "pt-BR" },
];

export const LanguageChoice = () => {
  const { t, locale, setLocale } = useLocale();
  return (
    <ChoiceGroup
      label={t.settings.language}
      options={languages}
      value={locale}
      onChange={setLocale}
    />
  );
};
