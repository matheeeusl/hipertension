import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";
import { fill, openAdd } from "./support/panel";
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

const pressure = (systolic_pressure: number, diastolic_pressure: number, recorded_at: string) =>
  fakeSupabase.addReadings("blood_pressure_readings", userId, [
    { systolic_pressure, diastolic_pressure, recorded_at },
  ]);
const weight = (value: number, recorded_at: string) =>
  fakeSupabase.addReadings("weight_readings", userId, [{ weight: value, recorded_at }]);
const temperature = (value: number, recorded_at: string) =>
  fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: value, recorded_at }]);

/** Some of every type, never on the same day. */
const someOfEach = () => {
  pressure(118, 76, daysAgo(1, 7, 30));
  pressure(131, 79, daysAgo(12, 21, 5));
  weight(70.5, daysAgo(2));
  weight(71.2, daysAgo(11));
  temperature(36.6, daysAgo(3));
  temperature(38.1, daysAgo(14));
};

/** The part of the page about one type. */
const part = (name: string) => within(screen.getByRole("region", { name }));
const slider = (name: string | RegExp) =>
  screen.findByRole<HTMLInputElement>("slider", { name });
const said = (chart: HTMLElement) => chart.getAttribute("aria-valuetext");
/** What the arrow keys do in a browser, which jsdom leaves out. */
const moveTo = (chart: HTMLInputElement, step: number) =>
  fireEvent.change(chart, { target: { value: step } });
const charts = () =>
  screen.queryAllByRole("slider").map((chart) => chart.getAttribute("aria-label"));
const type = (name: string | RegExp) => screen.findByRole<HTMLInputElement>("checkbox", { name });
const choose = (name: string) => screen.getByRole("radio", { name });

const ALL_TABLES: TableName[] = [
  "blood_pressure_readings",
  "weight_readings",
  "temperature_readings",
];

describe("stacked", () => {
  it("is the starting view, with a chart for each type", async () => {
    someOfEach();
    renderApp("/compare");
    await slider("Blood pressure, Last 30 days");
    expect(choose("Stacked")).toBeChecked();
    expect(charts()).toEqual([
      "Blood pressure, Last 30 days",
      "Weight, Last 30 days",
      "Temperature, Last 30 days",
    ]);
  });

  describe("pointing at one chart", () => {
    const WIDTH = 600;
    beforeEach(() => {
      // jsdom has no layout: everything is 600 wide and starts at 0.
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, WIDTH, 160),
      );
    });

    it("shows the nearest reading of every type with its own date", async () => {
      someOfEach();
      const user = renderApp("/compare");
      const target = (await slider(/^Weight/)).parentElement!;
      const pointTo = (share: number) =>
        user.pointer({ target, coords: { clientX: WIDTH * share, clientY: 80 } });

      await pointTo(0.98);
      expect(part("Blood pressure").getByText("118/76 mmHg")).toBeVisible();
      expect(part("Blood pressure").getByText("19 March, 07:30")).toBeVisible();
      expect(part("Weight").getByText("70.50 kg")).toBeVisible();
      expect(part("Weight").getByText("18 March, 08:00")).toBeVisible();
      expect(part("Temperature").getByText("36.6 °C")).toBeVisible();
      expect(part("Temperature").getByText("17 March, 08:00")).toBeVisible();

      await pointTo(0.1);
      expect(part("Blood pressure").getByText("131/79 mmHg")).toBeVisible();
      expect(part("Blood pressure").getByText("8 March, 21:05")).toBeVisible();
      expect(part("Weight").getByText("9 March, 08:00")).toBeVisible();
      expect(part("Temperature").getByText("6 March, 08:00")).toBeVisible();

      await user.pointer({ target: document.body });
      expect(screen.queryByText("131/79 mmHg")).not.toBeInTheDocument();
      expect(screen.queryByText("6 March, 08:00")).not.toBeInTheDocument();
    });

    it("puts the same day at the same place in every chart", async () => {
      weight(71, daysAgo(10));
      weight(70.5, daysAgo(100));
      temperature(36.6, daysAgo(10));
      const user = renderApp("/compare");
      await slider(/^Weight/);
      await user.click(choose("All"));
      const target = (await slider(/^Temperature/)).parentElement!;
      await user.pointer({ target, coords: { clientX: 300, clientY: 80 } });
      const pointedX = async (name: RegExp) =>
        (await slider(name)).parentElement!.querySelector("svg:last-of-type > line")!.getAttribute("x1");
      expect(await pointedX(/^Weight/)).toBe(await pointedX(/^Temperature/));
    });

    it("doesn't lose the keyboard's place when the pointer passes over another chart", async () => {
      someOfEach();
      const user = renderApp("/compare");
      const pressures = await slider(/^Blood/);
      pressures.focus();
      moveTo(pressures, 0);
      const target = (await slider(/^Weight/)).parentElement!;
      await user.pointer({ target, coords: { clientX: 30, clientY: 80 } });
      await user.pointer({ target: document.body });
      expect(part("Blood pressure").getByText("8 March, 21:05")).toBeVisible();
    });
  });

  it("says the values of every type to the keyboard and screen readers, its own first", async () => {
    someOfEach();
    const user = renderApp("/compare");
    const weights = await slider(/^Weight/);
    weights.focus();
    expect(said(weights)).toBe(
      "18 March, 08:00: Weight 70.50 kg; 19 March, 07:30: Blood pressure 118/76 mmHg; 17 March, 08:00: Temperature 36.6 °C",
    );
    moveTo(weights, 0);
    expect(said(weights)).toBe(
      "9 March, 08:00: Weight 71.20 kg; 8 March, 21:05: Blood pressure 131/79 mmHg; 6 March, 08:00: Temperature 38.1 °C",
    );
    expect(part("Temperature").getByText("6 March, 08:00")).toBeVisible();

    // The next chart continues at the same moment.
    await user.tab();
    const temperatures = await slider(/^Temperature/);
    expect(temperatures).toHaveFocus();
    expect(said(temperatures)).toMatch(/^6 March, 08:00: Temperature 38.1 °C;/);

    await user.tab();
    expect(part("Temperature").queryByText("6 March, 08:00")).not.toBeInTheDocument();
  });
});

