import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading, history } from "./support/history";
import { renderApp } from "./support/renderApp";

/** Friday 20 March 2026, 14:00. */
const NOW = new Date(2026, 2, 20, 14);

let userId: string;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  userId = fakeSupabase.signedIn().id;
});

afterEach(() => {
  vi.useRealTimers();
});

const daysAgo = (days: number, hour = 8, minute = 0) =>
  new Date(2026, 2, 20 - days, hour, minute).toISOString();

const pressures = (readings: [systolic: number, diastolic: number, at: string][]) =>
  fakeSupabase.addReadings(
    "blood_pressure_readings",
    userId,
    readings.map(([systolic_pressure, diastolic_pressure, recorded_at]) => ({
      systolic_pressure,
      diastolic_pressure,
      recorded_at,
    })),
  );

const chart = (name: string | RegExp = /, /) => screen.findByRole<HTMLInputElement>("slider", { name });

/** What a screen reader says for the reading the chart is at. */
const said = async () => (await chart()).getAttribute("aria-valuetext");

/** jsdom doesn't move a range input with the arrow keys, as every browser does. */
const press = (slider: HTMLInputElement, key: "ArrowLeft" | "ArrowRight") => {
  const value = Number(slider.value) + (key === "ArrowLeft" ? -1 : 1);
  const kept = Math.min(Number(slider.max), Math.max(Number(slider.min), value));
  if (kept !== Number(slider.value)) fireEvent.change(slider, { target: { value: kept } });
};

describe("moving through the chart with the keyboard", () => {
  it("shows the date and exact values of each reading, from the latest", async () => {
    pressures([
      [118, 76, daysAgo(2, 7, 30)],
      [131, 79, daysAgo(3, 21, 5)],
    ]);
    const user = renderApp("/pressure");
    const slider = await chart("Blood pressure, Last 30 days");
    expect(history().queryByText("18 March, 07:30")).not.toBeInTheDocument();

    screen.getByRole("radio", { name: "30 days" }).focus();
    await user.tab();
    expect(slider).toHaveFocus();
    expect(await said()).toBe("18 March, 07:30: 118/76 mmHg");
    expect(history().getByText("18 March, 07:30")).toBeVisible();

    press(slider, "ArrowLeft");
    expect(await said()).toBe("17 March, 21:05: 131/79 mmHg");
    expect(history().getByText("17 March, 21:05")).toBeVisible();
    expect(history().queryByText("18 March, 07:30")).not.toBeInTheDocument();

    press(slider, "ArrowLeft");
    expect(await said()).toBe("17 March, 21:05: 131/79 mmHg");

    await user.tab();
    expect(history().queryByText("17 March, 21:05")).not.toBeInTheDocument();
  });
});

describe("pointing at the chart", () => {
  /** jsdom has no layout: everything is 600 wide and starts at 0. */
  const WIDTH = 600;

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, WIDTH, 220),
    );
  });

  const surface = async () => (await chart()).parentElement!;

  it("shows the reading closest in time, however few there are in between", async () => {
    pressures([
      [118, 76, daysAgo(0)],
      [120, 77, daysAgo(27)],
      [122, 78, daysAgo(29)],
    ]);
    const user = renderApp("/pressure");
    const target = await surface();
    const pointTo = (share: number) =>
      user.pointer({ target, coords: { clientX: WIDTH * share, clientY: 100 } });

    await pointTo(0.02);
    expect(history().getByText("19 February, 08:00")).toBeVisible();
    // In the middle by count, but at the start by date.
    await pointTo(0.3);
    expect(history().getByText("21 February, 08:00")).toBeVisible();
    await pointTo(0.7);
    expect(history().getByText("20 March, 08:00")).toBeVisible();

    await user.pointer({ target: document.body });
    expect(history().queryByText("20 March, 08:00")).not.toBeInTheDocument();
  });

  it("tells readings minutes apart from each other by how high they are", async () => {
    pressures([
      [160, 100, daysAgo(10, 8, 1)],
      [110, 70, daysAgo(10, 8, 0)],
    ]);
    const user = renderApp("/pressure");
    const target = await surface();
    const pointTo = (clientY: number) =>
      user.pointer({ target, coords: { clientX: WIDTH * 0.65, clientY } });

    await pointTo(30);
    expect(history().getByText("10 March, 08:01")).toBeVisible();
    await pointTo(190);
    expect(history().getByText("10 March, 08:00")).toBeVisible();
  });

  it("keeps the values of a touch on screen until the next touch elsewhere", async () => {
    pressures([[118, 76, daysAgo(0)]]);
    const user = renderApp("/pressure");
    const target = await surface();

    await user.pointer({ keys: "[TouchA]", target, coords: { clientX: 500, clientY: 100 } });
    expect(history().getByText("20 March, 08:00")).toBeVisible();

    await user.pointer({ keys: "[TouchA]", target: screen.getByRole("heading", { level: 1 }) });
    expect(history().queryByText("20 March, 08:00")).not.toBeInTheDocument();
  });

  it("shows both of two readings with the same time", async () => {
    pressures([
      [118, 76, daysAgo(1)],
      [131, 79, daysAgo(1)],
    ]);
    const user = renderApp("/pressure");
    await user.pointer({ target: await surface(), coords: { clientX: 500, clientY: 100 } });

    const values = history().getByText("19 March, 08:00").parentElement!;
    expect(values).toHaveTextContent("118/76 mmHg");
    expect(values).toHaveTextContent("131/79 mmHg");
  });
});

