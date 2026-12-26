"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useSaveExistingReading } from "@/api/accountReadings";
import { useAuth } from "@/hooks/useAuth";
import { BloodPressure } from "@/interfaces/BloodPressure";
import type { ReadingInput } from "@/interfaces/Reading";

/**
 * Guest readings, from the first save to the move to an account. They live in
 * this browser tab only. Nothing outside this file knows how they are stored.
 */

const READINGS_KEY = "bp_session_readings";
/** The account that last said "not now", so a page reload doesn't ask it again. */
const DECLINED_KEY = "guest_readings_declined_by";

const NONE: BloodPressure[] = [];
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Nothing is stored when the browser blocks storage. This runs on every page, so it must not throw. */
const read = (key: string) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Throws if the value can't be stored, so that a reading is never said to be saved when it isn't. */
const write = (key: string, value: string | null) => {
  if (value !== null) sessionStorage.setItem(key, value);
  else if (read(key) !== null) sessionStorage.removeItem(key);
  listeners.forEach((listener) => listener());
};

let parsed: { text: string; readings: BloodPressure[] } | undefined;

/** Returns the same list until the stored one changes, as React needs. */
const storedReadings = (): BloodPressure[] => {
  const text = read(READINGS_KEY);
  if (!text) return NONE;
  if (parsed?.text !== text) parsed = { text, readings: JSON.parse(text) };
  return parsed.readings;
};

const storeReadings = (readings: BloodPressure[]) =>
  write(READINGS_KEY, readings.length > 0 ? JSON.stringify(readings) : null);

const removeReading = (id: string) =>
  storeReadings(storedReadings().filter((reading) => reading.id !== id));

/** `crypto.randomUUID` is missing on plain http, such as a phone opening the dev server by IP address. */
const newId = (): string => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
};

const addReading = async (input: ReadingInput<"bloodPressure">) => {
  const now = new Date().toISOString();
  const reading: BloodPressure = {
    ...input,
    id: newId(),
    user_id: "local",
    recorded_at: input.recorded_at ?? now,
    created_at: now,
    updated_at: now,
  };
  storeReadings([reading, ...storedReadings()]);
};

const useStoredReadings = () => useSyncExternalStore(subscribe, storedReadings, () => NONE);

/** The readings in this tab, for the screen where a guest records them. */
export const useGuestReadings = () => ({
  readings: useStoredReadings(),
  addReading,
  deleteReading: removeReading,
});

export interface MoveResult {
  /** Readings now known to be in the account, and gone from the tab. */
  moved: number;
  /** Readings that may not be saved. They stay in the tab, and trying again is safe. */
  failed: number;
  /** Readings an earlier move put in a different account. They stay in the tab. */
  inOtherAccount: number;
}

/**
 * The offer to move this tab's readings to the account that is signed in.
 * `step` is what to show: nothing, the question, or a reminder after declining.
 * Moving starts only with `move`, always to the account named by `email`.
 */
export const useGuestReadingsMove = () => {
  const { user, status } = useAuth();
  const readings = useStoredReadings();
  const declinedBy = useSyncExternalStore(
    subscribe,
    () => read(DECLINED_KEY),
    () => null,
  );
  const saveReading = useSaveExistingReading();
  const [attempt, setAttempt] = useState<{ userId: string; result?: MoveResult }>();

  // Each sign-in asks again, so signing out forgets the answer.
  const signedOut = status === "signedOut";
  useEffect(() => {
    if (!signedOut) return;
    write(DECLINED_KEY, null);
    setAttempt(undefined);
  }, [signedOut]);

  // An attempt for one account says nothing about the next one.
  const current = user && attempt?.userId === user.id ? attempt : undefined;
  const isMoving = current !== undefined && current.result === undefined;

  const move = async (): Promise<MoveResult | undefined> => {
    if (!user || isMoving) return undefined;
    const userId = user.id;
    setAttempt({ userId });

    const outcomes = await Promise.all(
      storedReadings().map(async (reading) => {
        const { data: outcome = "failed" } = await saveReading({ type: "bloodPressure", userId, reading });
        if (outcome === "saved") removeReading(reading.id);
        return outcome;
      }),
    );
    const count = (wanted: string) => outcomes.filter((outcome) => outcome === wanted).length;
    const result: MoveResult = {
      moved: count("saved"),
      failed: count("failed"),
      inOtherAccount: count("in other account"),
    };
    // Unless another account started its own move meanwhile.
    setAttempt((latest) => (latest?.userId === userId ? { userId, result } : latest));
    return result;
  };

  const decline = () => {
    if (!user || isMoving) return;
    write(DECLINED_KEY, user.id);
    setAttempt(undefined);
  };

  const step: "none" | "ask" | "remind" =
    !user || (readings.length === 0 && !isMoving)
      ? "none"
      : declinedBy === user.id
        ? "remind"
        : "ask";

  return {
    step,
    count: readings.length,
    email: user?.email ?? "",
    isMoving,
    /** How the last attempt ended, while some readings are still in the tab. */
    result: current?.result,
    move,
    decline,
    askAgain: () => write(DECLINED_KEY, null),
  };
};
