"use client";

import type { CSSProperties } from "react";
import { Toaster } from "sonner";
import { useLocale } from "@/contexts/LocaleContext";

/** Above the Add bar. */
const OFFSET = { bottom: "calc(6rem + env(safe-area-inset-bottom))" };

/** The app's colours, which follow the theme, instead of the library's. */
const style = {
  fontFamily: "inherit",
  "--success-bg": "hsl(var(--card))",
  "--success-border": "hsl(var(--input))",
  "--success-text": "hsl(var(--good))",
  "--error-bg": "hsl(var(--card))",
  "--error-border": "hsl(var(--input))",
  "--error-text": "hsl(var(--destructive))",
} as CSSProperties;

/** Where short messages such as "Reading added" appear. */
export const Toasts = () => {
  const { t } = useLocale();
  return (
    <Toaster
      richColors
      containerAriaLabel={t.messages}
      style={style}
      toastOptions={{ style: { fontSize: "0.875rem" } }}
      offset={OFFSET}
      mobileOffset={OFFSET}
    />
  );
};
