import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/locales";
import type { TemperatureUnit } from "@/utils/measurementTypes";
import { canvas, exportedFile, pdfText } from "./support/exports";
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

const pdfCode = vi.hoisted(() => ({ isMissing: false }));
vi.mock("jspdf", async (importOriginal) => {
  const { jsPDF } = await importOriginal<typeof import("jspdf")>();
  return {
    get jsPDF() {
      if (pdfCode.isMissing) throw new Error("Loading chunk failed");
      return jsPDF;
    },
  };
});

beforeEach(() => {
  chart.breaks = false;
  pdfCode.isMissing = false;
});

const at = (day: number, hour: number, minute: number) =>
  new Date(2026, 5, day, hour, minute).toISOString();

const menu = {
  en: { button: "Export", csv: "Export as CSV", pdf: "Export as PDF", all: "All" },
  "pt-BR": { button: "Exportar", csv: "Exportar como CSV", pdf: "Exportar como PDF", all: "Tudo" },
};

const pages = {
  blood_pressure_readings: "/pressure",
  weight_readings: "/weight",
  temperature_readings: "/temperature",
} as const;

/** Opens the history of one measurement type. */
const openHistory = async (
  table: TableName,
  readings: Parameters<typeof fakeSupabase.addReadings>[2],
  { locale = "en", unit = "C" }: { locale?: Locale; unit?: TemperatureUnit } = {},
) => {
  localStorage.setItem("locale", locale);
  localStorage.setItem("temperatureUnit", unit);
  fakeSupabase.addReadings(table, fakeSupabase.signedIn().id, readings);
  const user = renderApp(pages[table]);
  await user.click(await screen.findByRole("radio", { name: menu[locale].all }));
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
    file: "temperature-history-all-data",
    rows: [
      "Date,Time,Temperature (°C),Category,Notes",
      "2026-06-02,21:30,38.1,Fever,Após café",
      "2026-06-01,08:05,37.3,Low-grade Fever,",
    ],
  },
  {
    locale: "pt-BR",
    table: "temperature_readings",
    readings: temperature,
    file: "historico-de-temperatura-todos-os-dados",
    rows: [
      "Data,Hora,Temperatura (°C),Categoria,Observações",
      "2026-06-02,21:30,38.1,Febre,Após café",
      "2026-06-01,08:05,37.3,Febre Baixa,",
    ],
  },
] as const;

describe.each(cases)("$table export ($locale)", ({ locale, table, readings, file, rows }) => {
  it("gives the readings as CSV, as shown and in the chosen language", async () => {
    const user = await openHistory(table, [...readings], { locale });

    const { name, text } = await exportedFile(user, menu[locale].button, menu[locale].csv);

    expect(text.split("\n")).toEqual(rows);
    expect(name).toMatch(new RegExp(`^${file}-\\d{4}-\\d{2}-\\d{2}\\.csv$`));
  });

  it.each(["drawn", "captured"])("says so if the chart can't be %s, and leaves nothing behind", async (step) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // Capturing always fails here, because jsdom has no canvas.
    chart.breaks = step === "drawn";
    const user = await openHistory(table, [...readings], { locale });
    const page = () => [...document.body.children];
    const before = page();

    await user.click(screen.getByRole("button", { name: menu[locale].button }));
    await user.click(screen.getByRole("button", { name: menu[locale].pdf }));

    const message = locale === "en" ? "Failed to export PDF" : "Falha ao exportar PDF";
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(page()).toEqual(before);
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("button", { name: menu[locale].button })).toBeEnabled();
  });
});

const daysAgo = (days: number, hour = 8) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour).toISOString();
};

/** The texts of a drawn chart, and its dotted lines. */
const textsOf = (chart: SVGSVGElement) =>
  [...chart.querySelectorAll("text")].map(({ textContent }) => textContent);
const dottedOf = (chart: SVGSVGElement) =>
  [...chart.querySelectorAll("path[stroke-dasharray]")]
    .map((path) => path.getAttribute("d"))
    .filter(Boolean);

