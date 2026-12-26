import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { exportedFile } from "./support/exports";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading, history, queryReading } from "./support/history";
import { fill, openAdd, openReading, panelIsClosed } from "./support/panel";
import { renderApp } from "./support/renderApp";

type User = ReturnType<typeof renderApp>;

const TABLE = "blood_pressure_readings";
const NOTICE = "Readings you add here are kept only in this browser tab. If you close it, they're lost.";

const record = async (user: User, systolic: number, diastolic: number, notes?: string) => {
  const panel = await openAdd(user);
  await user.type(panel.getByLabelText(/^Systolic/), String(systolic));
  await user.type(panel.getByLabelText(/^Diastolic/), String(diastolic));
  if (notes) await user.type(panel.getByLabelText(/^Notes/), notes);
  await user.click(panel.getByRole("button", { name: "Save reading" }));
  await panelIsClosed();
};

afterEach(() => {
  vi.useRealTimers();
});

describe("a guest's blood pressure page", () => {
  it("says that readings are only in this tab, with and without any, and leads to signing in", async () => {
    const user = renderApp("/pressure");
    expect(await screen.findByText("No blood pressure readings yet")).toBeVisible();
    expect(screen.getByText(NOTICE)).toBeVisible();

    await record(user, 131, 82);
    expect(await findReading("131/82 mmHg")).toBeVisible();
    expect(screen.getByText(NOTICE)).toBeVisible();

    await user.click(screen.getByRole("link", { name: "Sign in to keep them" }));
    expect(await screen.findByLabelText("Email")).toBeVisible();
  });

  it("says so in Portuguese", async () => {
    localStorage.setItem("locale", "pt-BR");
    renderApp("/pressure");
    expect(
      await screen.findByText("As medições que você adiciona aqui ficam só nesta aba do navegador. Se você fechar a aba, elas serão perdidas."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Entre para guardá-las" })).toBeVisible();
  });

  it("doesn't say so to someone signed in", async () => {
    fakeSupabase.signedIn();
    renderApp("/pressure");
    expect(await screen.findByText("No blood pressure readings yet")).toBeVisible();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });

  it("shows the latest reading, the chart and the history of the tab's readings", async () => {
    const user = renderApp("/pressure");
    await record(user, 125, 75);
    await record(user, 150, 45, "after coffee");

    const latest = within(await screen.findByRole("region", { name: "Latest reading" }));
    expect(latest.getByText("150/45")).toBeVisible();
    expect(latest.getByText("Stage 2")).toBeVisible();
    expect(latest.getByText(/25 mmHg above your 30-day average/)).toBeVisible();
    expect(await findReading("125/75 mmHg")).toBeVisible();
    expect(await findReading("150/45 mmHg")).toHaveTextContent("after coffee");
    expect(history().getByRole("slider", { name: /^Blood pressure/ })).toHaveAttribute(
      "aria-valuetext",
      expect.stringContaining("150/45 mmHg"),
    );
  });

  it("exports the tab's readings", async () => {
    const user = renderApp("/pressure");
    await record(user, 131, 82, "after coffee");
    await findReading("131/82 mmHg");
    const { text } = await exportedFile(user, "Export", "Export as CSV");
    expect(text).toMatch(/131,82,.*after coffee/);
  });

  it("reaches every reading, and deletes one only after confirming", { timeout: 30_000 }, async () => {
    const user = renderApp("/pressure");
    for (let systolic = 101; systolic <= 116; systolic++) await record(user, systolic, 70);
    await findReading("116/70 mmHg");
    await user.click(history().getByRole("button", { name: "Show more" }));

    for (let systolic = 101; systolic <= 116; systolic++) {
      expect(queryReading(`${systolic}/70 mmHg`)).toBeVisible();
    }

    const askToDelete = async () => {
      const panel = await openReading(user, "101/70 mmHg");
      await user.click(panel.getByRole("button", { name: "Delete reading" }));
      return within(await screen.findByRole("alertdialog", { name: "Delete this reading?" }));
    };
    await user.click((await askToDelete()).getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    await panelIsClosed();
    expect(await findReading("101/70 mmHg")).toBeVisible();

    await user.click((await askToDelete()).getByRole("button", { name: "Delete" }));
    await panelIsClosed();
    await waitFor(() => expect(queryReading("101/70 mmHg")).not.toBeInTheDocument());
    expect(queryReading("102/70 mmHg")).toBeVisible();

    // Gone for good, not only from the screen.
    cleanup();
    const reloaded = renderApp("/pressure");
    await reloaded.click(await screen.findByRole("button", { name: "Show more" }));
    expect(queryReading("102/70 mmHg")).toBeVisible();
    expect(queryReading("101/70 mmHg")).not.toBeInTheDocument();
  });

  it("reaches a reading older than the period shown at first", async () => {
    const user = renderApp("/pressure");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText(/^Systolic/), "131");
    await user.type(panel.getByLabelText(/^Diastolic/), "82");
    await fill(user, panel.getByLabelText("Date and time"), "2020-01-15T08:30");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    await user.click(await screen.findByRole("button", { name: "Show all readings" }));
    expect(await findReading("131/82 mmHg")).toBeVisible();
  });
});

describe("with browser storage blocked", () => {
  it.each(["en", "pt-BR"] as const)(
    "a guest's reading fails visibly, and what was typed stays (%s)",
    async (locale) => {
      localStorage.setItem("locale", locale);
      const blocked = () => {
        throw new DOMException("Blocked", "SecurityError");
      };
      vi.spyOn(window, "sessionStorage", "get").mockImplementation(blocked);
      const user = renderApp("/pressure");
      const pt = locale === "pt-BR";
      const panel = await openAdd(user, pt ? "Adicionar medição" : "Add a reading");
      const systolic = panel.getByLabelText(pt ? /^Sistólica/ : /^Systolic/);
      const diastolic = panel.getByLabelText(pt ? /^Diastólica/ : /^Diastolic/);
      const notes = panel.getByLabelText(pt ? /^Observações/ : /^Notes/);
      await user.type(systolic, "131");
      await user.type(diastolic, "82");
      await user.type(notes, "after coffee");
      const save = panel.getByRole("button", { name: pt ? "Salvar medição" : "Save reading" });
      await user.click(save);

      const message = pt ? "Não foi possível salvar nesta aba" : "This couldn't be saved in this tab";
      expect(await panel.findByRole("alert")).toHaveTextContent(message);
      expect(systolic).toHaveValue("131");
      expect(diastolic).toHaveValue("82");
      expect(notes).toHaveValue("after coffee");
      expect(screen.queryByText(pt ? "Medição adicionada" : "Reading added")).not.toBeInTheDocument();

      // Once storage is allowed, the same panel saves it, once.
      vi.mocked(Object.getOwnPropertyDescriptor(window, "sessionStorage")!.get!).mockRestore();
      await user.click(save);
      await panelIsClosed();
      expect(await screen.findAllByRole("button", { name: /131\/82 mmHg/ })).toHaveLength(1);
      expect(fakeSupabase.readings(TABLE)).toEqual([]);
    },
  );
});
