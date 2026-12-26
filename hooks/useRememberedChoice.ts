import { useCallback, useEffect, useLayoutEffect, useState } from "react";

/**
 * A choice kept on this device. `read` gives the remembered value or the
 * default, and must be a stable function that doesn't throw. The value is undefined only
 * while React takes over the published page, which can't know the choice.
 * Without storage, the choice lasts for the visit.
 */
export const useRememberedChoice = <T extends string>(key: string, read: () => T) => {
  const [value, setValue] = useState<T>();

  // A layout effect, so that nothing is painted with the default first.
  useLayoutEffect(() => setValue(read()), [read]);

  // Follow a change made in another tab.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      if (event.key === key) setValue(read());
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, [key, read]);

  const choose = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        // Storage is blocked or full: keep it for this visit.
      }
    },
    [key],
  );

  return [value, choose] as const;
};
