import { Skeleton } from "./PageState";

/** A page with a title, the latest reading and the rest below it. */
export const PagePlaceholder = () => (
  <div className="space-y-6">
    <Skeleton className="h-8 w-40" />
    <LatestPlaceholder />
    <ReadingsPlaceholder />
  </div>
);

/** The latest reading: its age, the huge number and its category. */
export const LatestPlaceholder = () => (
  <div className="space-y-3">
    <Skeleton className="h-5 w-32" />
    <Skeleton className="h-20 w-60 md:h-28 md:w-80" />
    <Skeleton className="h-6 w-40" />
  </div>
);

/** A chart and a list of readings. */
export const ReadingsPlaceholder = () => (
  <div className="space-y-6">
    <Skeleton className="h-52" />
    <div className="space-y-3">
      <Skeleton className="h-12" />
      <Skeleton className="h-12" />
      <Skeleton className="h-12" />
    </div>
  </div>
);
