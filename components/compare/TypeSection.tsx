import { useId, type ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { PageState, Skeleton } from "@/components/shared/PageState";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import type { Period } from "@/utils/readingHistory";
import type { ComparedType } from "./comparedType";

interface Props {
  type: ComparedType;
  period: Period;
  /** Beside the name, two lines high at most. */
  aside?: ReactNode;
  /** Its chart, shown once there is something to draw. */
  children?: ReactNode;
}

/** One measurement type: its name and its chart, or why there is none. */
export const TypeSection = ({ type, period, aside, children }: Props) => {
  const { t } = useLocale();
  const title = useId();
  const name = t.measurementTypes[type.type];
  return (
    <section aria-labelledby={title} className="py-3 first:pt-0 last:pb-0">
      <div className={`flex flex-wrap justify-between gap-x-3 ${type.hasPoints ? "min-h-12" : ""}`}>
        <h2 id={title} className="font-bold">
          {name}
        </h2>
        {aside}
      </div>
      {type.failed ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2">
            <WifiOff size={18} aria-hidden />
            {t.pageState.connectionError}
          </p>
          <Button className="min-h-11" onClick={type.retry}>
            {t.pageState.tryAgain}
            <span className="sr-only">: {name}</span>
          </Button>
        </div>
      ) : (
        <PageState
          loading={type.isLoading}
          failed={false}
          retry={type.retry}
          placeholder={<Skeleton className="mt-3 h-36" />}
        >
          {type.hasPoints ? (
            children
          ) : (
            <p className="text-muted-foreground">{t.period.none[period]}</p>
          )}
        </PageState>
      )}
    </section>
  );
};