describe("overlaid", () => {
  it("is one tap away: one chart that says every type's values and dates", async () => {
    someOfEach();
    const user = renderApp("/compare");
    await slider(/^Blood/);
    await user.click(choose("Overlaid"));

    const chart = await slider("Blood pressure, Weight, Temperature, Last 30 days");
    expect(charts()).toHaveLength(1);
    expect(said(chart)).toBe(
      "19 March, 07:30: Blood pressure 118/76 mmHg; 18 March, 08:00: Weight 70.50 kg; 17 March, 08:00: Temperature 36.6 °C",
    );
    chart.focus();
    moveTo(chart, 0);
    expect(screen.getByText("6 March, 08:00")).toBeVisible();
    expect(screen.getByText("38.1 °C")).toBeVisible();
    expect(screen.getByText("8 March, 21:05")).toBeVisible();

    await user.click(choose("Stacked"));
    expect(charts()).toHaveLength(3);
  });

  it("names every line and explains the scales", async () => {
    someOfEach();
    const user = renderApp("/compare");
    await slider(/^Blood/);
    expect(screen.queryByText(/own scale/)).not.toBeInTheDocument();
    await user.click(choose("Overlaid"));

    const names = within(screen.getByRole("main"))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(names).toEqual(["Systolic", "Diastolic", "Weight", "Temperature"]);
    expect(screen.getByText(/^Each type has its own scale/)).toBeVisible();
    expect(screen.getByText(/Systolic and diastolic share one/)).toBeVisible();

    await user.click(await type("Blood pressure"));
    expect(screen.getByText(/^Each type has its own scale/)).toBeVisible();
    expect(screen.queryByText(/Systolic and diastolic share one/)).not.toBeInTheDocument();

    // One type has nothing to be confused with.
    await user.click(await type("Weight"));
    expect(screen.queryByText(/own scale/)).not.toBeInTheDocument();
  });
});

it.each(["Stacked", "Overlaid"])("explains dotted lines once in %s", async (view) => {
  someOfEach();
  const user = renderApp("/compare");
  await slider(/^Blood/);
  await user.click(choose(view));
  expect(screen.getAllByText("Dotted lines cross days without readings.")).toHaveLength(1);
});

it("follows the chosen period", async () => {
  someOfEach();
  const user = renderApp("/compare");
  const weights = await slider("Weight, Last 30 days");
  expect(choose("30 days")).toBeChecked();
  expect(weights.max).toBe("1");
  await user.click(choose("7 days"));
  expect((await slider("Weight, Last 7 days")).max).toBe("0");
});

