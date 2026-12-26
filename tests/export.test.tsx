import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/locales";
import { exportedFile } from "./support/exports";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";
import { renderApp } from "./support/renderApp";

const chart = vi.hoisted(() => ({ breaks: false }));
vi.mock("@/components/shared/ExportChart", async (importOriginal) => {
  const { ExportChart } = await importOriginal<typeof import("@/components/shared/ExportChart")>();
  return {
    ExportChart: (props: Parameters<typeof ExportChart>[0]) => {
      if (chart.breaks) throw new Error("The chart can't be drawn");
      return ExportChart(props);
    },
  };
});

beforeEach(() => {
  chart.breaks = false;
});

const at = (day: number, hour: number, minute: number) =>
  new Date(2026, 5, day, hour, minute).toISOString();

const menu = {
  en: { button: "Export", csv: "Export as CSV", pdf: "Export as PDF" },
  "pt-BR": { button: "Exportar", csv: "Exportar como CSV", pdf: "Exportar como PDF" },
};

/** Opens the history of one measurement type. */
const openHistory = async (
  table: TableName,
  readings: Parameters<typeof fakeSupabase.addReadings>[2],
  { locale = "en", tab }: { locale?: Locale; tab?: string } = {},
) => {
  localStorage.setItem("locale", locale);
  fakeSupabase.addReadings(table, fakeSupabase.signedIn().id, readings);
  const user = renderApp("/dashboard");
  if (tab) await user.click(await screen.findByRole("button", { name: tab }));
  await screen.findByRole("button", { name: menu[locale].button });
  return user;
};

const bloodPressure = [
  { systolic_pressure: 118, diastolic_pressure: 76, recorded_at: at(1, 8, 5), notes: null },
  { systolic_pressure: 185, diastolic_pressure: 95, recorded_at: at(2, 21, 30), notes: "Após café" },
];
const weight = [
  { weight: 72.5, recorded_at: at(1, 8, 5), notes: null },
  { weight: 71, recorded_at: at(2, 21, 30), notes: "Após café" },
];
const temperature = [
  { temperature: 37.28, recorded_at: at(1, 8, 5), notes: null },
  { temperature: 38.05, recorded_at: at(2, 21, 30), notes: "Após café" },
];

const cases = [
  {
    locale: "en",
    table: "blood_pressure_readings",
    readings: bloodPressure,
    tab: "Monitoring",
    file: "blood-pressure-history-all-data",
    rows: [
      "Date,Time,Systolic (mmHg),Diastolic (mmHg),Category,Notes",
      "2026-06-02,21:30,185,95,Crisis,Após café",
      "2026-06-01,08:05,118,76,Normal,",
    ],
  },
  {
    locale: "pt-BR",
    table: "blood_pressure_readings",
    readings: bloodPressure,
    tab: "Monitoramento",
    file: "historico-de-pressao-arterial-todos-os-dados",
    rows: [
      "Data,Hora,Sistólica (mmHg),Diastólica (mmHg),Categoria,Observações",
      "2026-06-02,21:30,185,95,Crise,Após café",
      "2026-06-01,08:05,118,76,Normal,",
    ],
  },
  {
    locale: "en",
    table: "weight_readings",
    readings: weight,
    tab: "Weight",
    file: "weight-history-all-data",
    rows: [
      "Date,Time,Weight (kg),Notes",
      "2026-06-02,21:30,71.00,Após café",
      "2026-06-01,08:05,72.50,",
    ],
  },
  {
    locale: "pt-BR",
    table: "weight_readings",
    readings: weight,
    tab: "Peso",
    file: "historico-de-peso-todos-os-dados",
    rows: [
      "Data,Hora,Peso (kg),Observações",
      "2026-06-02,21:30,71.00,Após café",
      "2026-06-01,08:05,72.50,",
    ],
  },
  {
    locale: "en",
    table: "temperature_readings",
    readings: temperature,
    tab: "Temperature",
    file: "temperature-history-all-data",
    rows: [
      "Date,Time,Temperature (°F),Category,Notes",
      "2026-06-02,21:30,100.5,Fever,Após café",
      "2026-06-01,08:05,99.1,Low-grade Fever,",
    ],
  },
  {
    locale: "pt-BR",
    table: "temperature_readings",
    readings: temperature,
    tab: "Temperatura",
    file: "historico-de-temperatura-todos-os-dados",
    rows: [
      "Data,Hora,Temperatura (°C),Categoria,Observações",
      "2026-06-02,21:30,38.1,Febre,Após café",
      "2026-06-01,08:05,37.3,Febre Baixa,",
    ],
  },
] as const;

