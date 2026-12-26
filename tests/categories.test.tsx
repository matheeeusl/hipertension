import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { exportedFile } from "./support/exports";
import { fakeSupabase } from "./support/fakeSupabase";
import { renderApp } from "./support/renderApp";

const words = {
  en: {
    temperature: "Temperature",
    shown: "99.1 °F",
    systolic: /^Systolic/,
    diastolic: /^Diastolic/,
    save: "Save Reading",
    stage2: "Stage 2",
    lowGradeFever: "Low-grade Fever",
    export: "Export",
    csv: "Export as CSV",
    lowCategories: /Low and Low \(Severe\) categories are the app's own/,
  },
  "pt-BR": {
    temperature: "Temperatura",
    shown: "37.3 °C",
    systolic: /^Pressão Sistólica/,
    diastolic: /^Pressão Diastólica/,
    save: "Salvar Medição",
    stage2: "Estágio 2",
    lowGradeFever: "Febre Baixa",
    export: "Exportar",
    csv: "Exportar como CSV",
    lowCategories: /categorias Baixa e Baixa \(Severa\) são do próprio aplicativo/,
  },
};

const exportedRows = async (user: UserEvent, labels: { export: string; csv: string }) =>
  (await exportedFile(user, labels.export, labels.csv)).text.split("\n").slice(1);

describe.each(["en", "pt-BR"] as const)("the same category everywhere (%s)", (locale) => {
  const t = words[locale];

  it("150/45 is Stage 2 in the history, details and export", async () => {
    localStorage.setItem("locale", locale);
    fakeSupabase.addReadings("blood_pressure_readings", fakeSupabase.signedIn().id, [
      { systolic_pressure: 150, diastolic_pressure: 45 },
    ]);
    const user = renderApp("/dashboard");

    const cell = await screen.findByRole("cell", { name: t.stage2 });
    expect(screen.getByText(t.lowCategories)).toBeVisible();
    const [row, ...others] = await exportedRows(user, t);
    expect(row.split(",").slice(2, 5)).toEqual(["150", "45", t.stage2]);
    expect(others).toHaveLength(0);

    await user.click(cell);
    expect(within(await screen.findByRole("dialog")).getByText(t.stage2)).toBeVisible();
  });

  it("37.28 °C has the category of 37.3 °C in the history, details and export", async () => {
    localStorage.setItem("locale", locale);
    fakeSupabase.addReadings("temperature_readings", fakeSupabase.signedIn().id, [
      { temperature: 37.28 },
    ]);
    const user = renderApp("/dashboard");
    await user.click(await screen.findByRole("button", { name: t.temperature }));

    const cell = await screen.findByRole("cell", { name: t.lowGradeFever });
    expect(screen.getByRole("cell", { name: t.shown })).toBeVisible();
    const [row] = await exportedRows(user, t);
    expect(row.split(",")).toContain(t.lowGradeFever);

    await user.click(cell);
    expect(within(await screen.findByRole("dialog")).getByText(t.lowGradeFever)).toBeVisible();
  });

  it("150/45 is Stage 2 for a guest, beside the note on the low categories", async () => {
    localStorage.setItem("locale", locale);
    const user = renderApp("/measure");
    await user.type(await screen.findByLabelText(t.systolic), "150");
    await user.type(screen.getByLabelText(t.diastolic), "45");
    await user.click(screen.getByRole("button", { name: t.save }));

    expect(await screen.findByRole("cell", { name: t.stage2 })).toBeVisible();
    expect(screen.getByText(t.lowCategories)).toBeVisible();
  });
});
