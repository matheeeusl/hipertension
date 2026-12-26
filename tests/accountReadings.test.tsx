import { act, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type TableName } from "./support/fakeSupabase";
import { findReading, queryReading } from "./support/history";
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
  save: string;
  /** What to type to add a reading, how the list shows it, and what is saved. */
  typed: [label: RegExp, text: string][];
  shown: string;
  saved: Record<string, number>;
  /** The same for changing the first value. */
  retyped: string;
  editedTo: string;
  edited: Record<string, number>;
  /** In Portuguese. */
  pt: { save: string; labels: RegExp[]; shown: string };
  messages: { add: string; edit: string };
  ptMessages: { add: string; edit: string };
}

const examples: Example[] = [
  {
    name: "blood pressure",
    table: "blood_pressure_readings",
    path: "/pressure",
    save: "Save Reading",
    typed: [
      [/^Systolic/, "118"],
      [/^Diastolic/, "76"],
    ],
    shown: "118/76 mmHg",
    saved: { systolic_pressure: 118, diastolic_pressure: 76 },
    retyped: "125",
    editedTo: "125/76 mmHg",
    edited: { systolic_pressure: 125, diastolic_pressure: 76 },
    pt: { save: "Salvar Medição", labels: [/sistólica/i, /diastólica/i], shown: "118/76 mmHg" },
    messages: { add: "Failed to save reading", edit: "Failed to update reading" },
    ptMessages: { add: "Falha ao salvar medição", edit: "Falha ao atualizar medição" },
  },
  {
    name: "weight",
    table: "weight_readings",
    path: "/weight",
    save: "Save",
    typed: [[/^Weight \(kg\)/, "70.5"]],
    shown: "70.50 kg",
    saved: { weight: 70.5 },
    retyped: "71.25",
    editedTo: "71.25 kg",
    edited: { weight: 71.25 },
    pt: { save: "Salvar", labels: [/^Peso \(kg\)/], shown: "70.50 kg" },
    messages: { add: "Failed to save weight", edit: "Failed to update reading" },
    ptMessages: { add: "Falha ao salvar peso", edit: "Falha ao atualizar medição" },
  },
  {
    name: "temperature",
    table: "temperature_readings",
    path: "/temperature",
    save: "Save",
    typed: [[/^Temperature/, "98.6"]],
    shown: "98.6 °F",
    saved: { temperature: 37 },
    retyped: "100.4",
    editedTo: "100.4 °F",
    edited: { temperature: 38 },
    pt: { save: "Salvar", labels: [/^Temperatura/], shown: "98.6 °F" },
    messages: { add: "Failed to save temperature", edit: "Failed to update reading" },
    ptMessages: { add: "Falha ao salvar temperatura", edit: "Falha ao atualizar medição" },
  },
];

