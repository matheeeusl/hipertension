import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { renderApp } from "./support/renderApp";

let userId: string;

beforeEach(() => {
  userId = fakeSupabase.signedIn().id;
});

const openTab = async (name: string) => {
  const user = renderApp("/dashboard");
  await user.click(await screen.findByRole("button", { name }));
  return user;
};

type User = Awaited<ReturnType<typeof openTab>>;

const openEdit = async (user: User, cell: string) => {
  await user.click(await screen.findByRole("cell", { name: cell }));
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  return within(screen.getByRole("dialog"));
};

const replace = async (user: User, field: HTMLElement, text: string) => {
  await user.clear(field);
  await user.type(field, text);
};

describe("temperature", () => {
  it.each(["en", "pt-BR"])("keeps 37.28 °C when only the notes are edited (%s)", async (locale) => {
    localStorage.setItem("locale", locale);
    const words =
      locale === "en"
        ? { tab: "Temperature", cell: "99.1 °F", edit: "Edit", notes: /^Notes/, save: "Save" }
        : { tab: "Temperatura", cell: "37.3 °C", edit: "Editar", notes: /^Observações/, save: "Salvar" };
    fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: 37.28 }]);
    const user = await openTab(words.tab);
    await user.click(await screen.findByRole("cell", { name: words.cell }));
    await user.click(await screen.findByRole("button", { name: words.edit }));
    const dialog = within(screen.getByRole("dialog"));

    await user.type(dialog.getByLabelText(words.notes), "after lunch");
    await user.click(dialog.getByRole("button", { name: words.save }));

    expect(await dialog.findByText("after lunch")).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([
      { temperature: 37.28, notes: "after lunch" },
    ]);
  });

  it("shows a °F entry with the same value when it is reopened", async () => {
    const user = await openTab("Temperature");
    await user.type(await screen.findByLabelText("Temperature"), "100,3");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const dialog = await openEdit(user, "100.3 °F");
    expect(dialog.getByLabelText("Temperature (°F)")).toHaveValue("100.3");
  });

  it("refuses the same value when adding and when editing", async () => {
    fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: 37 }]);
    const user = await openTab("Temperature");
    const message = "Temperature must be between 93.2 and 107.6 °F";

    await user.type(await screen.findByLabelText("Temperature"), "108");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(message)).toBeVisible();

    const dialog = await openEdit(user, "98.6 °F");
    await replace(user, dialog.getByLabelText("Temperature (°F)"), "108");
    await user.click(dialog.getByRole("button", { name: "Save" }));
    expect(await dialog.findByText(message)).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([{ temperature: 37 }]);
  });

  it("lets the notes of an old out-of-range reading be edited", async () => {
    fakeSupabase.addReadings("temperature_readings", userId, [{ temperature: 42.4 }]);
    const user = await openTab("Temperature");
    const dialog = await openEdit(user, "108.3 °F");

    await user.type(dialog.getByLabelText(/^Notes/), "typo");
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("typo")).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([
      { temperature: 42.4, notes: "typo" },
    ]);
  });
});

describe("weight", () => {
  it("accepts a decimal comma when adding and when editing", async () => {
    const user = await openTab("Weight");
    await user.type(await screen.findByLabelText("Weight (kg)"), "70,55");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const dialog = await openEdit(user, "70.55 kg");
    await replace(user, dialog.getByLabelText("Weight (kg)"), "71,2");
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("71.20 kg")).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ weight: 71.2 }]);
  });

  it("refuses three decimals when adding and when editing", async () => {
    fakeSupabase.addReadings("weight_readings", userId, [{ weight: 70 }]);
    const user = await openTab("Weight");
    const message = "Weight must be a number with up to 2 decimals";

    await user.type(await screen.findByLabelText("Weight (kg)"), "70.555");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(message)).toBeVisible();

    const dialog = await openEdit(user, "70.00 kg");
    await replace(user, dialog.getByLabelText("Weight (kg)"), "70.555");
    await user.click(dialog.getByRole("button", { name: "Save" }));
    expect(await dialog.findByText(message)).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ weight: 70 }]);
  });
});

describe("notes", () => {
  it("keep up to 240 characters when adding and when editing", async () => {
    const user = await openTab("Weight");
    await user.type(await screen.findByLabelText("Weight (kg)"), "70");
    await user.click(screen.getByLabelText(/^Notes/));
    await user.paste("a".repeat(241));
    await user.click(screen.getByRole("button", { name: "Save" }));

    const dialog = await openEdit(user, "70.00 kg");
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ notes: "a".repeat(240) }]);
    await user.clear(dialog.getByLabelText(/^Notes/));
    await user.click(dialog.getByLabelText(/^Notes/));
    await user.paste("b".repeat(241));
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("b".repeat(240))).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ notes: "b".repeat(240) }]);
  });
});

describe("blood pressure", () => {
  it("refuses the same values when adding and when editing", async () => {
    fakeSupabase.addReadings("blood_pressure_readings", userId, [
      { systolic_pressure: 120, diastolic_pressure: 75 },
    ]);
    const user = renderApp("/dashboard");
    const fill = async (form: Pick<typeof screen, "getByLabelText" | "getByRole">) => {
      await replace(user, form.getByLabelText(/^Systolic/), "120.5");
      await replace(user, form.getByLabelText(/^Diastolic/), "39");
      await user.click(form.getByRole("button", { name: "Save Reading" }));
    };
    const messages = [
      "Systolic pressure must be a whole number",
      "Diastolic pressure must be between 40 and 200 mmHg",
    ];

    await screen.findByRole("cell", { name: "120" });
    await fill(screen);
    for (const message of messages) expect(await screen.findByText(message)).toBeVisible();

    const dialog = await openEdit(user, "120");
    await fill(dialog);
    for (const message of messages) expect(await dialog.findByText(message)).toBeVisible();
    expect(fakeSupabase.readings("blood_pressure_readings")).toMatchObject([
      { systolic_pressure: 120, diastolic_pressure: 75 },
    ]);
  });
});
