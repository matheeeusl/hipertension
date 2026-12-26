import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading, queryReading } from "./support/history";
import { fill, openAdd, openReading, panelIsClosed } from "./support/panel";
import { renderApp, renderPublished } from "./support/renderApp";

let userId: string;

beforeEach(() => {
  userId = fakeSupabase.signedIn().id;
});

describe("the Add bar", () => {
  it.each(["/", "/pressure", "/weight", "/temperature", "/compare", "/settings"] as const)(
    "adds a reading from %s",
    async (path) => {
      const user = renderApp(path);
      const panel = await openAdd(user);

      await user.click(panel.getByRole("radio", { name: "Weight" }));
      await user.type(panel.getByLabelText("Weight (kg)"), "70,5");
      await user.click(panel.getByRole("button", { name: "Save reading" }));

      await panelIsClosed();
      expect(fakeSupabase.readings("weight_readings")).toMatchObject([
        { weight: 70.5, user_id: userId, notes: null },
      ]);
    },
  );

  it("isn't on the sign-in page, and is there once signed in", async () => {
    act(() => fakeSupabase.signOut());
    const account = fakeSupabase.addAccount("me@example.com");
    const user = renderApp("/");
    await screen.findByLabelText("Email");
    expect(screen.queryByRole("button", { name: "Add a reading" })).not.toBeInTheDocument();

    act(() => fakeSupabase.switchTo(account));
    expect(await openAdd(user)).toBeDefined();
  });

  it("is on the published page, but waits until it is known where to save", () => {
    renderPublished("/weight");
    expect(screen.getByRole("button", { name: "Add a reading" })).toBeDisabled();
  });

  it("starts on the type being viewed, or else on the last one used", async () => {
    const user = renderApp("/temperature");
    const isOn = async (name: string) => {
      const panel = await openAdd(user);
      expect(panel.getByRole("radio", { name })).toBeChecked();
      return panel;
    };
    let panel = await isOn("Temp");
    await user.type(panel.getByLabelText("Temperature (°C)"), "36.6");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    await user.click(screen.getByRole("link", { name: "Overview" }));
    panel = await isOn("Temp");
    await user.click(panel.getByRole("button", { name: "Close" }));
    await panelIsClosed();

    await user.click(
      within(screen.getByRole("navigation")).getByRole("link", { name: "Weight" }),
    );
    await isOn("Weight");
  });

  it("keeps what was typed when looking at another type", async () => {
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    await user.type(panel.getByLabelText(/^Notes/), "after lunch");
    await user.click(panel.getByRole("radio", { name: "Pressure" }));
    expect(panel.getByLabelText(/^Systolic/)).toHaveValue("");
    expect(panel.getByLabelText(/^Notes/)).toHaveValue("after lunch");
    await user.click(panel.getByRole("radio", { name: "Weight" }));
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("70.5");
  });

  it("asks phones for a number keyboard, with a decimal separator where there are decimals", async () => {
    const user = renderApp("/pressure");
    const panel = await openAdd(user);
    expect(panel.getByLabelText(/^Systolic/)).toHaveAttribute("inputmode", "numeric");
    expect(panel.getByLabelText(/^Diastolic/)).toHaveAttribute("inputmode", "numeric");
    await user.click(panel.getByRole("radio", { name: "Weight" }));
    expect(panel.getByLabelText("Weight (kg)")).toHaveAttribute("inputmode", "decimal");
    await user.click(panel.getByRole("radio", { name: "Temp" }));
    expect(panel.getByLabelText("Temperature (°C)")).toHaveAttribute("inputmode", "decimal");
  });

  it("never carries over to another person", async () => {
    const other = fakeSupabase.addAccount("other@example.com");
    const user = renderApp("/weight");
    await user.type((await openAdd(user)).getByLabelText("Weight (kg)"), "70.5");
    act(() => fakeSupabase.switchTo(other));
    await panelIsClosed();
    expect((await openAdd(user)).getByLabelText("Weight (kg)")).toHaveValue("");
  });
});

