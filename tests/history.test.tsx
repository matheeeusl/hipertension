import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { renderApp } from "./support/renderApp";

const dayInJune = (day: number) => new Date(2026, 5, day, 8).toISOString();
const days = [1, 2, 3, 4, 5, 6];

const readingRows = () => screen.getAllByRole("row").slice(1);

describe.each([
  {
    type: "blood pressure",
    tab: "Monitoring",
    addReadings: (userId: string) =>
      fakeSupabase.addReadings(
        "blood_pressure_readings",
        userId,
        days.map((day) => ({
          systolic_pressure: 110 + day,
          diastolic_pressure: 70,
          recorded_at: dayInJune(day),
        })),
      ),
  },
  {
    type: "weight",
    tab: "Weight",
    addReadings: (userId: string) =>
      fakeSupabase.addReadings(
        "weight_readings",
        userId,
        days.map((day) => ({ weight: 70 + day, recorded_at: dayInJune(day) })),
      ),
  },
  {
    type: "temperature",
    tab: "Temperature",
    addReadings: (userId: string) =>
      fakeSupabase.addReadings(
        "temperature_readings",
        userId,
        days.map((day) => ({ temperature: 36 + day / 10, recorded_at: dayInJune(day) })),
      ),
  },
])("$type history", ({ tab, addReadings }) => {
  it("shows the previous page after deleting the only reading on the last page", async () => {
    addReadings(fakeSupabase.signedIn().id);
    const user = renderApp("/dashboard");
    await user.click(await screen.findByRole("button", { name: tab }));

    await user.click(await screen.findByRole("button", { name: "Next" }));
    const [oldest, ...others] = readingRows();
    expect(oldest).toHaveTextContent("Jun 01, 2026");
    expect(others).toHaveLength(0);

    await user.click(within(oldest).getByRole("button"));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(await screen.findByText("5 readings")).toBeVisible();
    await waitFor(() => expect(readingRows()).toHaveLength(5));
    expect(readingRows()[0]).toHaveTextContent("Jun 06, 2026");
    expect(readingRows()[4]).toHaveTextContent("Jun 02, 2026");
  });
});
