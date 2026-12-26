import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { panel } from "./support/panel";
import { renderApp, renderPublished } from "./support/renderApp";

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

const daysAgo = (days: number, hour = 8) => new Date(2026, 2, 20 - days, hour).toISOString();

const pressure = (systolic_pressure: number, diastolic_pressure: number, recorded_at: string) =>
  fakeSupabase.addReadings("blood_pressure_readings", userId, [
    { systolic_pressure, diastolic_pressure, recorded_at },
  ]);
const weight = (value: number, recorded_at: string) =>
  fakeSupabase.addReadings("weight_readings", userId, [{ weight: value, recorded_at }]);
const temperature = (value: number, recorded_at: string) =>
  fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: value, recorded_at }]);

/** One card of the Overview, once its readings are there. */
const card = (name: string) => screen.findByRole("link", { name: new RegExp(`^${name}:`) });

describe("a card", () => {
  it("shows the latest reading of its type with unit, category and age, and is one link to its page", async () => {
    pressure(118, 76, daysAgo(4));
    pressure(125, 85, daysAgo(3));
    weight(70.5, daysAgo(0));
    temperature(37.5, daysAgo(1));
    const user = renderApp("/");

    const bloodPressure = await card("Blood pressure");
    expect(bloodPressure).toHaveAccessibleName("Blood pressure: 125/85 mmHg, Stage 1, 3 days ago");
    for (const text of ["Blood pressure", "125/85", "mmHg", "Stage 1", "3 days ago"]) {
      expect(within(bloodPressure).getByText(text)).toBeVisible();
    }
    expect(await card("Weight")).toHaveAccessibleName("Weight: 70.50 kg, Today");
    expect(await card("Temperature")).toHaveAccessibleName(
      "Temperature: 37.5 °C, Low-grade Fever, Yesterday",
    );

    await user.click(bloodPressure);
    expect(await screen.findByRole("heading", { level: 1, name: "Blood pressure" })).toBeVisible();
  });
});

const described = (element: HTMLElement) =>
  document.getElementById(element.getAttribute("aria-describedby")!)!.textContent;

describe("the 30-day trend", () => {
  it("says in words how many readings it has and where it started", async () => {
    pressure(118, 76, daysAgo(30));
    pressure(131, 79, daysAgo(29));
    pressure(128, 79, daysAgo(10));
    pressure(125, 85, daysAgo(0));
    renderApp("/");

    // Today is one of the 30 days.
    expect(described(await card("Blood pressure"))).toBe(
      "3 readings in the last 30 days, the first 131/79 mmHg",
    );
  });

  it("says when it is a single reading", async () => {
    weight(70.5, daysAgo(12));
    renderApp("/");

    const only = await card("Weight");
    expect(within(only).getByText("1 reading in the last 30 days")).toBeVisible();
    expect(described(only)).toBe("1 reading in the last 30 days");
  });

  it("is missing for an old latest reading, which still shows with its age", async () => {
    weight(70.5, daysAgo(30));
    weight(71, daysAgo(40));
    renderApp("/");

    const old = await card("Weight");
    expect(old).toHaveAccessibleName("Weight: 70.50 kg, 18 February");
    expect(within(old).getByText("70.50")).toBeVisible();
    expect(within(old).getByText("No readings in the last 30 days")).toBeVisible();
    expect(described(old)).toBe("No readings in the last 30 days");
    expect(screen.queryByText(/Trends show/)).not.toBeInTheDocument();
  });

  it("explains dotted lines only when there are any", async () => {
    weight(70.5, daysAgo(0));
    weight(71, daysAgo(7));
    pressure(118, 76, daysAgo(0));
    pressure(120, 77, daysAgo(2));
    renderApp("/");
    await card("Blood pressure");
    await card("Weight");
    expect(screen.getByText(/^Trends show the last 30 days/)).toBeVisible();
    expect(screen.queryByText(/Dotted lines/)).not.toBeInTheDocument();
  });

  it("explains dotted lines after a gap", async () => {
    pressure(118, 76, daysAgo(0));
    pressure(120, 77, daysAgo(3));
    renderApp("/");
    expect(await screen.findByText("Dotted lines cross days without readings.")).toBeVisible();
  });

  it("has the same dates in every card, even with a reading from a fast clock", async () => {
    // jsdom has no layout: everything is 600 wide.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 600, 48),
    );
    weight(71, daysAgo(10));
    weight(70.5, daysAgo(-5));
    temperature(36.6, daysAgo(10));
    temperature(36.7, daysAgo(0));
    renderApp("/");
    const lineStart = async (name: string) =>
      document
        .getElementById((await card(name)).getAttribute("aria-describedby")!)!
        .parentElement!.querySelector("path")!
        .getAttribute("d")!
        .split(" ")[0];
    await screen.findByText(/^2 readings.*first 71/);
    await waitFor(async () => expect(await lineStart("Temperature")).toBe(await lineStart("Weight")));
  });
});

