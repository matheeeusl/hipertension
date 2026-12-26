import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";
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
  vi.unstubAllEnvs();
});

/** A time by the calendar, so that it stays right when the clocks change. */
const daysAgo = (days: number, hour = 8, minute = 0) => {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days,
    hour,
    minute,
  ).toISOString();
};

type Values = Record<string, unknown>;

const types = [
  {
    type: "blood pressure",
    table: "blood_pressure_readings",
    path: "/pressure",
    values: { systolic_pressure: 118, diastolic_pressure: 76 },
    shown: "118/76 mmHg",
    empty: "No blood pressure readings yet",
    gap: 2,
  },
  {
    type: "weight",
    table: "weight_readings",
    path: "/weight",
    values: { weight: 70.5 },
    shown: "70.50 kg",
    empty: "No weight readings yet",
    gap: 7,
  },
  {
    type: "temperature",
    table: "temperature_readings",
    path: "/temperature",
    values: { temperature: 36.6 },
    shown: "36.6 °C",
    empty: "No temperature readings yet",
    gap: 7,
  },
] as const satisfies { table: TableName; [key: string]: unknown }[];

const weights = (readings: Values[]) => fakeSupabase.addReadings("weight_readings", userId, readings);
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

const latest = async (name = "Latest reading") =>
  (await screen.findByRole("region", { name })).textContent!.replace(/\s+/g, " ");

/** Without the title of the chart. */
const dayHeadings = (region?: string) =>
  history(region)
    .queryAllByRole("heading", { level: 3 })
    .filter((heading) => !heading.textContent!.startsWith("Monitor"));

/** What the list says from top to bottom: days, readings and gaps. */
const lines = () => {
  const list = history();
  return [
    ...dayHeadings(),
    ...list.queryAllByRole("button", { name: /^\d\d:\d\d/ }),
    ...list.queryAllByText(/^No readings for/),
  ]
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map((line) => line.textContent!.replace(/\s+/g, " ").trim());
};

const choosePeriod = (user: ReturnType<typeof renderApp>, name: string) =>
  user.click(screen.getByRole("radio", { name }));

describe("the latest reading", () => {
  it("shows blood pressure with its unit, category, time, age and place on both scales", async () => {
    pressures([
      [125, 85, daysAgo(3, 7, 30)],
      [110, 70, daysAgo(4)],
    ]);
    renderApp("/pressure");

    const text = await latest();
    expect(text).toContain("3 days ago, 07:30");
    expect(text).toContain("125/85 mmHg");
    expect(text).toContain("Stage 1");
    // Each value separately: 125 is Elevated by itself.
    expect(text).toContain("Systolic Stage 1 starts at 130");
    expect(text).toContain("Diastolic Stage 2 starts at 90");
  });

  it("shows temperature in the chosen unit, on a scale in that unit", async () => {
    localStorage.setItem("temperatureUnit", "F");
    fakeSupabase.addReadings("temperature_readings", userId, [
      { temperature: 37.5, recorded_at: daysAgo(0, 9, 5) },
    ]);
    renderApp("/temperature");

    const text = await latest();
    expect(text).toContain("Today, 09:05");
    expect(text).toContain("99.5 °F");
    expect(text).toContain("Low-grade Fever");
    expect(text).toContain("Temperature Fever starts at 100.5");
    expect(screen.queryByText(/°C/)).not.toBeInTheDocument();
  });

  it("shows weight without a category or scale", async () => {
    weights([{ weight: 70.5, recorded_at: daysAgo(1, 6, 45) }]);
    renderApp("/weight");

    const text = await latest();
    expect(text).toContain("Yesterday, 06:45");
    expect(text).toContain("70.50 kg");
    expect(text).not.toContain("starts at");
  });

  it("says when the highest category was reached", async () => {
    pressures([[190, 125, daysAgo(0)]]);
    renderApp("/pressure");
    expect(await latest()).toContain("Crisis starts at 181");
  });

  // At 14:00 on the 20th.
  it.each([
    ["en", new Date(2026, 2, 20, 0, 0), "Today"],
    ["en", new Date(2026, 2, 19, 23, 59), "Yesterday"],
    ["en", new Date(2026, 2, 18, 23, 59), "2 days ago"],
    ["en", new Date(2026, 2, 14, 0, 0), "6 days ago"],
    ["en", new Date(2026, 2, 13, 23, 0), "13 March"],
    ["en", new Date(2025, 11, 24, 8, 0), "24 December 2025"],
    ["pt-BR", new Date(2026, 2, 20, 0, 0), "Hoje"],
    ["pt-BR", new Date(2026, 2, 19, 23, 59), "Ontem"],
    ["pt-BR", new Date(2026, 2, 17, 23, 59), "Há 3 dias"],
    ["pt-BR", new Date(2026, 2, 13, 23, 0), "13 de março"],
    ["pt-BR", new Date(2025, 11, 24, 8, 0), "24 de dezembro de 2025"],
  ])("gives its age by the calendar (%s, %s)", async (locale, at, age) => {
    localStorage.setItem("locale", locale);
    weights([{ weight: 70, recorded_at: at.toISOString() }]);
    renderApp("/weight");

    const time = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
    expect(await latest(locale === "en" ? undefined : "Última medição")).toContain(`${age}, ${time}`);
  });

  it("gets a day older when the page stays open past midnight", async () => {
    vi.setSystemTime(new Date(2026, 2, 20, 23, 59));
    weights([{ weight: 70, recorded_at: daysAgo(0, 22) }]);
    renderApp("/weight");
    expect(await latest()).toContain("Today, 22:00");

    vi.setSystemTime(new Date(2026, 2, 21, 0, 1));
    // As when the phone is picked up the next morning.
    act(() => void document.dispatchEvent(new Event("visibilitychange")));

    expect(await latest()).toContain("Yesterday, 22:00");
    expect(lines()[0]).toBe("Yesterday");
  });
});