describe("the time", () => {
  /** 20 March 2026, 14:00:25. */
  const NOW = new Date(2026, 2, 20, 14, 0, 25);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const table = "weight_readings";
  const when = "Date and time";
  const setTime = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

  it("follows the clock until it is chosen, and an untouched time is when Save is pressed", async () => {
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    expect(panel.getByLabelText(when)).toHaveValue("2026-03-20T14:00");

    vi.setSystemTime(new Date(2026, 2, 20, 14, 7, 40));
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(panel.getByLabelText(when)).toHaveValue("2026-03-20T14:07");

    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    vi.setSystemTime(new Date(2026, 2, 20, 14, 8, 5));
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(new Date(fakeSupabase.readings(table)[0].recorded_at)).toEqual(
      new Date(2026, 2, 20, 14, 8, 5),
    );
  });

  it("stays when Save was first pressed if saving takes more attempts", async () => {
    fakeSupabase.failNext(table, "insert");
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panel.findByRole("alert");

    vi.setSystemTime(new Date(2026, 2, 20, 14, 30));
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(panel.getByLabelText(when)).toHaveValue("2026-03-20T14:00");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(new Date(fakeSupabase.readings(table)[0].recorded_at)).toEqual(NOW);
  });

  const types = [
    ["/pressure", "blood_pressure_readings", { "Systolic (upper)": "118", "Diastolic (lower)": "76" }],
    ["/weight", "weight_readings", { "Weight (kg)": "70.5" }],
    ["/temperature", "temperature_readings", { "Temperature (°C)": "36.6" }],
  ] as const;

  it.each(types)("can be an earlier one on %s", async (path, table, typed) => {
    const user = renderApp(path);
    const panel = await openAdd(user);
    for (const [label, text] of Object.entries(typed)) await user.type(panel.getByLabelText(label), text);
    setTime(panel.getByLabelText(when), "2026-03-18T07:30");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(new Date(fakeSupabase.readings(table)[0].recorded_at)).toEqual(new Date(2026, 2, 18, 7, 30));
  });

  it.each([
    ["en", "Weight (kg)", "Date and time", "Save reading", "The time can't be in the future"],
    ["pt-BR", "Peso (kg)", "Data e hora", "Salvar medição", "A data e a hora não podem estar no futuro"],
  ])("can't be in the future when Save is pressed (%s)", async (locale, weight, when, save, message) => {
    localStorage.setItem("locale", locale);
    const user = renderApp("/weight");
    const panel = await openAdd(user, locale === "en" ? undefined : "Adicionar medição");
    await user.type(panel.getByLabelText(weight), "70.5");
    setTime(panel.getByLabelText(when), "2026-03-20T14:01");
    await user.click(panel.getByRole("button", { name: save }));

    expect(panel.getByText(message)).toBeVisible();
    expect(panel.getByLabelText(when)).toHaveAccessibleDescription(message);
    expect(panel.getByLabelText(when)).toHaveFocus();
    expect(fakeSupabase.readings(table)).toEqual([]);

    // A minute later it isn't the future any more.
    vi.setSystemTime(new Date(2026, 2, 20, 14, 1));
    await user.click(panel.getByRole("button", { name: save }));
    await panelIsClosed();
    expect(new Date(fakeSupabase.readings(table)[0].recorded_at)).toEqual(new Date(2026, 2, 20, 14, 1));
  });

  it("can't be left empty", async () => {
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    setTime(panel.getByLabelText(when), "");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    expect(panel.getByText("Enter a date and time")).toBeVisible();
    // The message goes once there is one.
    setTime(panel.getByLabelText(when), "2026-03-20T13:00");
    expect(panel.queryByText("Enter a date and time")).not.toBeInTheDocument();
  });

  it("is left exactly as it was when only something else is edited", async () => {
    const recorded_at = "2026-03-19T10:11:12.345Z";
    fakeSupabase.addReadings(table, userId, [{ weight: 70.5, recorded_at }]);
    const user = renderApp("/weight");
    const panel = await openReading(user, "70.50 kg");
    await fill(user, panel.getByLabelText("Weight (kg)"), "71");
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await panelIsClosed();
    expect(fakeSupabase.readings(table)).toMatchObject([{ weight: 71, recorded_at }]);
  });

  it("can be edited, but not to the future, and leaves the value and notes alone", async () => {
    fakeSupabase.addReadings("temperature_readings", userId, [
      { temperature: 37.28, notes: "at rest", recorded_at: new Date(2026, 2, 19, 8, 0, 33).toISOString() },
    ]);
    const user = renderApp("/temperature");
    const panel = await openReading(user, "37.3 °C");
    setTime(panel.getByLabelText(when), "2026-03-21T08:00");
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    expect(panel.getByText("The time can't be in the future")).toBeVisible();

    setTime(panel.getByLabelText(when), "2026-03-17T09:15");
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await panelIsClosed();
    expect(await screen.findByRole("heading", { name: "Tuesday, 17 March" })).toBeVisible();
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([
      { temperature: 37.28, notes: "at rest", recorded_at: new Date(2026, 2, 17, 9, 15).toISOString() },
    ]);
  });
});

