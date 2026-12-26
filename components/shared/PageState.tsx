"use client";

import { ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { cn } from "@/lib/utils";

/** One block of a placeholder. Give it the size of what it stands for. */
export const Skeleton = ({ className }: { className?: string }) => (
  <div
    className={cn("animate-pulse rounded-lg bg-placeholder motion-reduce:animate-none", className)}
  />
);

const ConnectionError = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useLocale();
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-8">
      <WifiOff aria-hidden />
      <div>
        <p className="font-semibold">{t.pageState.connectionError}</p>
        <p className="text-muted-foreground">{t.pageState.connectionHint}</p>
      </div>
      <Button size="lg" onClick={onRetry}>
        {t.pageState.tryAgain}
      </Button>
    </div>
  );
};

interface Props {
  loading: boolean;
  failed: boolean;
  retry: () => void;
  /** Skeletons in the shape of the content, so the page doesn't jump. */
  placeholder: ReactNode;
  children: ReactNode;
}

/**
 * What a page, or a part of one, shows until its content is there. Fits
 * `useAccountReadings`: `isLoading`, `failed` and `retry`. An empty list is
 * content: say so in the children.
 */
export const PageState = ({ loading, failed, retry, placeholder, children }: Props) => {
  const { t } = useLocale();
  if (failed) return <ConnectionError onRetry={retry} />;
  if (loading) {
    return (
      <div role="status">
        <span className="sr-only">{t.pageState.loading}</span>
        <div aria-hidden>{placeholder}</div>
      </div>
    );
  }
  return children;
};
