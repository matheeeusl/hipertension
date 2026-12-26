import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportedFile } from "./support/exports";
import { fakeSupabase } from "./support/fakeSupabase";
import { renderApp } from "./support/renderApp";

const words = {
  en: { field: "Temperature", settings: "Settings", page: "Temp", edit: "Edit", save: "Save", export: "Export", csv: "Export as CSV" },
  "pt-BR": { field: "Temperatura", settings: "Configurações", page: "Temp.", edit: "Editar", save: "Salvar", export: "Exportar", csv: "Exportar como CSV" },
};

beforeEach(() => {
  // jsdom has no layout, and a chart without a size draws nothing.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
});

/** The numbers on the chart's temperature axis. */
const axis = () =>
  [...document.querySelectorAll(".recharts-yAxis .recharts-cartesian-axis-tick-value")].map((tick) =>
    Number(tick.textContent),
  );

describe.each(["en", "pt-BR"] as const)("the temperature unit (%s)", (locale) => {
  const t = words[locale];

  it("is °C until °F is chosen, then °F everywhere", async () => {
    localStorage.setItem("locale", locale);
    fakeSupabase.addReadings("temperature_readings", fakeSupabase.signedIn().id, [
      { temperature: 37 },
    ]);
    const user = renderApp("/temperature");
    const chart = () =>
      waitFor(() => {
        const element = document.querySelector<HTMLElement>(".recharts-wrapper");
        if (!element) throw new Error("No chart");
        return within(element);
      });

    expect(await screen.findByRole("cell", { name: "37.0 °C" })).toBeVisible();
    expect(screen.getByLabelText(`${t.field} (°C)`)).toBeVisible();
    expect((await chart()).getByText("°C")).toBeInTheDocument();
    expect(axis()).toContain(37.5);

    await user.click(screen.getByRole("link", { name: t.settings }));
    await user.click(await screen.findByRole("radio", { name: "°F" }));
    await user.click(screen.getByRole("link", { name: t.page }));

    const cell = await screen.findByRole("cell", { name: "98.6 °F" });
    expect(screen.queryByText(/°C/)).not.toBeInTheDocument();
    expect((await chart()).getByText("°F")).toBeInTheDocument();
    expect(axis()).toContain(99.1);
    const { text } = await exportedFile(user, t.export, t.csv);
    expect(text).toContain("(°F)");
    expect(text).toContain("98.6");

    await user.type(screen.getByLabelText(`${t.field} (°F)`), "100,4");
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(await screen.findByRole("cell", { name: "100.4 °F" })).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings").map((r) => r.temperature)).toContain(38);

    await user.click(cell);
    await user.click(await screen.findByRole("button", { name: t.edit }));
    expect(within(screen.getByRole("dialog")).getByLabelText(`${t.field} (°F)`)).toHaveValue("98.6");
  });
});