describe("a save whose answer is lost", () => {
  const table = "weight_readings";
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  const addButLoseAnswer = async () => {
    fakeSupabase.loseNextResponse(table, "insert");
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    await user.type(panel.getByLabelText(/^Notes/), "tired");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    expect(await panel.findByRole("alert")).toHaveTextContent("It won't be added twice.");
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("70.5");
    expect(fakeSupabase.readings(table)).toHaveLength(1);
    return { user, panel };
  };

  it("is recognised when saving again", async () => {
    const { user, panel } = await addButLoseAnswer();
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(fakeSupabase.readings(table)).toMatchObject([{ weight: 70.5, notes: "tired" }]);
  });

  it("doesn't win over what was changed before saving again", async () => {
    const { user, panel } = await addButLoseAnswer();
    await fill(user, panel.getByLabelText("Weight (kg)"), "71.5");
    await user.clear(panel.getByLabelText(/^Notes/));
    fireEvent.change(panel.getByLabelText("Date and time"), { target: { value: "2026-03-18T07:30" } });
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(fakeSupabase.readings(table)).toMatchObject([
      { weight: 71.5, notes: null, recorded_at: new Date(2026, 2, 18, 7, 30).toISOString() },
    ]);
  });

  it("isn't left behind when the type was wrong", async () => {
    const { user, panel } = await addButLoseAnswer();
    await user.click(panel.getByRole("radio", { name: "Temp" }));
    await user.type(panel.getByLabelText("Temperature (°C)"), "36.6");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(fakeSupabase.readings(table)).toEqual([]);
    expect(fakeSupabase.readings("temperature_readings")).toMatchObject([{ temperature: 36.6 }]);
  });

  it("is mentioned when closing the panel instead", async () => {
    const { user, panel } = await addButLoseAnswer();
    await user.click(panel.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("It may have been saved already.");
  });

  it("doesn't win over an edit that is changed back", async () => {
    const recorded_at = "2026-03-19T10:11:12.345Z";
    fakeSupabase.addReadings(table, userId, [{ weight: 70.5, notes: "tired", recorded_at }]);
    fakeSupabase.loseNextResponse(table, "update");
    const user = renderApp("/weight");
    await user.click(await screen.findByRole("radio", { name: "All" }));
    const panel = await openReading(user, "70.50 kg");
    await fill(user, panel.getByLabelText("Weight (kg)"), "90");
    await fill(user, panel.getByLabelText(/^Notes/), "wrong");
    const time = panel.getByLabelText<HTMLInputElement>("Date and time");
    const original = time.value;
    fireEvent.change(time, { target: { value: "2026-03-18T07:30" } });
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await panel.findByRole("alert");
    expect(fakeSupabase.readings(table)).toMatchObject([{ weight: 90, notes: "wrong" }]);

    await fill(user, panel.getByLabelText("Weight (kg)"), "70.5");
    await fill(user, panel.getByLabelText(/^Notes/), "tired");
    fireEvent.change(time, { target: { value: original } });
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await panelIsClosed();
    expect(fakeSupabase.readings(table)).toMatchObject([{ weight: 70.5, notes: "tired", recorded_at }]);
  });
});

describe("closing the panel", () => {
  const question = () => screen.findByRole("alertdialog", { name: "Discard what you entered?" });
  /** A tap beside the panel. */
  const tapOutside = async (user: ReturnType<typeof renderApp>) => {
    // Radix starts listening a moment after opening.
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    const overlay = screen.getByRole("dialog").previousElementSibling as HTMLElement;
    await user.click(overlay);
  };

  it.each(["a tap outside", "Escape", "Close"])("asks before losing what was typed (%s)", async (how) => {
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    const close = () =>
      how === "Escape"
        ? user.keyboard("{Escape}")
        : how === "Close"
          ? user.click(panel.getByRole("button", { name: "Close" }))
          : tapOutside(user);

    await close();
    await user.click(within(await question()).getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("70.5");

    await close();
    await user.click(within(await question()).getByRole("button", { name: "Discard" }));
    await panelIsClosed();
    expect((await openAdd(user)).getByLabelText("Weight (kg)")).toHaveValue("");
  });

  it("closes at once when nothing was typed", async () => {
    const user = renderApp("/weight");
    await openAdd(user);
    await tapOutside(user);
    await panelIsClosed();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("waits while saving", async () => {
    const answer = fakeSupabase.hold("weight_readings", "insert");
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5{Enter}");
    expect(await panel.findByRole("button", { name: "Saving..." })).toBeVisible();
    await user.keyboard("{Escape}{Enter}9");
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("70.5");
    await act(async () => answer());
    await panelIsClosed();
    expect(fakeSupabase.readings("weight_readings")).toHaveLength(1);
  });
});

describe("with the keyboard", () => {
  const weightAt = (day: number, weight: number) => ({
    weight,
    recorded_at: new Date(2026, 2, day, 8).toISOString(),
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 2, 20, 14) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("stays in the panel, and returns to the button", async () => {
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    expect(panel.getByLabelText("Weight (kg)")).toHaveFocus();
    for (let i = 0; i < 12; i++) {
      await user.tab();
      expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    }
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Add a reading" })).toHaveFocus());
  });

  it("goes to the first field that is wrong, which says why", async () => {
    const user = renderApp("/pressure");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText(/^Systolic/), "120");
    await user.type(panel.getByLabelText(/^Diastolic/), "39{Enter}");
    const field = panel.getByLabelText(/^Diastolic/);
    expect(field).toHaveFocus();
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription("Diastolic pressure must be between 40 and 200 mmHg");
    expect(panel.getByLabelText(/^Systolic/)).toBeValid();
  });

  it("follows a reading that moved to another day", async () => {
    fakeSupabase.addReadings("weight_readings", userId, [weightAt(19, 70), weightAt(18, 71), weightAt(17, 72)]);
    const user = renderApp("/weight");
    (await findReading("70.00 kg")).focus();
    await user.keyboard("{Enter}");
    const time = await screen.findByLabelText("Date and time");
    fireEvent.change(time, { target: { value: "2026-03-10T08:00" } });
    screen.getByRole("button", { name: "Save changes" }).focus();
    await user.keyboard("{Enter}");
    await panelIsClosed();
    await screen.findByRole("heading", { name: "Tuesday, 10 March" });
    await waitFor(async () => expect(await findReading("70.00 kg")).toHaveFocus());
  });

  it("goes to the list when the reading moved out of it, and to the button when none is left", async () => {
    fakeSupabase.addReadings("weight_readings", userId, [weightAt(19, 70), weightAt(18, 71)]);
    const user = renderApp("/weight");
    const panel = await openReading(user, "70.00 kg");
    fireEvent.change(panel.getByLabelText("Date and time"), { target: { value: "2025-03-10T08:00" } });
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "History" })).toHaveFocus());
    expect(queryReading("70.00 kg")).not.toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "All" }));
    for (const shown of ["70.00 kg", "71.00 kg"]) {
      const panel = await openReading(user, shown);
      await user.click(panel.getByRole("button", { name: "Delete reading" }));
      await user.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
      );
      await panelIsClosed();
    }
    await screen.findByText("No weight readings yet");
    await waitFor(() => expect(screen.getByRole("button", { name: "Add a reading" })).toHaveFocus());
  });
});

