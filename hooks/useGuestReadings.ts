"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useSaveExistingReading } from "@/api/accountReadings";
import { useAuth } from "@/hooks/useAuth";
import { BloodPressure } from "@/interfaces/BloodPressure";
import type { ReadingChanges, ReadingDestination } from "@/interfaces/Reading";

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

/** Newest first, whatever order they were recorded in. */
const inOrder = (readings: BloodPressure[]) =>
  readings.sort((a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at));

const cleanNotes = ({ notes, ...rest }: ReadingChanges): ReadingChanges =>
  notes === undefined ? rest : { ...rest, notes: notes?.trim() ? notes : null };

/** The way for a guest to record and change readings: in this tab, blood pressure only. */
export const guestDestination: ReadingDestination = {
  place: "tab",
  types: ["bloodPressure"],
  add: async (_type, id, input) => {
    const now = new Date().toISOString();
    const reading = {
      recorded_at: now,
      ...cleanNotes(input),
      id,
      user_id: "local",
      created_at: now,
      updated_at: now,
    } as BloodPressure;
    storeReadings(inOrder([reading, ...storedReadings().filter((other) => other.id !== id)]));
  },
  edit: async (_type, id, changes) =>
    storeReadings(
      inOrder(
        storedReadings().map((reading) =>
          reading.id === id
            ? { ...reading, ...cleanNotes(changes), updated_at: new Date().toISOString() }
            : reading,
        ),
      ),
    ),
  remove: async (_type, id) => removeReading(id),
};

const useStoredReadings = () => useSyncExternalStore(subscribe, storedReadings, () => NONE);

/** The readings in this tab, for the screen where a guest records them. */
export const useGuestReadings = () => ({
  readings: useStoredReadings(),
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