describe("the comparison with the 30-day average", () => {
  it("uses systolic, and leaves the latest reading out of the average", async () => {
    // The average of the others is 120. With the latest it would be 123.
    pressures([
      [129, 99, daysAgo(0)],
      [122, 60, daysAgo(1)],
      [118, 60, daysAgo(29)],
    ]);
    renderApp("/pressure");
    expect(await latest()).toContain("9 mmHg above your 30-day average (systolic)");
  });

  it("covers the 30 days before the latest reading, however old that is", async () => {
    weights([
      { weight: 70, recorded_at: daysAgo(100) },
      { weight: 72.25, recorded_at: daysAgo(130) },
      { weight: 90, recorded_at: daysAgo(131) },
    ]);
    renderApp("/weight");
    expect(await latest()).toContain("2.25 kg below your 30-day average");
  });

  it("is in the chosen temperature unit", async () => {
    localStorage.setItem("temperatureUnit", "F");
    fakeSupabase.addReadings("temperature_readings", userId, [
      { temperature: 38, recorded_at: daysAgo(0) },
      { temperature: 37, recorded_at: daysAgo(1) },
    ]);
    renderApp("/temperature");
    expect(await latest()).toContain("1.8 °F above your 30-day average");
  });

  it("says so when there is no difference to show", async () => {
    pressures([
      [120, 80, daysAgo(0)],
      [120, 70, daysAgo(1)],
      [120, 70, daysAgo(2)],
    ]);
    renderApp("/pressure");
    expect(await latest()).toContain("About the same as your 30-day average (systolic)");
  });

  it("is hidden when there is nothing to compare with", async () => {
    weights([
      { weight: 70, recorded_at: daysAgo(0) },
      { weight: 75, recorded_at: daysAgo(31) },
    ]);
    renderApp("/weight");
    expect(await latest()).not.toContain("average");
  });
});

