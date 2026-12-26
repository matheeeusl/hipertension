import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useAccountReadings } from "@/api/accountReadings";
import Wrapper from "@/components/wrapper/wrapper";
import type { MeasurementType } from "@/utils/measurementTypes";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";

/** Loading many readings, which would be slow and unclear to check on a screen. */

const OLDER = "2026-03-01T08:00:00.000Z";

const types: { type: MeasurementType; table: TableName; values: Record<string, number> }[] = [
  {
    type: "bloodPressure",
    table: "blood_pressure_readings",
    values: { systolic_pressure: 118, diastolic_pressure: 76 },
  },
  { type: "weight", table: "weight_readings", values: { weight: 70.5 } },
  { type: "temperature", table: "temperature_readings", values: { temperature: 37.28 } },
];

describe.each(types)("$type readings", ({ type, table, values }) => {
  let userId: string;

  beforeEach(() => {
    userId = fakeSupabase.signedIn().id;
  });

  const open = async () => {
    const { result } = renderHook(() => useAccountReadings(type), { wrapper: Wrapper });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    return result;
  };

  it("can be loaded again after a failure", async () => {
    fakeSupabase.addReadings(table, userId, [values]);
    fakeSupabase.failNext(table, "select");
    const result = await open();
    expect(result.current).toMatchObject({ failed: true, readings: [] });

    const answer = fakeSupabase.hold(table, "select");
    act(() => result.current.retry());
    await waitFor(() => expect(result.current).toMatchObject({ failed: false, isLoading: true }));

    answer();
    await waitFor(() => expect(result.current.readings).toMatchObject([values]));
    expect(result.current).toMatchObject({ failed: false, isLoading: false });
  });

  it("are all loaded, although the database gives at most 1000 at a time", async () => {
    const start = Date.parse(OLDER);
    // Many share a time, so the order in which pages are cut has to be certain.
    fakeSupabase.addReadings(
      table,
      userId,
      Array.from({ length: 2300 }, (_, index) => ({
        ...values,
        recorded_at: new Date(start + Math.floor(index / 50) * 60_000).toISOString(),
      })),
    );
    const result = await open();

    expect(new Set(result.current.readings.map(({ id }) => id)).size).toBe(2300);
    expect(result.current.readings.at(-1)!.recorded_at).toBe(OLDER);
  });

  it("fail to load as a whole if a part of them can't be loaded", async () => {
    fakeSupabase.addReadings(table, userId, Array.from({ length: 1001 }, () => values));
    fakeSupabase.failNext(table, "select", { after: 1 });
    const result = await open();

    expect(result.current).toMatchObject({ failed: true, readings: [] });
  });
});
