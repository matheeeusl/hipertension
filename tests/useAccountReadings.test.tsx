import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAccountReadings } from "@/api/accountReadings";
import Wrapper from "@/components/wrapper/wrapper";
import type { MeasurementType } from "@/utils/measurementTypes";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";

/** What the account readings module offers that no screen uses yet. Move these to the screens that do. */

const OLDER = "2026-03-01T08:00:00.000Z";
const NEWER = "2026-03-02T08:00:00.000Z";
const NEWEST = "2026-03-03T08:00:00.000Z";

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
  const times = (readings: { recorded_at: string }[]) => readings.map((r) => r.recorded_at);

  it("are saved with a chosen time and listed newest first", async () => {
    fakeSupabase.addReadings(table, userId, [{ ...values, recorded_at: NEWER }]);
    const result = await open();

    await act(() => result.current.add({ ...values, recorded_at: OLDER } as never));

    expect(times(result.current.readings)).toEqual([NEWER, OLDER]);
    expect(times(fakeSupabase.readings(table))).toEqual([NEWER, OLDER]);
  });

  it("can be moved to another time without changing anything else", async () => {
    fakeSupabase.addReadings(table, userId, [
      { ...values, recorded_at: OLDER, notes: "at rest" },
      { ...values, recorded_at: NEWER },
    ]);
    const result = await open();
    const { id } = result.current.readings[1];

    await act(() => result.current.edit(id, { recorded_at: NEWEST }));

    expect(times(result.current.readings)).toEqual([NEWEST, NEWER]);
    expect(fakeSupabase.readings(table)).toMatchObject([
      { ...values, id, recorded_at: NEWEST, notes: "at rest" },
      { ...values, recorded_at: NEWER },
    ]);
  });

  it("accept an edit that changes nothing", async () => {
    fakeSupabase.addReadings(table, userId, [values]);
    const result = await open();
    // The real database answers an empty change with an error.
    fakeSupabase.fail(table, "update");

    await expect(result.current.edit(result.current.readings[0].id, {})).resolves.toBeUndefined();
  });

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

  it("reject a change that isn't saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeSupabase.fail(table, "insert");
    const result = await open();

    await act(() => expect(result.current.add(values as never)).rejects.toBeDefined());
    expect(result.current.isSaving).toBe(false);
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
