import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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

type User = ReturnType<typeof renderApp>;

/** Uses the export menu and gives the rows of the file, without its headers. */
const exportedRows = async (user: User, labels: { export: string; csv: string }) => {
  const files: Blob[] = [];
  // jsdom has no object URLs.
  Object.assign(URL, {
    createObjectURL: (file: Blob) => `blob:${files.push(file)}`,
    revokeObjectURL: () => {},
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await user.click(screen.getByRole("button", { name: labels.export }));
  await user.click(screen.getByRole("button", { name: labels.csv }));
  await waitFor(() => expect(files).toHaveLength(1));
  return (await files[0].text()).split("\n").slice(1);
};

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