describe.each(examples)("$name readings", (type) => {
  const open = () => renderApp(type.path);
  type User = ReturnType<typeof open>;

  const addOne = (values: Record<string, unknown> = {}) =>
    fakeSupabase.addReadings(type.table, userId, [{ ...type.saved, ...values }]);

  const openEdit = async (user: User, shown = type.shown, edit = "Edit") => {
    await user.click(await findReading(shown));
    await user.click(await screen.findByRole("button", { name: edit }));
    return within(screen.getByRole("dialog"));
  };

  const askToDelete = async (user: User) => {
    await user.click(await findReading(type.shown));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const question = within(await screen.findByRole("alertdialog"));
    await user.click(question.getByRole("button", { name: "Delete" }));
  };

  /** The latest reading in the chart, as a screen reader says it. */
  const inChart = async () => (await screen.findByRole("slider")).getAttribute("aria-valuetext");

  it("adds a reading, dated now, to the list and the chart", async () => {
    const before = Date.now();
    const user = open();

    for (const [label, text] of type.typed) await user.type(await screen.findByLabelText(label), text);
    await user.click(screen.getByRole("button", { name: type.save }));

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
    const dialog = await openEdit(user);

    const field = dialog.getByLabelText(type.typed[0][0]);
    await user.clear(field);
    await user.type(field, type.retyped);
    await user.click(dialog.getByRole("button", { name: type.save }));

    expect(await dialog.findByRole("button", { name: "Edit" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(await findReading(type.editedTo)).toBeVisible();
    expect(await inChart()).toMatch(new RegExp(`: ${type.editedTo}$`));
    expect(fakeSupabase.readings(type.table)).toMatchObject([
      { ...type.edited, recorded_at, notes: "at rest" },
    ]);
  });

  it("removes a note that is cleared", async () => {
    addOne({ notes: "at rest" });
    const user = open();
    const dialog = await openEdit(user);

    await user.clear(dialog.getByLabelText(/^Notes/));
    await user.click(dialog.getByRole("button", { name: type.save }));

    await waitFor(() => expect(fakeSupabase.readings(type.table)[0].notes).toBeNull());
    await waitFor(() => expect(screen.queryByText("at rest")).not.toBeInTheDocument());
  });

  it("deletes a reading from the list and the chart", async () => {
    addOne();
    const user = open();
    expect(await inChart()).toMatch(new RegExp(`: ${type.shown}$`));

    await askToDelete(user);

    await waitFor(() =>
      expect(queryReading(type.shown)).not.toBeInTheDocument(),
    );
    expect(await screen.findByText(/^No .* readings yet$/)).toBeVisible();
    expect(fakeSupabase.readings(type.table)).toEqual([]);
  });

  it("shows a saved reading at once, even if the list can't be loaded again", async () => {
    const user = open();
    await screen.findByText(/^No .* readings yet$/);
    const answer = fakeSupabase.hold(type.table, "select");
    fakeSupabase.fail(type.table, "select");

    for (const [label, text] of type.typed) await user.type(screen.getByLabelText(label), text);
    await user.click(screen.getByRole("button", { name: type.save }));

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
    expect(screen.getByLabelText(type.typed[0][0])).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await findReading(type.shown)).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps what was typed when a reading can't be added", async () => {
    fakeSupabase.fail(type.table, "insert");
    const user = open();

    for (const [label, text] of type.typed) await user.type(await screen.findByLabelText(label), text);
    await user.click(screen.getByRole("button", { name: type.save }));

    expect(await screen.findByText(type.messages.add)).toBeInTheDocument();
    for (const [label, text] of type.typed) expect(screen.getByLabelText(label)).toHaveValue(text);
    expect(fakeSupabase.readings(type.table)).toEqual([]);
  });

  it("keeps the form open when a reading can't be edited", async () => {
    addOne();
    fakeSupabase.fail(type.table, "update");
    const user = open();
    const dialog = await openEdit(user);

    await user.type(dialog.getByLabelText(/^Notes/), "at rest");
    await user.click(dialog.getByRole("button", { name: type.save }));

    expect(await screen.findByText(type.messages.edit)).toBeInTheDocument();
    expect(dialog.getByLabelText(/^Notes/)).toHaveValue("at rest");
  });

  it("keeps a reading that can't be deleted", async () => {
    addOne();
    fakeSupabase.fail(type.table, "delete");
    const user = open();

    await askToDelete(user);

    expect(await screen.findByText("Failed to delete reading")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(await findReading(type.shown)).toBeVisible();
  });

  it("reports failures only in Portuguese when that is the language", async () => {
    localStorage.setItem("locale", "pt-BR");
    addOne();
    fakeSupabase.fail(type.table, "insert");
    fakeSupabase.fail(type.table, "update");
    const user = open();

    for (const [index, label] of type.pt.labels.entries()) {
      await user.type(await screen.findByLabelText(label), type.typed[index][1]);
    }
    await user.click(screen.getByRole("button", { name: type.pt.save }));
    expect(await screen.findByText(type.ptMessages.add)).toBeInTheDocument();

    const dialog = await openEdit(user, type.pt.shown, "Editar");
    await user.click(dialog.getByRole("button", { name: type.pt.save }));
    expect(await screen.findByText(type.ptMessages.edit)).toBeInTheDocument();
    expect(screen.queryByText(/failed|could not/i)).not.toBeInTheDocument();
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