describe.each(types)("$type history", ({ table, path, values, shown, empty, gap }) => {
  const add = (readings: Values[]) =>
    fakeSupabase.addReadings(
      table,
      userId,
      readings.map((reading) => ({ ...values, ...reading })),
    );

  it("starts with the last 30 days, today included, and can show 7, 90 or all", async () => {
    // The first and last moment of the days at the edge of each period.
    add(
      [
        [0, 0],
        [6, 0],
        [7, 23],
        [29, 0],
        [30, 23],
        [89, 0],
        [90, 23],
        [400, 8],
      ].map(([days, hour]) => ({ recorded_at: daysAgo(days, hour), notes: `day ${days}` })),
    );
    const user = renderApp(path);
    await findReading("day 0");
    const days = () =>
      history()
        .getAllByText(/^day \d+$/)
        .map((note) => Number(note.textContent!.slice(4)));

    expect(screen.getByRole("radio", { name: "30 days" })).toBeChecked();
    expect(days()).toEqual([0, 6, 7, 29]);
    await choosePeriod(user, "7 days");
    expect(days()).toEqual([0, 6]);
    await choosePeriod(user, "90 days");
    expect(days()).toEqual([0, 6, 7, 29, 30, 89]);
    await choosePeriod(user, "All");
    expect(days()).toEqual([0, 6, 7, 29, 30, 89, 90, 400]);
  });

  it("points out only gaps of enough whole days", async () => {
    // Late one day to early on another: whole days count, not hours.
    add([
      { recorded_at: daysAgo(0, 0, 5) },
      { recorded_at: daysAgo(gap + 1, 23, 50) },
      { recorded_at: daysAgo(2 * gap + 1, 0, 5) },
    ]);
    renderApp(path);
    await screen.findAllByRole("button", { name: /^00:05/ });

    expect(history().getAllByText(/^No readings for/).map((note) => note.textContent)).toEqual([
      `No readings for ${gap} days`,
    ]);
    const list = lines();
    expect(list.indexOf(`No readings for ${gap} days`)).toBe(2);
  });

  it("shows more on request, and moves on to what was added", async () => {
    add(
      Array.from({ length: 30 }, (_, index) => ({
        recorded_at: daysAgo(index),
        notes: `day ${index}`,
      })),
    );
    const user = renderApp(path);
    await findReading("day 0");
    const count = () => history().getAllByText(/^day \d+$/).length;
    expect(count()).toBe(14);

    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(count()).toBe(28);
    expect(await findReading("day 14")).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(count()).toBe(30);
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("never leaves an empty list while other readings remain", async () => {
    add([
      { recorded_at: daysAgo(1), notes: "newest" },
      { recorded_at: daysAgo(50), notes: "older" },
      { recorded_at: daysAgo(60), notes: "oldest" },
    ]);
    const user = renderApp(path);
    const remove = async (note: string) => {
      await user.click(await findReading(note));
      await user.click(await screen.findByRole("button", { name: "Delete" }));
      const confirm = await screen.findByRole("alertdialog");
      await user.click(within(confirm).getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(screen.queryByText(note)).not.toBeInTheDocument());
    };

    await remove("newest");
    // The rest is outside the period: say so, and offer the way to it.
    expect(await screen.findByText("No readings in the last 30 days")).toBeVisible();
    expect(await latest()).toContain(shown);
    await user.click(screen.getByRole("button", { name: "Show all readings" }));
    expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
    expect(await findReading("older")).toBeVisible();

    await remove("older");
    expect(await findReading("oldest")).toBeVisible();

    await remove("oldest");
    expect(await screen.findByText(empty)).toBeVisible();
    expect(screen.queryByRole("radio", { name: "All" })).not.toBeInTheDocument();
  });

  it("keeps showing readings after the last one shown by Show more is deleted", async () => {
    add(Array.from({ length: 15 }, (_, day) => ({ recorded_at: daysAgo(day), notes: `day ${day}` })));
    const user = renderApp(path);
    await findReading("day 0");
    await user.click(screen.getByRole("button", { name: "Show more" }));

    await user.click(await findReading("day 14"));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
    );

    await waitFor(() => expect(screen.queryByText("day 14")).not.toBeInTheDocument());
    expect(history().getAllByText(/^day \d+$/)).toHaveLength(14);
  });

  it("tells loading, a connection problem and no readings apart", async () => {
    const answer = fakeSupabase.hold(table, "select");
    fakeSupabase.failNext(table, "select");
    const user = renderApp(path);
    expect(await screen.findByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByText(empty)).not.toBeInTheDocument();

    answer();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't connect");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText(empty)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(empty)).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "History" })).not.toBeInTheDocument();
  });
});

describe("opening a reading with the keyboard", () => {
  it("comes back to it, and to the list if it was deleted", async () => {
    pressures([
      [118, 76, daysAgo(0)],
      [119, 77, daysAgo(1)],
    ]);
    const user = renderApp("/pressure");
    (await findReading("118/76 mmHg")).focus();

    await user.keyboard("{Enter}");
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(async () => expect(await findReading("118/76 mmHg")).toHaveFocus());

    await user.keyboard("{Enter}");
    (await screen.findByRole("button", { name: "Delete" })).focus();
    await user.keyboard("{Enter}");
    const question = await screen.findByRole("alertdialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(question).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus());

    await user.keyboard("{Enter}");
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("heading", { name: "History" })).toHaveFocus());
    expect(await findReading("119/77 mmHg")).toBeVisible();
  });
});

