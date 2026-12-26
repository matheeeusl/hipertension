import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { BloodPressure, BloodPressureInput } from "@/interfaces/BloodPressure";
import supabase from "@/utils/supabaseClientBrowser";

/** Postgres error code for an id that is already taken. */
const UNIQUE_VIOLATION = "23505";

export const bloodPressureApi = createApi({
  reducerPath: "bloodPressureApi",
  baseQuery: fakeBaseQuery(),
  tagTypes: ["BloodPressure"],
  endpoints: (builder) => ({
    getBloodPressureReadings: builder.query<BloodPressure[], string>({
      queryFn: async (userId) => {
        const { data, error } = await supabase
          .from("blood_pressure_readings")
          .select("*")
          .eq("user_id", userId)
          .order("recorded_at", { ascending: false });
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } };
        return { data: data ?? [] };
      },
      providesTags: ["BloodPressure"],
    }),
    addBloodPressureReading: builder.mutation<
      BloodPressure,
      { reading: BloodPressureInput; userId: string }
    >({
      queryFn: async ({ reading, userId }) => {
        const { data, error } = await supabase
          .from("blood_pressure_readings")
          .insert([{
            systolic_pressure: reading.systolic_pressure,
            diastolic_pressure: reading.diastolic_pressure,
            notes: reading.notes ?? null,
            tags: reading.tags ?? null,
            user_id: userId,
            recorded_at: new Date().toISOString(),
          }])
          .select()
          .single();
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } };
        return { data };
      },
      invalidatesTags: ["BloodPressure"],
    }),
    /**
     * Saves a reading that already has an id and a time, such as a guest reading.
     * Safe to repeat: an id that is already in the account counts as saved, and
     * that reading is left as it is, since the person may have edited it.
     */
    saveExistingReading: builder.mutation<
      "saved" | "in other account",
      { reading: BloodPressure; userId: string }
    >({
      queryFn: async ({ reading, userId }) => {
        const table = "blood_pressure_readings";
        const { error } = await supabase.from(table).insert([{
          id: reading.id,
          systolic_pressure: reading.systolic_pressure,
          diastolic_pressure: reading.diastolic_pressure,
          notes: reading.notes ?? null,
          tags: reading.tags ?? null,
          user_id: userId,
          recorded_at: reading.recorded_at,
        }]);
        if (!error) return { data: "saved" };
        if (error.code !== UNIQUE_VIOLATION) {
          return { error: { status: "CUSTOM_ERROR", error: error.message } };
        }

        // The access rules hide other people's readings, so an id that is taken
        // but can't be seen belongs to another account.
        const { data, error: checkError } = await supabase
          .from(table)
          .select("*")
          .eq("id", reading.id)
          .eq("user_id", userId);
        if (checkError) return { error: { status: "CUSTOM_ERROR", error: checkError.message } };
        return { data: data.length > 0 ? "saved" : "in other account" };
      },
      // Also after an error, because the reading may have been saved anyway.
      invalidatesTags: ["BloodPressure"],
    }),
    updateBloodPressureReading: builder.mutation<
      BloodPressure,
      { id: string; reading: Partial<BloodPressureInput>; userId: string }
    >({
      queryFn: async ({ id, reading, userId }) => {
        const { data, error } = await supabase
          .from("blood_pressure_readings")
          .update(reading)
          .eq("id", id)
          .eq("user_id", userId)
          .select()
          .single();
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } };
        return { data };
      },
      invalidatesTags: ["BloodPressure"],
    }),
    deleteBloodPressureReading: builder.mutation<void, { id: string; userId: string }>({
      queryFn: async ({ id, userId }) => {
        const { error } = await supabase
          .from("blood_pressure_readings")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } };
        return { data: undefined };
      },
      invalidatesTags: ["BloodPressure"],
    }),
  }),
});

export const {
  useGetBloodPressureReadingsQuery,
  useAddBloodPressureReadingMutation,
  useSaveExistingReadingMutation,
  useUpdateBloodPressureReadingMutation,
  useDeleteBloodPressureReadingMutation,
} = bloodPressureApi;