describe("for a guest", () => {
  const table = "blood_pressure_readings";
  beforeEach(() => fakeSupabase.signOut());

  it("adds blood pressure to the tab, also from Settings", async () => {
    localStorage.setItem("lastMeasurementType", "weight");
    const user = renderApp("/settings");
    const panel = await openAdd(user);
    expect(panel.queryByRole("radio")).not.toBeInTheDocument();
    await user.type(panel.getByLabelText(/^Systolic/), "131");
    await user.type(panel.getByLabelText(/^Diastolic/), "82");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    await user.click(screen.getByRole("link", { name: "Pressure" }));
    expect(await findReading("131/82 mmHg")).toBeVisible();
    expect(fakeSupabase.readings(table)).toEqual([]);
  });

  it("edits and deletes a reading in the tab", async () => {
    const user = renderApp("/pressure");
    let panel = await openAdd(user);
    await user.type(panel.getByLabelText(/^Systolic/), "131");
    await user.type(panel.getByLabelText(/^Diastolic/), "82");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();

    panel = await openReading(user, "131/82 mmHg");
    await fill(user, panel.getByLabelText(/^Systolic/), "125");
    await user.click(panel.getByRole("button", { name: "Save changes" }));
    await panelIsClosed();

    panel = await openReading(user, "125/82 mmHg");
    await user.click(panel.getByRole("button", { name: "Delete reading" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
    );
    await panelIsClosed();
    expect(await screen.findByText("No blood pressure readings yet")).toBeVisible();
  });
});

describe("when the server ends the session while the panel is open", () => {
  let me: { id: string; email: string };
  const endSession = () => act(() => fakeSupabase.signOut());
  const signInAs = (account: { id: string; email: string }) =>
    act(() => fakeSupabase.switchTo(account));
  const message = () => screen.findByText(/^You were signed out/);

  beforeEach(() => {
    fakeSupabase.reset();
    me = fakeSupabase.signedIn();
  });

  const typeWeight = async () => {
    const user = renderApp("/weight");
    const panel = await openAdd(user);
    await user.type(panel.getByLabelText("Weight (kg)"), "70.5");
    await user.type(panel.getByLabelText("Notes (optional)"), "after lunch");
    return user;
  };

  it("says so without showing what was typed, and gives it back to the same person", async () => {
    const user = await typeWeight();
    endSession();

    expect(await screen.findByLabelText("Email")).toBeVisible();
    expect(await message()).toHaveTextContent("your reading wasn't confirmed as saved");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/70\.5|after lunch/);
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toMatch(/70\.5|lunch/);

    signInAs(me);
    const panel = within(await screen.findByRole("dialog"));
    expect(screen.queryByText(/^You were signed out/)).not.toBeInTheDocument();
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("70.5");
    expect(panel.getByLabelText("Notes (optional)")).toHaveValue("after lunch");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([
      { user_id: me.id, weight: 70.5, notes: "after lunch" },
    ]);
  });

  it("doesn't add the reading twice if the interrupted save did go through", async () => {
    const user = await typeWeight();
    fakeSupabase.loseNextResponse("weight_readings", "insert");
    const answer = fakeSupabase.hold("weight_readings", "insert");
    await user.click(screen.getByRole("button", { name: "Save reading" }));
    // Saved by the server just before it ended the session.
    answer();
    await waitFor(() => expect(fakeSupabase.readings("weight_readings")).toHaveLength(1));
    endSession();
    await message();

    signInAs(me);
    const panel = within(await screen.findByRole("dialog"));
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(fakeSupabase.readings("weight_readings")).toHaveLength(1);
  });

  it("closes by itself if the interrupted save is confirmed after all", async () => {
    const user = await typeWeight();
    const answer = fakeSupabase.hold("weight_readings", "insert");
    await user.click(screen.getByRole("button", { name: "Save reading" }));
    endSession();
    await message();
    signInAs(me);
    expect(await screen.findByRole("button", { name: "Saving..." })).toBeVisible();
    answer();
    await panelIsClosed();
    expect(fakeSupabase.readings("weight_readings")).toHaveLength(1);
  });

  it("gives nothing to another person, nor back afterwards", async () => {
    const other = fakeSupabase.addAccount("other@example.com");
    const user = await typeWeight();
    endSession();
    await message();

    signInAs(other);
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText(/^You were signed out/)).not.toBeInTheDocument();
    const panel = await openAdd(user);
    await user.click(panel.getByRole("radio", { name: "Weight" }));
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("");
    await user.click(panel.getByRole("button", { name: "Close" }));

    endSession();
    signInAs(me);
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fakeSupabase.readings("weight_readings")).toEqual([]);
  });

  it("keeps it apart from what a guest enters meanwhile", async () => {
    const user = renderApp("/pressure");
    let panel = await openAdd(user);
    await user.type(panel.getByLabelText("Systolic (upper)"), "151");
    endSession();
    await message();

    await user.click(screen.getByRole("link", { name: "Pressure" }));
    panel = await openAdd(user);
    expect(panel.getByLabelText("Systolic (upper)")).toHaveValue("");
    await user.type(panel.getByLabelText("Systolic (upper)"), "118");
    await user.type(panel.getByLabelText("Diastolic (lower)"), "76");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    expect(sessionStorage.getItem("bp_session_readings")).not.toContain("151");
    expect(await message()).toBeVisible();

    signInAs(me);
    panel = within(await screen.findByRole("dialog"));
    expect(panel.getByLabelText("Systolic (upper)")).toHaveValue("151");
    // One question at a time: the offer to add guest readings comes after this.
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await user.type(panel.getByLabelText("Diastolic (lower)"), "91");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("Add 1 reading");
    expect(fakeSupabase.readings("blood_pressure_readings")).toMatchObject([
      { systolic_pressure: 151, diastolic_pressure: 91 },
    ]);
  });

  it("gives back changes to a reading, and a deletion that wasn't confirmed", async () => {
    fakeSupabase.addReadings("weight_readings", me.id, [{ weight: 70.5 }]);
    const user = renderApp("/weight");
    let panel = await openReading(user, "70.50 kg");
    await fill(user, panel.getByLabelText("Weight (kg)"), "71");
    endSession();
    expect(await message()).toHaveTextContent("your changes weren't confirmed as saved");
    signInAs(me);
    panel = within(await screen.findByRole("dialog"));
    expect(panel.getByLabelText("Weight (kg)")).toHaveValue("71");

    const answer = fakeSupabase.hold("weight_readings", "delete");
    fakeSupabase.failNext("weight_readings", "delete");
    await user.click(panel.getByRole("button", { name: "Delete reading" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    endSession();
    expect(await message()).toHaveTextContent("couldn't confirm that your reading was deleted");
    answer();
    signInAs(me);
    panel = within(await screen.findByRole("dialog"));
    expect(await panel.findByRole("alert")).toHaveTextContent("couldn't confirm that this was deleted");
  });

  it("keeps the time of a reading from before signing in again", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-10T08:00:20") });
    const user = await typeWeight();
    endSession();
    await message();
    vi.setSystemTime(new Date("2026-03-10T09:30:00"));
    signInAs(me);
    const panel = within(await screen.findByRole("dialog"));
    expect(panel.getByLabelText("Date and time")).toHaveValue("2026-03-10T08:00");
    await user.click(panel.getByRole("button", { name: "Save reading" }));
    await panelIsClosed();
    const [{ recorded_at }] = fakeSupabase.readings("weight_readings");
    expect(new Date(recorded_at)).toEqual(new Date("2026-03-10T08:00:20"));
    vi.useRealTimers();
  });

  it("can be told to forget it", async () => {
    const user = await typeWeight();
    endSession();
    await message();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.queryByText(/^You were signed out/)).not.toBeInTheDocument();
    signInAs(me);
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("just closes if nothing was typed", async () => {
    await openAdd(renderApp("/weight"));
    endSession();
    expect(await screen.findByLabelText("Email")).toBeVisible();
    expect(screen.queryByText(/^You were signed out/)).not.toBeInTheDocument();
    signInAs(me);
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("forgets it when the person chose to sign out in another tab", async () => {
    await typeWeight();
    endSession();
    const otherTab = new BroadcastChannel("signed-out-by-choice");
    otherTab.postMessage(null);
    await waitFor(() =>
      expect(screen.queryByText(/^You were signed out/)).not.toBeInTheDocument(),
    );
    otherTab.close();
    signInAs(me);
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says so in Portuguese", async () => {
    localStorage.setItem("locale", "pt-BR");
    const user = renderApp("/weight");
    const panel = await openAdd(user, "Adicionar medição");
    await user.type(panel.getByLabelText("Peso (kg)"), "70,5");
    endSession();
    expect(await screen.findByText(/^Sua sessão foi encerrada/)).toBeVisible();
  });
});
