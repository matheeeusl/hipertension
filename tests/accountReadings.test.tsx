import { act, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";
import { findReading, queryReading } from "./support/history";
import { fill, openAdd, openReading, panelIsClosed } from "./support/panel";
import { renderApp } from "./support/renderApp";

let userId: string;

beforeEach(() => {
  userId = fakeSupabase.signedIn().id;
  localStorage.setItem("temperatureUnit", "F");
  // Failures are also logged for developers.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

interface Example {
  name: string;
  table: TableName;
  path: "/pressure" | "/weight" | "/temperature";
  /** What to type to add a reading, how the list shows it, and what is saved. */
  typed: [label: RegExp, text: string][];
  shown: string;
  saved: Record<string, number>;
  /** The same for changing the first value. */
  retyped: string;
  editedTo: string;
  edited: Record<string, number>;
  /** In Portuguese. */
  pt: { labels: RegExp[]; shown: string };
}

const examples: Example[] = [
  {
    name: "blood pressure",
    table: "blood_pressure_readings",
    path: "/pressure",
    typed: [
      [/^Systolic/, "118"],
      [/^Diastolic/, "76"],
    ],
    shown: "118/76 mmHg",
    saved: { systolic_pressure: 118, diastolic_pressure: 76 },
    retyped: "125",
    editedTo: "125/76 mmHg",
    edited: { systolic_pressure: 125, diastolic_pressure: 76 },
    pt: { labels: [/sistólica/i, /diastólica/i], shown: "118/76 mmHg" },
  },
  {
    name: "weight",
    table: "weight_readings",
    path: "/weight",
    typed: [[/^Weight \(kg\)/, "70.5"]],
    shown: "70.50 kg",
    saved: { weight: 70.5 },
    retyped: "71.25",
    editedTo: "71.25 kg",
    edited: { weight: 71.25 },
    pt: { labels: [/^Peso \(kg\)/], shown: "70.50 kg" },
  },
  {
    name: "temperature",
    table: "temperature_readings",
    path: "/temperature",
    typed: [[/^Temperature/, "98.6"]],
    shown: "98.6 °F",
    saved: { temperature: 37 },
    retyped: "100.4",
    editedTo: "100.4 °F",
    edited: { temperature: 38 },
    pt: { labels: [/^Temperatura/], shown: "98.6 °F" },
  },
];

describe.each(examples)("$name readings", (type) => {
  const open = () => renderApp(type.path);
  type User = ReturnType<typeof open>;

  const addOne = (values: Record<string, unknown> = {}) =>
    fakeSupabase.addReadings(type.table, userId, [{ ...type.saved, ...values }]);

  const addWithPanel = async (user: User) => {
    const panel = await openAdd(user);
    for (const [label, text] of type.typed) await user.type(panel.getByLabelText(label), text);
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    return panel;
  };

  const askToDelete = async (user: User) => {
    const panel = await openReading(user, type.shown);
    await user.click(panel.getByRole("button", { name: "Delete reading" }));
    const question = within(await screen.findByRole("alertdialog"));
    await user.click(question.getByRole("button", { name: "Delete" }));
    return panel;
  };

  /** The latest reading in the chart, as a screen reader says it. */
  const inChart = async () => (await screen.findByRole("slider")).getAttribute("aria-valuetext");

  it("adds a reading, dated now, to the list and the chart", async () => {
    const before = Date.now();
    const user = open();

    await addWithPanel(user);

    await panelIsClosed();
    expect(await screen.findByText("Reading added")).toBeInTheDocument();
    expect(await findReading(type.shown)).toBeVisible();
    expect(await inChart()).toMatch(new RegExp(`: ${type.shown}$`));
    const [saved, ...others] = fakeSupabase.readings(type.table);
    expect(others).toEqual([]);
    expect(saved).toMatchObject({ ...type.saved, user_id: userId, notes: null });
    expect(Date.parse(saved.recorded_at)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(saved.recorded_at)).toBeLessThanOrEqual(Date.now());
  });

  it("edits a value and leaves the time and notes alone", async () => {
    const recorded_at = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    addOne({ recorded_at, notes: "at rest" });
    const user = open();
    const panel = await openReading(user, type.shown);

    await fill(user, panel.getByLabelText(type.typed[0][0]), type.retyped);
    await user.click(panel.getByRole("button", { name: "Save changes" }));

    await panelIsClosed();
    expect(await findReading(type.editedTo)).toBeVisible();
    expect(await inChart()).toMatch(new RegExp(`: ${type.editedTo}$`));
    expect(fakeSupabase.readings(type.table)).toMatchObject([
      { ...type.edited, recorded_at, notes: "at rest" },
    ]);
  });

  it("removes a note that is cleared", async () => {
    addOne({ notes: "at rest" });
    const user = open();
    const panel = await openReading(user, type.shown);

    await user.clear(panel.getByLabelText(/^Notes/));
    await user.click(panel.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(fakeSupabase.readings(type.table)[0].notes).toBeNull());
    await waitFor(() => expect(screen.queryByText("at rest")).not.toBeInTheDocument());
  });

  it("closes without saving anything when nothing was changed", async () => {
    addOne({ notes: "at rest" });
    fakeSupabase.fail(type.table, "update");
    const user = open();
    const panel = await openReading(user, type.shown);
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await panelIsClosed();
  });

  it("deletes a reading from the list and the chart", async () => {
    addOne();
    const user = open();
    expect(await inChart()).toMatch(new RegExp(`: ${type.shown}$`));

    await askToDelete(user);

    await panelIsClosed();
    await waitFor(() => expect(queryReading(type.shown)).not.toBeInTheDocument());
    expect(await screen.findByText(/^No .* readings yet$/)).toBeVisible();
    expect(fakeSupabase.readings(type.table)).toEqual([]);
  });

  it("keeps a reading when the question is answered with Cancel", async () => {
    addOne();
    const user = open();
    const panel = await openReading(user, type.shown);
    await user.click(panel.getByRole("button", { name: "Delete reading" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(panel.getByRole("button", { name: "Save changes" })).toBeVisible();
    expect(fakeSupabase.readings(type.table)).toHaveLength(1);
  });

  it("shows a saved reading at once, even if the list can't be loaded again", async () => {
    const user = open();
    await screen.findByText(/^No .* readings yet$/);
    const answer = fakeSupabase.hold(type.table, "select");
    fakeSupabase.fail(type.table, "select");

    await addWithPanel(user);

    expect(await findReading(type.shown)).toBeVisible();
    await act(async () => answer());
    expect(queryReading(type.shown)).toBeVisible();
    expect(screen.queryByText("Error loading readings")).not.toBeInTheDocument();
  });

  it("says so when readings can't be loaded, and loads them with Try again", async () => {
    addOne();
    fakeSupabase.failNext(type.table, "select");
    const user = open();

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't connect");
    // Rather than claiming there is nothing to show.
    expect(screen.queryByText(/^No /)).not.toBeInTheDocument();
    // Recording stays possible.
    expect((await openAdd(user)).getByLabelText(type.typed[0][0])).toBeVisible();
    await user.keyboard("{Escape}");
    await panelIsClosed();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await findReading(type.shown)).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps what was typed when a reading can't be added", async () => {
    fakeSupabase.fail(type.table, "insert");
    const user = open();

    const panel = await addWithPanel(user);

    expect(await panel.findByRole("alert")).toHaveTextContent("couldn't confirm that this was saved");
    for (const [label, text] of type.typed) expect(panel.getByLabelText(label)).toHaveValue(text);
    expect(fakeSupabase.readings(type.table)).toEqual([]);
  });

  it("keeps the panel open when a reading can't be edited", async () => {
    addOne();
    fakeSupabase.fail(type.table, "update");
    const user = open();
    const panel = await openReading(user, type.shown);

    await user.type(panel.getByLabelText(/^Notes/), "at rest");
    await user.click(panel.getByRole("button", { name: "Save changes" }));

    expect(await panel.findByRole("alert")).toHaveTextContent("changes were saved");
    expect(panel.getByLabelText(/^Notes/)).toHaveValue("at rest");
  });

  it("keeps a reading that can't be deleted", async () => {
    addOne();
    fakeSupabase.fail(type.table, "delete");
    const user = open();

    const panel = await askToDelete(user);

    expect(await panel.findByRole("alert")).toHaveTextContent("this was deleted");
    await user.keyboard("{Escape}");
    await panelIsClosed();
    expect(await findReading(type.shown)).toBeVisible();
  });

  it("reports failures only in Portuguese when that is the language", async () => {
    localStorage.setItem("locale", "pt-BR");
    addOne();
    fakeSupabase.fail(type.table, "insert");
    fakeSupabase.fail(type.table, "update");
    const user = open();

    let panel = await openAdd(user, "Adicionar medição");
    for (const [index, label] of type.pt.labels.entries()) {
      await user.type(panel.getByLabelText(label), type.typed[index][1]);
    }
    await user.click(panel.getByRole("button", { name: "Salvar medição" }));
    expect(await panel.findByRole("alert")).toHaveTextContent("confirmar se a medição foi salva");
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "Descartar" }));
    await panelIsClosed();

    panel = await openReading(user, type.pt.shown);
    await user.type(panel.getByLabelText(/^Observações/), "em repouso");
    await user.click(panel.getByRole("button", { name: "Salvar alterações" }));
    expect(await panel.findByRole("alert")).toHaveTextContent("alterações foram salvas");
    expect(screen.queryByText(/confirm that|could not/i)).not.toBeInTheDocument();
  });

  it("never shows the previous person's readings to the next one", async () => {
    addOne();
    const next = fakeSupabase.addAccount("next@example.com");
    open();
    await findReading(type.shown);

    act(() => fakeSupabase.switchTo(next));

    // At once, not only when the next person's readings have loaded.
    expect(queryReading(type.shown)).not.toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(await screen.findByText(/^No .* readings yet$/)).toBeVisible();
  });
});