describe("exported PDF", () => {
  it("draws gaps dotted and says why, and tells the lines apart without colour", async () => {
    const charts = canvas();
    const user = await openHistory("blood_pressure_readings", [
      { systolic_pressure: 118, diastolic_pressure: 76, recorded_at: daysAgo(20) },
      { systolic_pressure: 121, diastolic_pressure: 78, recorded_at: daysAgo(1) },
      { systolic_pressure: 125, diastolic_pressure: 80, recorded_at: daysAgo(0, 0) },
    ]);
    await exportedFile(user, "Export", "Export as PDF");

    expect(charts).toHaveLength(1);
    // One gap in each of the two lines.
    expect(dottedOf(charts[0])).toHaveLength(2);
    expect(textsOf(charts[0])).toEqual(
      expect.arrayContaining(["mmHg", "Systolic", "Diastolic", "Dotted lines cross days without readings."]),
    );
  });

  it("has no dotted lines or note without gaps", async () => {
    const charts = canvas();
    const user = await openHistory(
      "weight_readings",
      [
        { weight: 70, recorded_at: daysAgo(1) },
        { weight: 71, recorded_at: daysAgo(0, 0) },
      ],
      { locale: "pt-BR" },
    );
    await exportedFile(user, "Exportar", "Exportar como PDF");

    expect(dottedOf(charts[0])).toEqual([]);
    expect(textsOf(charts[0])).toEqual(expect.arrayContaining(["kg", "Peso"]));
    expect(textsOf(charts[0]).join()).not.toContain("pontilhadas");
  });

  it("uses the chosen temperature unit in the chart and the table", async () => {
    const charts = canvas();
    const user = await openHistory(
      "temperature_readings",
      [
        { temperature: 37, recorded_at: daysAgo(1) },
        { temperature: 38.05, recorded_at: daysAgo(0, 0) },
      ],
      { unit: "F" },
    );
    const { file } = await exportedFile(user, "Export", "Export as PDF");

    expect(textsOf(charts[0])).toEqual(expect.arrayContaining(["°F", "99.0", "100.0"]));
    expect(textsOf(charts[0])).not.toContain("37");
    expect(await pdfText(file)).toEqual(expect.arrayContaining(["98.6", "100.5"]));
  });

  it("brings its own colours, whatever the theme", async () => {
    const charts = canvas();
    const user = await openHistory("weight_readings", [{ weight: 70, recorded_at: daysAgo(1) }]);
    await exportedFile(user, "Export", "Export as PDF");
    const colours = [...charts[0].querySelectorAll("*")].flatMap((element) =>
      ["fill", "stroke", "class"].map((name) => element.getAttribute(name)),
    );
    expect(colours).toContain("#fff");
    expect(colours.filter((colour) => colour && !/^(none|#|hsl\(\d)/.test(colour))).toEqual([]);
  });
});

it("says so if the code for PDFs doesn't load, and works when tried again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  canvas();
  const user = await openHistory("weight_readings", weight);
  pdfCode.isMissing = true;
  await user.click(screen.getByRole("button", { name: "Export" }));
  await user.click(screen.getByRole("button", { name: "Export as PDF" }));
  expect(await screen.findByText("Failed to export PDF")).toBeInTheDocument();

  pdfCode.isMissing = false;
  const { name } = await exportedFile(user, "Export", "Export as PDF");
  expect(name).toMatch(/\.pdf$/);
});

describe("the export menu", () => {
  const exportButton = () => screen.getByRole("button", { name: "Export" });
  const choice = (name: string) => screen.queryByRole("button", { name });

  it("works with the keyboard and gives the focus back", async () => {
    const user = await openHistory("weight_readings", weight);
    exportButton().focus();
    expect(exportButton()).toHaveAttribute("aria-expanded", "false");

    await user.keyboard("{Enter}");
    expect(exportButton()).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    expect(choice("Export as CSV")).toHaveFocus();
    await user.tab();
    expect(choice("Export as PDF")).toHaveFocus();
    await user.keyboard("{Escape}");

    expect(choice("Export as PDF")).not.toBeInTheDocument();
    expect(exportButton()).toHaveFocus();
  });

  it("closes when the focus moves on", async () => {
    const user = await openHistory("weight_readings", weight);
    await user.click(exportButton());
    await user.tab({ shift: true });
    expect(choice("Export as CSV")).not.toBeInTheDocument();
    expect(exportButton()).not.toHaveFocus();
  });

  it("keeps the focus and says that it is busy while exporting, and exports once", async () => {
    const charts = canvas();
    const user = await openHistory("weight_readings", weight);
    await user.click(exportButton());
    fireEvent.click(choice("Export as PDF")!);

    const busy = screen.getByRole("button", { name: "Exporting..." });
    expect(busy).toHaveFocus();
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Exporting...", { selector: "[role=status]" })).toBeInTheDocument();
    fireEvent.click(busy);
    expect(choice("Export as PDF")).not.toBeInTheDocument();

    await waitFor(() => expect(exportButton()).toHaveFocus());
    expect(charts).toHaveLength(1);
  });

  it("isn't available for a period without readings", async () => {
    const user = await openHistory("weight_readings", [{ weight: 70, recorded_at: daysAgo(40) }]);
    expect(exportButton()).toBeEnabled();
    await user.click(screen.getByRole("radio", { name: "30 days" }));
    expect(exportButton()).toBeDisabled();
  });

  it("makes a CSV within the tap, because Safari may block a later download", async () => {
    const user = await openHistory("weight_readings", weight);
    const saved = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    Object.assign(URL, { createObjectURL: () => "blob:1", revokeObjectURL: () => {} });
    await user.click(exportButton());
    fireEvent.click(choice("Export as CSV")!);
    expect(saved).toHaveBeenCalledTimes(1);
  });
});

describe("the readings in an export", () => {
  it.each(["CSV", "PDF"])("are all those of the period in %s, not only the ones revealed", async (as) => {
    canvas();
    const user = await openHistory(
      "weight_readings",
      Array.from({ length: 40 }, (_, day) => ({ weight: 60 + day, recorded_at: daysAgo(day, 0) })),
    );
    await user.click(screen.getByRole("radio", { name: "30 days" }));
    expect(screen.getByRole("button", { name: "Show more" })).toBeInTheDocument();

    const { file, text } = await exportedFile(user, "Export", `Export as ${as}`);

    const shown =
      as === "PDF"
        ? (await pdfText(file)).filter((cell) => /^\d\d\.00$/.test(cell))
        : text.split("\n").slice(1).map((row) => row.split(",")[2]);
    expect(shown).toEqual(Array.from({ length: 30 }, (_, day) => `${60 + day}.00`));
  });
});

describe("exported CSV", () => {
  it("uses the chosen temperature unit", async () => {
    const user = await openHistory("temperature_readings", temperature, { unit: "F" });
    const { text } = await exportedFile(user, "Export", "Export as CSV");

    expect(text.split("\n")).toEqual([
      "Date,Time,Temperature (°F),Category,Notes",
      "2026-06-02,21:30,100.5,Fever,Após café",
      "2026-06-01,08:05,99.1,Low-grade Fever,",
    ]);
  });

  it("holds only the chosen period, in the order shown", async () => {
    const user = await openHistory(
      "weight_readings",
      [
        { weight: 73, recorded_at: daysAgo(1) },
        { weight: 71, recorded_at: daysAgo(3) },
        { weight: 72, recorded_at: daysAgo(40) },
      ],
    );
    await user.click(screen.getByRole("radio", { name: "7 days" }));

    const { name, text } = await exportedFile(user, "Export", "Export as CSV");

    expect(name).toMatch(/^weight-history-last-7-days-/);
    expect(text.split("\n").slice(1).map((row) => row.split(",")[2])).toEqual(["73.00", "71.00"]);
  });

  it("opens with the right accents in Excel", async () => {
    const user = await openHistory("weight_readings", weight);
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
    );
    const { text } = await exportedFile(user, "Export", "Export as CSV");
    expect(text).toBe(`Date,Time,Weight (kg),Notes\n2026-06-01,08:05,70.00,${cell}`);
  });
});
