import { useMemo } from "react";
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { useAuth } from "@/hooks/useAuth";
import type { Reading, ReadingChanges, ReadingDestination } from "@/interfaces/Reading";
import type { MeasurementType } from "@/utils/measurementTypes";
import { cleanNotes, newestFirst } from "@/utils/readingChanges";
import supabase from "@/utils/supabaseClientBrowser";

/**
 * Account readings: loading, adding, editing and deleting readings of any
 * measurement type. Nothing outside this file reads or writes their tables.
 */

const tables: Record<MeasurementType, string> = {
  bloodPressure: "blood_pressure_readings",
  weight: "weight_readings",
  temperature: "temperature_readings",
};

/** Postgres error code for an id that is already taken. */
const UNIQUE_VIOLATION = "23505";

/** Whose readings, and of which type. It is the cache key, so accounts never mix. */
interface Owner {
  type: MeasurementType;
  userId: string;
}

const failure = (error: { message: string }) => ({
  error: { status: "CUSTOM_ERROR" as const, error: error.message },
});

/** How long to wait for an answer to a change, in milliseconds. */
const CHANGE_LIMIT = 15_000;

/**
 * Stops waiting for a change that gets no answer, and calls off what wasn't sent
 * yet. It may have been saved all the same, so every change here is safe to repeat.
 * The limit includes renewing the sign-in, which can take as long as a bad connection lasts.
 */
const withinLimit = async <Result>(change: (signal: AbortSignal) => Promise<Result>) => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const noAnswer = new Promise<ReturnType<typeof failure>>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(failure({ message: "No answer in time" }));
    }, CHANGE_LIMIT);
  });
  try {
    return await Promise.race([change(controller.signal), noAnswer]);
  } finally {
    clearTimeout(timer);
  }
};

/** The most readings to ask for at once. Supabase gives at most 1000 unless the project says otherwise. */
const PAGE_SIZE = 1000;

/**
 * Loads every reading, newest first. Supabase leaves out what doesn't fit in one
 * answer without saying so, so this compares with the total and asks for the rest.
 *
 * Each request carries the owner's own token. By itself the client would ask as
 * nobody, or as the next person, if the session ended meanwhile. The access rules
 * answer that with an empty list, which must never pass for the owner's.
 */
const loadAll = async (owner: Owner): Promise<{ data: Reading[] } | ReturnType<typeof failure>> => {
  const readings: Reading[] = [];
  let total: number | null = null;
  for (;;) {
    const { data: auth, error: authError } = await supabase.auth.getSession();
    if (authError) return failure(authError);
    if (auth.session?.user.id !== owner.userId) return failure({ message: "Not signed in any more" });

    const { data, error, count } = await supabase
      .from(tables[owner.type])
      .select("*", { count: "exact" })
      .eq("user_id", owner.userId)
      .order("recorded_at", { ascending: false })
      // Readings with the same time need a fixed order, or one could fall between two parts.
      .order("id")
      .range(readings.length, readings.length + PAGE_SIZE - 1)
      .setHeader("Authorization", `Bearer ${auth.session.access_token}`);
    if (error) return failure(error);
    // A reading added or deleted meanwhile, on another device, moves the others. Start again.
    if (total !== null && count !== total) return loadAll(owner);

    total = count;
    readings.push(...data);
    if (data.length === 0 || readings.length >= (total ?? 0)) return { data: readings };
  }
};

const without = (readings: Reading[], id: string) =>
  readings.filter((reading) => reading.id !== id);

/**
 * A change shows as soon as it is saved (`showOnceSaved`). The list is then also
 * loaded again, even after an error, because the change may have been saved anyway.
 */
const reload = (_result: unknown, _error: unknown, { type }: Pick<Owner, "type">) => [type];

