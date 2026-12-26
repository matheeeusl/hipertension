import { Skeleton } from "./PageState";

/** A page with a title and content below it. */
export const PagePlaceholder = () => (
  <div className="space-y-6">
    <Skeleton className="h-8 w-40" />
    <ReadingsPlaceholder />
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
