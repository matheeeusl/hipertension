import { format } from "date-fns";
import { ExportChart } from "@/components/shared/ExportChart";
import type { Reading } from "@/interfaces/Reading";
import { translations, type Locale } from "@/locales";
import type { Translations } from "@/locales/en";
import { captureChart } from "./captureChart";
import {
  bloodPressureCategory,
  temperatureCategory,
  toFieldText,
  unitLabel,
  type MeasurementType,
  type TemperatureUnit,
  type ValueField,
} from "./measurementTypes";
import type { Period } from "./readingHistory";

/**
 * Downloads readings as a file, in one language and with the numbers shown on
 * the screen. Everything about the files is decided here: callers only say what
 * to export.
 */

export type ExportFormat = "csv" | "pdf";

export interface ReadingExport<T extends MeasurementType = MeasurementType> {
  type: T;
  /** The readings of the period, in the order to list them. */
  readings: Reading<T>[];
  /** Names the period and sets the dates of the chart. It doesn't filter the readings. */
  period: Period;
  /** Only matters for temperature. */
  unit?: TemperatureUnit;
  locale: Locale;
}

/** The code that writes PDFs is large, so it isn't part of the page. */
const loadPDF = () => import("jspdf");

/**
 * Starts loading what a PDF needs, before anyone asks for one. A failure here
 * doesn't matter: exporting tries again.
 */
export const prepareExport = () => {
  loadPDF().catch(() => {});
};

/**
 * Rejects if the file can't be made. Nothing is left on the page either way.
 *
 * Safari may ignore a download that starts too long after the tap that asked for
 * it. So a CSV is made at once, without waiting for anything, and a PDF waits as
 * little as possible: see `prepareExport`.
 */
export const exportReadings = async <T extends MeasurementType>(
  as: ExportFormat,
  request: ReadingExport<T>,
): Promise<void> => {
  const t = translations[request.locale];
  const title = `${titles[request.type](t)} — ${t.graph.filters[request.period]}`;
  const file = as === "csv" ? toCSV(request, t) : await toPDF(request, title, t);
  download(file, `${slug(title)}-${format(new Date(), "yyyy-MM-dd")}.${as}`);
};

const titles: Record<MeasurementType, (t: Translations) => string> = {
  bloodPressure: (t) => t.bloodPressure.historyTitle,
  weight: (t) => t.weight.historyTitle,
  temperature: (t) => t.temperature.historyTitle,
};

interface Column<T extends MeasurementType> {
  header: string;
  text: (reading: Reading<T>) => string;
  /** Millimetres in the PDF. */
  width: number;
}

type ValueColumns = {
  [T in MeasurementType]: (t: Translations, unit?: TemperatureUnit) => Column<T>[];
};

const withUnit = (name: string, field: ValueField, unit?: TemperatureUnit) =>
  `${name} (${unitLabel(field, unit)})`;

/** The columns that differ between measurement types: values and category. */
const valueColumns: ValueColumns = {
  bloodPressure: (t) => [
    {
      header: withUnit(t.bloodPressure.columns.systolic, "systolic_pressure"),
      text: (r) => toFieldText("systolic_pressure", r.systolic_pressure),
      width: 28,
    },
    {
      header: withUnit(t.bloodPressure.columns.diastolic, "diastolic_pressure"),
      text: (r) => toFieldText("diastolic_pressure", r.diastolic_pressure),
      width: 29,
    },
    {
      header: t.bloodPressure.columns.category,
      text: (r) =>
        t.bloodPressure.categories[bloodPressureCategory(r.systolic_pressure, r.diastolic_pressure)],
      width: 26,
    },
  ],
  weight: (t) => [
    {
      header: withUnit(t.weight.columns.weight, "weight"),
      text: (r) => toFieldText("weight", r.weight),
      width: 28,
    },
  ],
  temperature: (t, unit) => [
    {
      header: withUnit(t.temperature.columns.temperature, "temperature", unit),
      text: (r) => toFieldText("temperature", r.temperature, unit),
      width: 30,
    },
    {
      header: t.temperature.columns.category,
      text: (r) => t.temperature.categories[temperatureCategory(r.temperature)],
      width: 32,
    },
  ],
};