export const accountReadingsApi = createApi({
  reducerPath: "accountReadings",
  baseQuery: fakeBaseQuery(),
  tagTypes: ["bloodPressure", "weight", "temperature"],
  endpoints: (builder) => ({
    list: builder.query<Reading[], Owner>({
      queryFn: loadAll,
      providesTags: (_result, _error, { type }) => [type],
    }),

    /**
     * Saves a new reading under an id made by the app. An id that is taken means
     * that an earlier attempt was saved although its answer got lost, so then this
     * changes that reading to what was entered last.
     */
    add: builder.mutation<Reading, Owner & { id: string; input: ReadingChanges }>({
      queryFn: ({ type, userId, id, input }) =>
        withinLimit(async (signal) => {
          const values = {
            ...cleanNotes(input),
            recorded_at: input.recorded_at ?? new Date().toISOString(),
          };
          const { data, error } = await supabase
            .from(tables[type])
            .insert([{ ...values, id, user_id: userId }])
            .select()
            .abortSignal(signal)
            .single();
          if (!error) return { data };
          if (error.code !== UNIQUE_VIOLATION) return failure(error);

          const { data: replaced, error: replaceError } = await supabase
            .from(tables[type])
            .update(values)
            .eq("id", id)
            .eq("user_id", userId)
            .select()
            .abortSignal(signal)
            .single();
          return replaceError ? failure(replaceError) : { data: replaced };
        }),
      onQueryStarted: ({ type, userId }, { dispatch, queryFulfilled }) =>
        showOnceSaved(dispatch, queryFulfilled, { type, userId }, (readings, added) => [
          added,
          ...without(readings, added.id),
        ]),
      invalidatesTags: reload,
    }),

    edit: builder.mutation<Reading, Owner & { id: string; changes: ReadingChanges }>({
      queryFn: ({ type, userId, id, changes }) =>
        withinLimit(async (signal) => {
          const { data, error } = await supabase
            .from(tables[type])
            .update(cleanNotes(changes))
            .eq("id", id)
            .eq("user_id", userId)
            .select()
            .abortSignal(signal)
            .single();
          return error ? failure(error) : { data };
        }),
      onQueryStarted: ({ type, userId, id }, { dispatch, queryFulfilled }) =>
        showOnceSaved(dispatch, queryFulfilled, { type, userId }, (readings, edited) => [
          edited,
          ...without(readings, id),
        ]),
      invalidatesTags: reload,
    }),

    remove: builder.mutation<null, Owner & { id: string }>({
      queryFn: ({ type, userId, id }) =>
        withinLimit(async (signal) => {
          const { error } = await supabase
            .from(tables[type])
            .delete()
            .eq("id", id)
            .eq("user_id", userId)
            .abortSignal(signal);
          return error ? failure(error) : { data: null };
        }),
      onQueryStarted: ({ type, userId, id }, { dispatch, queryFulfilled }) =>
        showOnceSaved(dispatch, queryFulfilled, { type, userId }, (readings) =>
          without(readings, id),
        ),
      invalidatesTags: reload,
    }),

    /**
     * Saves a reading that already has an id and a time, such as a guest reading.
     * Safe to repeat: an id that is already in the account counts as saved, and
     * that reading is left as it is, since the person may have edited it.
     */
    saveExisting: builder.mutation<
      "saved" | "in other account",
      { type: "bloodPressure"; userId: string; reading: Reading<"bloodPressure"> }
    >({
      queryFn: ({ type, userId, reading }) =>
        withinLimit(async (signal) => {
          const { error } = await supabase
            .from(tables[type])
            .insert([{
              id: reading.id,
              systolic_pressure: reading.systolic_pressure,
              diastolic_pressure: reading.diastolic_pressure,
              notes: cleanNotes(reading).notes,
              tags: reading.tags ?? null,
              user_id: userId,
              recorded_at: reading.recorded_at,
            }])
            .abortSignal(signal);
          if (!error) return { data: "saved" };
          if (error.code !== UNIQUE_VIOLATION) return failure(error);

          // The access rules hide other people's readings, so an id that is taken
          // but can't be seen belongs to another account.
          const { data, error: checkError } = await supabase
            .from(tables[type])
            .select("*")
            .eq("id", reading.id)
            .eq("user_id", userId)
            .abortSignal(signal);
          if (checkError) return failure(checkError);
          return { data: data.length > 0 ? "saved" : "in other account" };
        }),
      invalidatesTags: reload,
    }),
  }),
});

