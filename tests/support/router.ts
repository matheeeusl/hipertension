import { useSyncExternalStore } from "react";

/** In-memory stand-in for `next/navigation`, so screens can move between addresses. */

let path = "/";
const listeners = new Set<() => void>();

const push = (next: string) => {
  path = next;
  listeners.forEach((listener) => listener());
};

const router = { push, replace: push };

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const goTo = push;
export const useRouter = () => router;
export const usePathname = () => useSyncExternalStore(subscribe, () => path, () => path);