describe.each(cases)("$table export ($locale)", ({ locale, table, readings, tab, file, rows }) => {
  it("gives the readings as CSV, as shown and in the chosen language", async () => {
    const user = await openHistory(table, [...readings], { locale, tab });

    const { name, text } = await exportedFile(user, menu[locale].button, menu[locale].csv);

    expect(text.split("\n")).toEqual(rows);
    expect(name).toMatch(new RegExp(`^${file}-\\d{4}-\\d{2}-\\d{2}\\.csv$`));
  });

  it.each(["drawn", "captured"])("says so if the chart can't be %s, and leaves nothing behind", async (step) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // Capturing always fails here, because jsdom has no canvas.
    chart.breaks = step === "drawn";
    const user = await openHistory(table, [...readings], { locale, tab });
    // Recharts keeps one hidden element for measuring text, shared by all its charts.
    const page = () =>
      [...document.body.children].filter(({ id }) => id !== "recharts_measurement_span");
    const before = page();

    await user.click(screen.getByRole("button", { name: menu[locale].button }));
    const click = user.click(screen.getByRole("button", { name: menu[locale].pdf }));
    // In tests, React also throws a drawing error out of the click that caused it.
    if (chart.breaks) await expect(click).rejects.toThrow("The chart can't be drawn");
    else await click;

    const message = locale === "en" ? "Failed to export PDF" : "Falha ao exportar PDF";
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(page()).toEqual(before);
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("button", { name: menu[locale].button })).toBeEnabled();
  });
});

describe("exported CSV", () => {
  it("uses the temperature unit chosen on the screen", async () => {
    const user = await openHistory("temperature_readings", temperature, { tab: "Temperature" });
    await user.click(screen.getAllByRole("button", { name: "°C" }).at(-1)!);
    expect(await screen.findByRole("cell", { name: "37.3 °C" })).toBeVisible();

    const { text } = await exportedFile(user, "Export", "Export as CSV");

    expect(text.split("\n")).toEqual([
      "Date,Time,Temperature (°C),Category,Notes",
      "2026-06-02,21:30,38.1,Fever,Após café",
      "2026-06-01,08:05,37.3,Low-grade Fever,",
    ]);
  });

  it("holds only the chosen period, in the order shown", async () => {
    const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const user = await openHistory(
      "weight_readings",
      [
        { weight: 73, recorded_at: daysAgo(1) },
        { weight: 71, recorded_at: daysAgo(3) },
        { weight: 72, recorded_at: daysAgo(40) },
      ],
      { tab: "Weight" },
    );
    await user.click(screen.getAllByRole("button", { name: "Last Week" }).at(-1)!);
    await user.click(within(screen.getByRole("table")).getByText(/^Weight/));

    const { name, text } = await exportedFile(user, "Export", "Export as CSV");

    expect(name).toMatch(/^weight-history-last-week-/);
    expect(text.split("\n").slice(1).map((row) => row.split(",")[2])).toEqual(["71.00", "73.00"]);
  });

  it("opens with the right accents in Excel", async () => {
    const user = await openHistory("weight_readings", weight, { tab: "Weight" });
    const { file } = await exportedFile(user, "Export", "Export as CSV");
    // Excel reads a file as UTF-8 only if it starts with this mark.
    expect([...new Uint8Array(await file.arrayBuffer())].slice(0, 3)).toEqual([0xef, 0xbb, 0xbf]);
  });

  it.each([
    ["before, after", '"before, after"'],
    ['felt "fine"', '"felt ""fine"""'],
    ["line one\nline two", '"line one\nline two"'],
    ["line one\rline two", '"line one\rline two"'],
    ["one; two", '"one; two"'],
    ["=1+1", "'=1+1"],
    ["+55 11", "'+55 11"],
    ["-2 kg", "'-2 kg"],
    ["@home", "'@home"],
    ["  =1+1", "'  =1+1"],
    ["\t=1+1", "\"'\t=1+1\""],
    ['=HYPERLINK("http://x.test","a")', '"\'=HYPERLINK(""http://x.test"",""a"")"'],
    ["fine = good", "fine = good"],
  ])("keeps the note %j in one harmless cell", async (note, cell) => {
    const user = await openHistory(
      "weight_readings",
      [{ weight: 70, recorded_at: at(1, 8, 5), notes: note }],
      { tab: "Weight" },
    );
    const { text } = await exportedFile(user, "Export", "Export as CSV");
    expect(text).toBe(`Date,Time,Weight (kg),Notes\n2026-06-01,08:05,70.00,${cell}`);
  });
});