/** Applies a saved change to the loaded list, if there is one. */
const showOnceSaved = async <Saved>(
  dispatch: ThunkDispatch<any, any, UnknownAction>, // eslint-disable-line @typescript-eslint/no-explicit-any
  saving: PromiseLike<{ data: Saved }>,
  owner: Owner,
  change: (readings: Reading[], saved: Saved) => Reading[],
): Promise<void> => {
  let saved: Saved;
  try {
    saved = (await saving).data;
  } catch {
    return; // Whoever asked for the change is told.
  }
  dispatch(
    accountReadingsApi.util.updateQueryData("list", owner, (readings) =>
      newestFirst(change(readings, saved)),
    ),
  );
};

const NONE: never[] = [];

/** The signed-in person's readings of one measurement type. */
export const useAccountReadings = <T extends MeasurementType>(type: T) => {
  const { user, status, connectionError, retry: reconnect } = useAuth();
  const userId = user?.id;

  // Not `data`, which keeps the previous person's readings until the next ones load.
  const { currentData, isError, refetch } = accountReadingsApi.useListQuery(
    { type, userId: userId ?? "" },
    { skip: !userId },
  );

  // Readings that did load stay on screen even if loading them again fails.
  const hasNothing = currentData === undefined && status !== "signedOut";
  // Without a connection to renew the sign-in, requests wait instead of failing.
  const failed = hasNothing && (isError || connectionError);

  return {
    /** Newest first. Empty while loading and after a failure. */
    readings: (currentData ?? NONE) as Reading<T>[],
    /** Nothing to show yet, which includes waiting to know who is signed in. */
    isLoading: hasNothing && !failed,
    /** The readings couldn't be loaded. `retry` tries again. */
    failed,
    retry: () => {
      if (connectionError) reconnect();
      if (userId && isError) refetch();
    },
  };
};

const ALL_TYPES: readonly MeasurementType[] = ["bloodPressure", "weight", "temperature"];

/**
 * Changes to the signed-in person's readings. Tell the person about a rejection in
 * their language: the error itself is logged here and isn't meant to be shown.
 */
export const useAccountDestination = (): ReadingDestination => {
  const userId = useAuth().user?.id;
  const [addReading] = accountReadingsApi.useAddMutation();
  const [editReading] = accountReadingsApi.useEditMutation();
  const [removeReading] = accountReadingsApi.useRemoveMutation();

  return useMemo(() => {
    const attempt = async (type: MeasurementType, change: (owner: Owner) => Promise<unknown>) => {
      try {
        if (!userId) throw new Error("Not signed in");
        await change({ type, userId });
      } catch (error) {
        console.error(`Could not save a change to ${type} readings:`, error);
        throw error;
      }
    };

    return {
      place: "account",
      types: ALL_TYPES,
      add: (type, id, input) =>
        attempt(type, (owner) => addReading({ ...owner, id, input }).unwrap()),
      edit: async (type, id, changes) => {
        // The database reports an error when there is nothing to change.
        if (Object.values(changes).every((value) => value === undefined)) return;
        await attempt(type, (owner) => editReading({ ...owner, id, changes }).unwrap());
      },
      remove: (type, id) => attempt(type, (owner) => removeReading({ ...owner, id }).unwrap()),
    };
  }, [userId, addReading, editReading, removeReading]);
};

export const useSaveExistingReading = () => accountReadingsApi.useSaveExistingMutation()[0];
