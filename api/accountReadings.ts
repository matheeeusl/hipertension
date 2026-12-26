import { useMemo } from "react";
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { useAuth } from "@/hooks/useAuth";
import type { Reading, ReadingInput } from "@/interfaces/Reading";
import type { MeasurementType } from "@/utils/measurementTypes";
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

/** What is sent for a change to any type. The hook's types say what each type needs. */
type Changes = Partial<ReadingInput<MeasurementType>>;

const failure = (error: { message: string }) => ({
  error: { status: "CUSTOM_ERROR" as const, error: error.message },
});

/** Empty notes are saved as none, which is also how editing clears them. */
const cleanNotes = (notes: string | null | undefined) => (notes?.trim() === "" ? null : notes);

/** The most readings to ask for at once. Supabase gives at most 1000 unless the project says otherwise. */
const PAGE_SIZE = 1000;

/**
 * Loads every reading, newest first. Supabase leaves out what doesn't fit in one
 * answer without saying so, so this compares with the total and asks for the rest.
 */
const loadAll = async (owner: Owner): Promise<{ data: Reading[] } | ReturnType<typeof failure>> => {
  const readings: Reading[] = [];
  let total: number | null = null;
  for (;;) {
    const { data, error, count } = await supabase
      .from(tables[owner.type])
      .select("*", { count: "exact" })
      .eq("user_id", owner.userId)
      .order("recorded_at", { ascending: false })
      // Readings with the same time need a fixed order, or one could fall between two parts.
      .order("id")
      .range(readings.length, readings.length + PAGE_SIZE - 1);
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

    add: builder.mutation<Reading, Owner & { input: Changes }>({
      queryFn: async ({ type, userId, input }) => {
        const { data, error } = await supabase
          .from(tables[type])
          .insert([{
            ...input,
            notes: cleanNotes(input.notes),
            recorded_at: input.recorded_at ?? new Date().toISOString(),
            user_id: userId,
          }])
          .select()
          .single();
        return error ? failure(error) : { data };
      },
      onQueryStarted: ({ type, userId }, { dispatch, queryFulfilled }) =>
        showOnceSaved(dispatch, queryFulfilled, { type, userId }, (readings, added) => [
          added,
          ...without(readings, added.id),
        ]),
      invalidatesTags: reload,
    }),

    edit: builder.mutation<Reading, Owner & { id: string; changes: Changes }>({
      queryFn: async ({ type, userId, id, changes }) => {
        const { data, error } = await supabase
          .from(tables[type])
          .update({ ...changes, notes: cleanNotes(changes.notes) })
          .eq("id", id)
          .eq("user_id", userId)
          .select()
          .single();
        return error ? failure(error) : { data };
      },
      onQueryStarted: ({ type, userId, id }, { dispatch, queryFulfilled }) =>
        showOnceSaved(dispatch, queryFulfilled, { type, userId }, (readings, edited) => [
          edited,
          ...without(readings, id),
        ]),
      invalidatesTags: reload,
    }),

    remove: builder.mutation<null, Owner & { id: string }>({
      queryFn: async ({ type, userId, id }) => {
        const { error } = await supabase
          .from(tables[type])
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        return error ? failure(error) : { data: null };
      },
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
      queryFn: async ({ type, userId, reading }) => {
        const { error } = await supabase.from(tables[type]).insert([{
          id: reading.id,
          systolic_pressure: reading.systolic_pressure,
          diastolic_pressure: reading.diastolic_pressure,
          notes: cleanNotes(reading.notes),
          tags: reading.tags ?? null,
          user_id: userId,
          recorded_at: reading.recorded_at,
        }]);
        if (!error) return { data: "saved" };
        if (error.code !== UNIQUE_VIOLATION) return failure(error);

        // The access rules hide other people's readings, so an id that is taken
        // but can't be seen belongs to another account.
        const { data, error: checkError } = await supabase
          .from(tables[type])
          .select("*")
          .eq("id", reading.id)
          .eq("user_id", userId);
        if (checkError) return failure(checkError);
        return { data: data.length > 0 ? "saved" : "in other account" };
      },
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
      change(readings, saved).sort(
        (a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at),
      ),
    ),
  );
};

const NONE: never[] = [];

/**
 * The signed-in person's readings of one measurement type.
 *
 * `add`, `edit` and `remove` reject when the change isn't known to be saved.
 * Tell the person in their language: the error itself is logged here and isn't
 * meant to be shown.
 */
export const useAccountReadings = <T extends MeasurementType>(type: T) => {
  const { user, status, connectionError, retry: reconnect } = useAuth();
  const userId = user?.id;

  // Not `data`, which keeps the previous person's readings until the next ones load.
  const { currentData, isError, refetch } = accountReadingsApi.useListQuery(
    { type, userId: userId ?? "" },
    { skip: !userId },
  );
  const [addReading, { isLoading: isAdding }] = accountReadingsApi.useAddMutation();
  const [editReading, { isLoading: isEditing }] = accountReadingsApi.useEditMutation();
  const [removeReading] = accountReadingsApi.useRemoveMutation();

  const actions = useMemo(() => {
    const attempt = async (change: (owner: Owner) => Promise<unknown>) => {
      try {
        if (!userId) throw new Error("Not signed in");
        await change({ type, userId });
      } catch (error) {
        console.error(`Could not save a change to ${type} readings:`, error);
        throw error;
      }
    };

    return {
      /** Saves a new reading, taken now unless it has a `recorded_at`. */
      add: (input: ReadingInput<T>) =>
        attempt((owner) => addReading({ ...owner, input }).unwrap()),
      /** Changes only what is given: values, `recorded_at` or `notes` (empty clears them). */
      edit: async (id: string, changes: Partial<ReadingInput<T>>) => {
        // The database reports an error when there is nothing to change.
        if (Object.values(changes).every((value) => value === undefined)) return;
        await attempt((owner) => editReading({ ...owner, id, changes }).unwrap());
      },
      remove: (id: string) => attempt((owner) => removeReading({ ...owner, id }).unwrap()),
    };
  }, [type, userId, addReading, editReading, removeReading]);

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
    ...actions,
    /** An `add` or `edit` made through this call of the hook is under way. */
    isSaving: isAdding || isEditing,
  };
};

export const useSaveExistingReading = () => accountReadingsApi.useSaveExistingMutation()[0];