describe("choosing types", () => {
  it("shows any number of them, in both views", async () => {
    someOfEach();
    const user = renderApp("/compare");
    const group = await screen.findByRole("group", { name: "Measurement types" });
    const boxes = within(group).getAllByRole<HTMLInputElement>("checkbox");
    expect(boxes.map((box) => box.checked)).toEqual([true, true, true]);

    await user.click(await type("Weight"));
    expect(charts()).toEqual(["Blood pressure, Last 30 days", "Temperature, Last 30 days"]);
    await user.click(choose("Overlaid"));
    expect(charts()).toEqual(["Blood pressure, Temperature, Last 30 days"]);

    (await type("Weight")).focus();
    await user.keyboard(" ");
    expect(charts()).toEqual(["Blood pressure, Weight, Temperature, Last 30 days"]);
  });

  it("asks for one when none is chosen", async () => {
    someOfEach();
    const user = renderApp("/compare");
    for (const name of ["Blood pressure", "Weight", "Temperature"]) {
      await user.click(await type(name));
    }
    expect(charts()).toEqual([]);
    expect(screen.getByText("Choose at least one type to show.")).toBeVisible();
    expect(screen.queryByText(/No readings/)).not.toBeInTheDocument();
  });

  it("can't choose a type that has no readings, until it has one", async () => {
    pressure(118, 76, daysAgo(1));
    const user = renderApp("/compare");
    await slider(/^Blood/);
    const weights = await type("Weight (no readings yet)");
    expect(weights).toBeDisabled();
    expect(weights).not.toBeChecked();
    expect(screen.queryByRole("region", { name: "Weight" })).not.toBeInTheDocument();

    await openAdd(user);
    await user.click(screen.getByRole("radio", { name: "Weight" }));
    await fill(user, screen.getByRole("textbox", { name: /Weight/ }), "70.5");
    await user.click(screen.getByRole("button", { name: "Save reading" }));
    await slider(/^Weight/);
    expect(await type("Weight")).toBeChecked();
  });
});

describe("without anything to draw", () => {
  it("invites someone without any readings to add some", async () => {
    renderApp("/compare");
    expect(await screen.findByText("No readings yet")).toBeVisible();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Choose at least one type to show.")).not.toBeInTheDocument();
  });

  it("offers all readings when the chosen types have none in the period", async () => {
    pressure(118, 76, daysAgo(40));
    weight(70.5, daysAgo(50));
    const user = renderApp("/compare");
    expect(
      await screen.findByText("The chosen types have no readings in this period."),
    ).toBeVisible();
    expect(charts()).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Show all readings" }));
    expect(charts()).toEqual(["Blood pressure, All data", "Weight, All data"]);
  });

  it.each(["Stacked", "Overlaid"])("says which type has none in the period in %s", async (view) => {
    pressure(118, 76, daysAgo(1));
    weight(70.5, daysAgo(50));
    const user = renderApp("/compare");
    await slider(/^Blood/);
    await user.click(choose(view));
    expect(part("Weight").getByText("No readings in the last 30 days")).toBeVisible();
    expect(charts()).toEqual(["Blood pressure, Last 30 days"]);
  });

  it("shows that it is loading, one type at a time", async () => {
    someOfEach();
    const answers = ALL_TABLES.map((table) => fakeSupabase.hold(table, "select"));
    renderApp("/compare");
    await screen.findByText("Loading...");
    expect(screen.queryByText(/[Nn]o readings/)).not.toBeInTheDocument();
    answers[0]();
    await slider(/^Blood/);
    expect(part("Weight").getByText("Loading...")).toBeInTheDocument();
    answers[1]();
    answers[2]();
    await slider(/^Weight/);
    await slider(/^Temperature/);
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  });

  it.each(["Stacked", "Overlaid"])("keeps the other types when one fails in %s", async (view) => {
    someOfEach();
    fakeSupabase.failNext("weight_readings", "select");
    const user = renderApp("/compare");
    await slider(/^Blood/);
    await user.click(choose(view));
    expect(part("Weight").getByRole("alert")).toHaveTextContent("Couldn't connect");
    expect(charts().join()).toMatch(/Blood pressure.*Temperature/);

    await user.click(screen.getByRole("button", { name: "Try again: Weight" }));
    expect(await slider(/Weight/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says once that nothing could be loaded, and tries every type again", async () => {
    someOfEach();
    ALL_TABLES.forEach((table) => fakeSupabase.failNext(table, "select"));
    const user = renderApp("/compare");
    expect(await screen.findAllByRole("alert")).toHaveLength(1);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await slider(/^Blood/);
    expect(charts()).toHaveLength(3);
  });
});

it("uses the chosen language and unit", async () => {
  localStorage.setItem("locale", "pt-BR");
  localStorage.setItem("temperatureUnit", "F");
  someOfEach();
  const user = renderApp("/compare");
  await slider("Temperatura, Últimos 30 dias");
  await user.click(choose("Sobreposto"));
  const chart = await slider("Pressão arterial, Peso, Temperatura, Últimos 30 dias");
  expect(said(chart)).toContain("Temperatura 97.9 °F");
  expect(screen.getByText(/^Cada tipo tem sua própria escala/)).toBeVisible();
});