describe("a type without readings", () => {
  it("invites to add the first one, in the panel for that type", async () => {
    weight(70.5, daysAgo(0));
    const user = renderApp("/");
    await card("Weight");

    expect(screen.getByText("No temperature readings yet")).toBeVisible();
    expect(screen.queryByText("No weight readings yet")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add the first one: Temperature" }));
    const form = await panel();
    await user.type(form.getByLabelText(/^Temperature/), "36.6");
    await user.click(form.getByRole("button", { name: "Save reading" }));

    const added = await card("Temperature");
    expect(added).toHaveAccessibleName("Temperature: 36.6 °C, Normal, Today");
    // The invitation is gone, so the keyboard goes to what took its place.
    await waitFor(() => expect(added).toHaveFocus());
  });
});

describe("while loading and without a connection", () => {
  it("shows each type as soon as it is there", async () => {
    weight(70.5, daysAgo(0));
    const answer = fakeSupabase.hold("blood_pressure_readings", "select");
    renderApp("/");

    expect(await card("Weight")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByText("No blood pressure readings yet")).not.toBeInTheDocument();
    answer();
    expect(await screen.findByText("No blood pressure readings yet")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps the other types when one can't be loaded, and tries that one again", async () => {
    weight(70.5, daysAgo(0));
    temperature(36.6, daysAgo(0));
    fakeSupabase.failNext("weight_readings", "select");
    const user = renderApp("/");

    const problem = await screen.findByRole("alert");
    expect(problem).toHaveTextContent("Weight");
    expect(problem).toHaveTextContent("Couldn't connect");
    expect(await card("Temperature")).toBeVisible();
    expect(await screen.findByText("No blood pressure readings yet")).toBeVisible();

    await user.click(within(problem).getByRole("button", { name: /Try again/ }));
    expect(await card("Weight")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says it once when nothing can be loaded, and tries everything again", async () => {
    weight(70.5, daysAgo(0));
    fakeSupabase.failNext("blood_pressure_readings", "select");
    fakeSupabase.failNext("weight_readings", "select");
    fakeSupabase.failNext("temperature_readings", "select");
    const user = renderApp("/");

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Nothing you saved is lost"));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await card("Weight")).toBeVisible();
    expect(await screen.findByText("No temperature readings yet")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("is published with the place of every card", () => {
    renderPublished("/");
    const status = screen.getByRole("status");
    for (const name of ["Blood pressure", "Weight", "Temperature"]) {
      expect(within(status).getByText(name)).toBeVisible();
    }
  });
});

describe("in Portuguese and °F", () => {
  it("uses the chosen language and unit", async () => {
    localStorage.setItem("locale", "pt-BR");
    localStorage.setItem("temperatureUnit", "F");
    temperature(37.5, daysAgo(2));
    temperature(36.6, daysAgo(1));
    renderApp("/");

    const link = await card("Temperatura");
    expect(link).toHaveAccessibleName("Temperatura: 97.9 °F, Normal, Ontem");
    expect(described(link)).toBe("2 medições nos últimos 30 dias, a primeira de 99.5 °F");
    expect(screen.getByRole("button", { name: "Adicionar a primeira: Peso" })).toBeVisible();
  });
});
