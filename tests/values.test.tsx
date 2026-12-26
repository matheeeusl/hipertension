import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading } from "./support/history";
import { fill, openAdd, openReading, panelIsClosed } from "./support/panel";
import { renderApp } from "./support/renderApp";

let userId: string;

beforeEach(() => {
  userId = fakeSupabase.signedIn().id;
});

const discard = async (user: ReturnType<typeof renderApp>) => {
  await user.keyboard("{Escape}");
  await user.click(await screen.findByRole("button", { name: "Discard" }));
  await panelIsClosed();
};

describe("temperature", () => {
  beforeEach(() => localStorage.setItem("temperatureUnit", "F"));

  it.each(["en", "pt-BR"])("keeps 37.28 °C when only the notes are edited (%s)", async (locale) => {
    localStorage.setItem("locale", locale);
    localStorage.setItem("temperatureUnit", locale === "en" ? "F" : "C");
    const words =
      locale === "en"
        ? { shown: "99.1 °F", notes: /^Notes/, save: "Save changes" }
        : { shown: "37.3 °C", notes: /^Observações/, save: "Salvar alterações" };
    fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: 37.28 }]);
    const user = renderApp("/temperature");
    const panel = await openReading(user, words.shown);

    await user.type(panel.getByLabelText(words.notes), "after lunch");
    await user.click(panel.getByRole("button", { name: words.save }));

    await panelIsClosed();
    expect(await findReading("after lunch")).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([
      { temperature: 37.28, notes: "after lunch" },
    ]);
  });

  it("shows a °F entry with the same value when it is reopened", async () => {
    const user = renderApp("/temperature");
    const adding = await openAdd(user);
    await user.type(adding.getByLabelText("Temperature (°F)"), "100,3");
    await user.click(adding.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    const panel = await openReading(user, "100.3 °F");
    expect(panel.getByLabelText("Temperature (°F)")).toHaveValue("100.3");
  });

  it("refuses the same value when adding and when editing", async () => {
    fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: 37 }]);
    const user = renderApp("/temperature");
    const message = "Temperature must be between 93.2 and 107.6 °F";

    const adding = await openAdd(user);
    await user.type(adding.getByLabelText("Temperature (°F)"), "108");
    await user.click(adding.getByRole("button", { name: "Save reading" }));
    expect(adding.getByText(message)).toBeVisible();
    await discard(user);

    const panel = await openReading(user, "98.6 °F");
    await fill(user, panel.getByLabelText("Temperature (°F)"), "108");
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    expect(await panel.findByText(message)).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([{ temperature: 37 }]);
  });

  it("lets the notes of an old out-of-range reading be edited", async () => {
    fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: 42.4 }]);
    const user = renderApp("/temperature");
    const panel = await openReading(user, "108.3 °F");

    await user.type(panel.getByLabelText(/^Notes/), "typo");
    await user.click(panel.getByRole("button", { name: "Save changes" }));

    await panelIsClosed();
    expect(await findReading("typo")).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([
      { temperature: 42.4, notes: "typo" },
    ]);
  });
});

describe("weight", () => {
  it("accepts a decimal comma when adding and when editing", async () => {
    const user = renderApp("/weight");
    const adding = await openAdd(user);
    await user.type(adding.getByLabelText("Weight (kg)"), "70,55");
    await user.click(adding.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    const panel = await openReading(user, "70.55 kg");
    await fill(user, panel.getByLabelText("Weight (kg)"), "71,2");
    await user.click(panel.getByRole("button", { name: "Save changes" }));

    await panelIsClosed();
    expect(await findReading("71.20 kg")).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ weight: 71.2 }]);
  });

  it("refuses three decimals when adding and when editing", async () => {
    fakeSupabase.addReadings("weight_readings", userId, [{ weight: 70 }]);
    const user = renderApp("/weight");
    const message = "Weight must be a number with up to 2 decimals";

    const adding = await openAdd(user);
    await user.type(adding.getByLabelText("Weight (kg)"), "70.555");
    await user.click(adding.getByRole("button", { name: "Save reading" }));
    expect(adding.getByText(message)).toBeVisible();
    await discard(user);

    const panel = await openReading(user, "70.00 kg");
    await fill(user, panel.getByLabelText("Weight (kg)"), "70.555");
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    expect(await panel.findByText(message)).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ weight: 70 }]);
  });
});

describe("notes", () => {
  it("keep up to 240 characters when adding and when editing", async () => {
    const user = renderApp("/weight");
    const adding = await openAdd(user);
    await user.type(adding.getByLabelText("Weight (kg)"), "70");
    await user.click(adding.getByLabelText(/^Notes/));
    await user.paste("a".repeat(241));
    await user.click(adding.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    const panel = await openReading(user, "70.00 kg");
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ notes: "a".repeat(240) }]);
    await user.clear(panel.getByLabelText(/^Notes/));
    await user.click(panel.getByLabelText(/^Notes/));
    await user.paste("b".repeat(241));
    await user.click(panel.getByRole("button", { name: "Save changes" }));

    await panelIsClosed();
    expect(await findReading("b".repeat(240))).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ notes: "b".repeat(240) }]);
  });
});

describe("blood pressure", () => {
  it("refuses the same values when adding and when editing", async () => {
    fakeSupabase.addReadings("blood_pressure_readings", userId, [
      { systolic_pressure: 120, diastolic_pressure: 75 },
    ]);
    const user = renderApp("/pressure");
    const messages = [
      "Systolic pressure must be a whole number",
      "Diastolic pressure must be between 40 and 200 mmHg",
    ];

    await findReading("120/75 mmHg");
    for (const [open, save] of [
      [() => openAdd(user), "Save reading"],
      [() => openReading(user, "120/75 mmHg"), "Save changes"],
    ] as const) {
      const panel = await open();
      await fill(user, panel.getByLabelText(/^Systolic/), "120.5");
      await fill(user, panel.getByLabelText(/^Diastolic/), "39");
      await user.click(panel.getByRole("button", { name: save }));
      for (const message of messages) expect(panel.getByText(message)).toBeVisible();
      await discard(user);
    }
    expect(fakeSupabase.readings("blood_pressure_readings")).toMatchObject([
      { systolic_pressure: 120, diastolic_pressure: 75 },
    ]);
  });
});
