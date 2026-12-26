import { useSyncExternalStore } from "react";

const startOfToday = () => new Date().setHours(0, 0, 0, 0);

/** Looks every minute, and at once when the page is seen again, because timers stop while a phone sleeps. */
const subscribe = (check: () => void) => {
  const timer = setInterval(check, 60_000);
  document.addEventListener("visibilitychange", check);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
};

/** When today started. A page that stays open past midnight is drawn again with the new day. */
export const useToday = (): number =>
  useSyncExternalStore(subscribe, startOfToday, startOfToday);