it("says both of two readings with the same time, at one step", async () => {
  pressures([
    [118, 76, daysAgo(1)],
    [131, 79, daysAgo(1)],
    [110, 70, daysAgo(2)],
  ]);
  renderApp("/pressure");
  const slider = await chart();
  expect(await said()).toMatch(/^19 March, 08:00: (118\/76 mmHg, 131\/79|131\/79 mmHg, 118\/76) mmHg$/);
  press(slider, "ArrowLeft");
  expect(await said()).toBe("18 March, 08:00: 110/70 mmHg");
});

it("follows the period of the page", async () => {
  pressures([
    [118, 76, daysAgo(0)],
    [119, 77, daysAgo(20)],
    [120, 78, new Date(2024, 11, 24, 8).toISOString()],
  ]);
  const user = renderApp("/pressure");
  const first = async (name: string) => {
    const slider = await chart(name);
    fireEvent.change(slider, { target: { value: slider.min } });
    return said();
  };

  expect(await first("Blood pressure, Last 30 days")).toBe("28 February, 08:00: 119/77 mmHg");
  await user.click(screen.getByRole("radio", { name: "7 days" }));
  expect(await said()).toBe("20 March, 08:00: 118/76 mmHg");
  expect((await chart("Blood pressure, Last 7 days")).max).toBe("0");
  await user.click(screen.getByRole("radio", { name: "All" }));
  expect(await first("Blood pressure, All data")).toBe("24 December 2024, 08:00: 120/78 mmHg");

  await user.click(screen.getByRole("radio", { name: "7 days" }));
  expect(await said()).toBe("20 March, 08:00: 118/76 mmHg");
});

it("has no chart for a period without readings", async () => {
  pressures([[118, 76, daysAgo(40)]]);
  renderApp("/pressure");
  expect(await screen.findByText("No readings in the last 30 days")).toBeVisible();
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
});

it("names the two lines of blood pressure", async () => {
  pressures([[118, 76, daysAgo(0)]]);
  renderApp("/pressure");
  await chart();
  const names = history().getAllByRole("listitem").map((item) => item.textContent);
  expect(names).toEqual(expect.arrayContaining(["Systolic", "Diastolic"]));
});

it("uses the chosen unit and language", async () => {
  localStorage.setItem("locale", "pt-BR");
  localStorage.setItem("temperatureUnit", "F");
  fakeSupabase.addReadings("temperature_readings", userId, [
    { temperature: 37, recorded_at: daysAgo(0) },
    { temperature: 38, recorded_at: daysAgo(9) },
  ]);
  renderApp("/temperature");
  await chart("Temperatura, Últimos 30 dias");
  expect(await said()).toBe("20 de março, 08:00: 98.6 °F");
  expect(screen.getByText("As linhas pontilhadas passam por dias sem medições.")).toBeVisible();
});

const note = "Dotted lines cross days without readings.";

describe.each([
  ["/pressure", "blood_pressure_readings", { systolic_pressure: 118, diastolic_pressure: 76 }, 2],
  ["/weight", "weight_readings", { weight: 70.5 }, 7],
  ["/temperature", "temperature_readings", { temperature: 36.6 }, 7],
] as const)("the note about dotted lines on %s", (path, table, values, gap) => {
  it.each([
    [`appears after ${gap} whole days without a reading`, gap, true],
    [`doesn't appear after ${gap - 1}`, gap - 1, false],
  ])("%s", async (_name, missed, appears) => {
    fakeSupabase.addReadings(table, userId, [
      { ...values, recorded_at: daysAgo(3, 0, 5) },
      { ...values, recorded_at: daysAgo(3 + missed + 1, 23, 50) },
    ]);
    renderApp(path);
    await chart();
    expect(screen.queryAllByText(note)).toHaveLength(appears ? 1 : 0);
  });

  it("doesn't appear for a single reading, however old", async () => {
    fakeSupabase.addReadings(table, userId, [{ ...values, recorded_at: daysAgo(20) }]);
    renderApp(path);
    await chart();
    await findReading(/^08:00/);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });
});
