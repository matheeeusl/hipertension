"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/contexts/LocaleContext";
import { PageState } from "./PageState";
import { PagePlaceholder } from "./placeholders";

/** Stands at an old address and leads to the new one. A static site has no redirects. */
export const MovedPage = ({ to }: { to: string }) => {
  const { t } = useLocale();
  const router = useRouter();
  useEffect(() => router.replace(to), [router, to]);
  return (
    <>
      <title>{t.appName}</title>
      <PageState loading failed={false} retry={() => {}} placeholder={<PagePlaceholder />}>
        {null}
      </PageState>
    </>
  );
};