describe("the list by day", () => {
  it("shows newest first with time, value, category and notes, and each gap in its place", async () => {
    pressures([
      [118, 76, daysAgo(0, 7, 30)],
      [131, 79, daysAgo(0, 13, 5)],
      [150, 45, daysAgo(1, 9)],
      [110, 70, daysAgo(5, 21, 15)],
      [111, 71, daysAgo(7, 8)],
    ]);
    fakeSupabase.addReadings("blood_pressure_readings", userId, [
      {
        systolic_pressure: 85,
        diastolic_pressure: 65,
        recorded_at: daysAgo(8, 8),
        notes: "after a walk",
      },
    ]);
    renderApp("/pressure");
    await findReading("118/76 mmHg");

    expect(lines()).toEqual([
      "Today",
      "13:05 131/79 mmHg Stage 1",
      "07:30 118/76 mmHg Normal",
      "Yesterday",
      "09:00 150/45 mmHg Stage 2",
      "No readings for 3 days",
      "Sunday, 15 March",
      "21:15 110/70 mmHg Normal",
      "Friday, 13 March",
      "08:00 111/71 mmHg Normal",
      "Thursday, 12 March",
      "08:00 85/65 mmHg Low after a walk",
    ]);
  });

  it("doesn't mention the days since the latest reading, or before the period", async () => {
    // Only days between two listed readings are a gap. The age is at the top already.
    pressures([
      [118, 76, daysAgo(10)],
      [119, 76, daysAgo(11)],
      [120, 76, daysAgo(60)],
    ]);
    renderApp("/pressure");
    await findReading("118/76 mmHg");
    expect(screen.queryByText(/^No readings for/)).not.toBeInTheDocument();
  });

  it("is in Portuguese when that is the language", async () => {
    localStorage.setItem("locale", "pt-BR");
    pressures([
      [118, 76, daysAgo(0)],
      [150, 45, daysAgo(4)],
    ]);
    const user = renderApp("/pressure");
    await findReading("118/76 mmHg");

    const list = within(screen.getByRole("region", { name: "Histórico" }));
    expect(dayHeadings("Histórico").map((day) => day.textContent)).toEqual([
      "Hoje",
      "Segunda-feira, 16 de março",
    ]);
    expect(list.getByText("Sem medições por 3 dias")).toBeVisible();
    expect(await latest("Última medição")).toContain("Elevada a partir de 120");
    expect(await latest("Última medição")).toContain(
      "32 mmHg abaixo da sua média de 30 dias (sistólica)",
    );
    await user.click(screen.getByRole("radio", { name: "7 dias" }));
    expect(dayHeadings("Histórico")).toHaveLength(2);
  });

  it.each([
    // The clocks went forward on 8 March 2026 and back on 1 November 2026.
    ["forward", new Date(Date.UTC(2026, 2, 10, 18))],
    ["back", new Date(Date.UTC(2026, 10, 3, 18))],
  ])("counts days right when the clocks go %s", async (_name, now) => {
    vi.stubEnv("TZ", "America/New_York");
    vi.setSystemTime(now);
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(300);
    // 1 whole day is not a gap, 2 are, across the change.
    pressures([
      [118, 76, daysAgo(1, 0, 10)],
      [119, 76, daysAgo(3, 23, 50)],
      [120, 76, daysAgo(6, 0, 10)],
      [121, 76, daysAgo(7, 23, 50)],
    ]);
    const user = renderApp("/pressure");
    await findReading("118/76 mmHg");

    expect(history().getAllByText(/^No readings for/).map((note) => note.textContent)).toEqual([
      "No readings for 2 days",
    ]);
    expect(await latest()).toContain("Yesterday, 00:10");
    await choosePeriod(user, "7 days");
    expect(screen.queryByText("121/76")).not.toBeInTheDocument();
    expect(await findReading("120/76 mmHg")).toBeVisible();
  });
});

it("cites the guideline on the blood pressure page only", async () => {
  pressures([[118, 76, daysAgo(0)]]);
  weights([{ weight: 70, recorded_at: daysAgo(0) }]);
  const user = renderApp("/pressure");
  expect(await screen.findByRole("link", { name: /10\.1016\/j\.jacc/ })).toBeVisible();

  await user.click(screen.getByRole("link", { name: "Weight" }));
  await findReading("70.00 kg");
  expect(screen.queryByRole("link", { name: /10\.1016\/j\.jacc/ })).not.toBeInTheDocument();
});
