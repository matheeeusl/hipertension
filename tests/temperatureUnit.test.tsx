import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportedFile } from "./support/exports";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading } from "./support/history";
import { openAdd, openReading, panelIsClosed } from "./support/panel";
import { renderApp } from "./support/renderApp";

const words = {
  en: { field: "Temperature", settings: "Settings", page: "Temp", add: "Add a reading", close: "Close", save: "Save reading", export: "Export", csv: "Export as CSV" },
  "pt-BR": { field: "Temperatura", settings: "Configurações", page: "Temp.", add: "Adicionar medição", close: "Fechar", save: "Salvar medição", export: "Exportar", csv: "Exportar como CSV" },
};

beforeEach(() => {
  // jsdom has no layout, and a chart without a size draws nothing.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
});

describe.each(["en", "pt-BR"] as const)("the temperature unit (%s)", (locale) => {
  const t = words[locale];

  it("is °C until °F is chosen, then °F everywhere", async () => {
    localStorage.setItem("locale", locale);
    fakeSupabase.addReadings("temperature_readings", fakeSupabase.signedIn().id, [
      { temperature: 37 },
    ]);
    const user = renderApp("/temperature");
    /** The chart: the drawing beside the slider that moves through it. */
    const chart = async () => within((await screen.findByRole("slider")).parentElement!);

    expect(await findReading("37.0 °C")).toBeVisible();
    const before = await openAdd(user, t.add);
    expect(before.getByLabelText(`${t.field} (°C)`)).toBeVisible();
    await user.click(before.getByRole("button", { name: t.close }));
    await panelIsClosed();
    expect((await chart()).getByText("°C")).toBeInTheDocument();
    expect((await chart()).getByText("37.5")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: t.settings }));
    await user.click(await screen.findByRole("radio", { name: "°F" }));
    await user.click(screen.getByRole("link", { name: t.page }));

    expect(await findReading("98.6 °F")).toBeVisible();
    expect(screen.queryByText(/°C/)).not.toBeInTheDocument();
    expect((await chart()).getByText("°F")).toBeInTheDocument();
    expect((await chart()).getByText("99.0")).toBeInTheDocument();
    const { text } = await exportedFile(user, t.export, t.csv);
    expect(text).toContain("(°F)");
    expect(text).toContain("98.6");

    const adding = await openAdd(user, t.add);
    await user.type(adding.getByLabelText(`${t.field} (°F)`), "100,4");
    await user.click(adding.getByRole("button", { name: t.save }));
    await panelIsClosed();
    expect(await findReading("100.4 °F")).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings").map((r) => r.temperature)).toContain(38);

    const editing = await openReading(user, "98.6 °F");
    expect(editing.getByLabelText(`${t.field} (°F)`)).toHaveValue("98.6");
  });
});