/** The columns of a file, for every measurement type. */
const columnsFor = <T extends MeasurementType>(
  { type, unit }: ReadingExport<T>,
  t: Translations,
  dateFormat: string,
): Column<T>[] => [
  { header: t.graph.dateLabel, text: (r) => format(new Date(r.recorded_at), dateFormat), width: 24 },
  { header: t.export.time, text: (r) => format(new Date(r.recorded_at), "HH:mm"), width: 14 },
  ...valueColumns[type](t, unit),
  { header: t.export.notes, text: (r) => r.notes ?? "", width: 0 },
];

/** Makes Excel read the file as UTF-8, so accents survive. */
const BYTE_ORDER_MARK = "\uFEFF";

/** Text that a spreadsheet would run as a formula. */
const FORMULA = /^\s*[=+\-@＝＋－＠]/;

const csvCell = (text: string): string => {
  const safe = FORMULA.test(text) ? `'${text}` : text;
  return /[",;\t\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const toCSV = <T extends MeasurementType>(request: ReadingExport<T>, t: Translations): Blob => {
  // Dates sort and calculate in any spreadsheet when written this way.
  const columns = columnsFor(request, t, "yyyy-MM-dd");
  const rows = [
    columns.map(({ header }) => header),
    ...request.readings.map((reading) => columns.map(({ text }) => text(reading))),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  return new Blob([BYTE_ORDER_MARK, csv], { type: "text/csv;charset=utf-8" });
};

/** Millimetres on an A4 page. */
const PAGE = { left: 15, right: 195, top: 20, bottom: 277, footer: 287 };
const PAGE_WIDTH = PAGE.right - PAGE.left;
const LINE_HEIGHT = 3.6;
const ROW_GAP = 2.4;

const toPDF = async <T extends MeasurementType>(
  request: ReadingExport<T>,
  title: string,
  t: Translations,
): Promise<Blob> => {
  const { jsPDF } = await loadPDF();
  const chart = await captureChart(<ExportChart {...request} />);

  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  let y = PAGE.top;

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(30);
  doc.text(title, PAGE.left, y);
  y += 7;

  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(80);
  doc.text(`${t.export.exportedOn}: ${format(new Date(), t.export.dateFormat)}`, PAGE.left, y);
  y += 5;

  doc.setDrawColor(200).line(PAGE.left, y, PAGE.right, y);
  y += 8;

  const chartHeight = (PAGE_WIDTH * chart.height) / chart.width;
  doc.addImage(chart.png, "PNG", PAGE.left, y, PAGE_WIDTH, chartHeight);
  y += chartHeight + 8;

  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(30);
  doc.text(t.export.dataTable, PAGE.left, y);
  y += 6;

  const columns = columnsFor(request, t, t.export.dateFormat);
  const fixedWidth = columns.reduce((sum, { width }) => sum + width, 0);
  let x = PAGE.left;
  const cells = columns.map((column) => {
    // The notes get what the other columns leave.
    const cell = { ...column, x, width: column.width || PAGE_WIDTH - fixedWidth };
    x += cell.width;
    return cell;
  });

  const writeHeaders = () => {
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(80);
    cells.forEach(({ header, x }) => doc.text(header, x, y));
    doc.setDrawColor(180).line(PAGE.left, y + 1.5, PAGE.right, y + 1.5);
    y += 6;
    doc.setFont("helvetica", "normal").setTextColor(30);
  };

  writeHeaders();
  for (const reading of request.readings) {
    const lines = cells.map(({ text, width }): string[] =>
      doc.splitTextToSize(printable(text(reading)), width - 2),
    );
    const height = Math.max(...lines.map(({ length }) => length)) * LINE_HEIGHT;
    if (y + height > PAGE.bottom) {
      doc.addPage();
      y = PAGE.top;
      writeHeaders();
    }
    cells.forEach(({ x }, i) => {
      lines[i].forEach((line, n) => doc.text(line, x, y + n * LINE_HEIGHT));
    });
    y += height + ROW_GAP;
  }

  const pages = doc.getNumberOfPages();
  doc.setFontSize(8).setTextColor(80);
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.text(`${t.export.page} ${page} ${t.export.of} ${pages}`, PAGE.right, PAGE.footer, {
      align: "right",
    });
  }
  return doc.output("blob");
};

/**
 * The PDF's built-in font has only Western European characters. One character
 * outside it, such as an emoji, would make the whole line unreadable.
 */
const printable = (text: string): string =>
  text
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]+/g, "?");

const slug = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

/** Long enough for slow browsers to read the file. */
const DOWNLOAD_TIME = 40_000;

const download = (file: Blob, name: string) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_TIME);
};
