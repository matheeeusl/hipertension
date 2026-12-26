import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { renderApp } from "./support/renderApp";

describe("signing in", () => {
  it("opens the dashboard with the person's own readings", async () => {
    const account = fakeSupabase.addAccount("me@example.com", "my-password");
    const other = fakeSupabase.addAccount("other@example.com");
    fakeSupabase.addReadings("blood_pressure_readings", account.id, [
      { systolic_pressure: 118, diastolic_pressure: 76 },
    ]);
    fakeSupabase.addReadings("blood_pressure_readings", other.id, [
      { systolic_pressure: 155, diastolic_pressure: 95 },
    ]);
    const user = renderApp("/");

    await user.type(await screen.findByLabelText("Email"), "me@example.com");
    await user.type(screen.getByLabelText("Password"), "my-password");
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    expect(await screen.findByRole("cell", { name: "118" })).toBeVisible();
    expect(screen.queryByRole("cell", { name: "155" })).not.toBeInTheDocument();
  });

  it("explains a wrong password and stays on the form", async () => {
    fakeSupabase.addAccount("me@example.com", "my-password");
    const user = renderApp("/");

    await user.type(await screen.findByLabelText("Email"), "me@example.com");
    await user.type(screen.getByLabelText("Password"), "not-my-password");
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    expect(await screen.findByText("Invalid login credentials")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeVisible();
  });
});

describe("weight readings", () => {
  let userId: string;

  beforeEach(() => {
    userId = fakeSupabase.signedIn().id;
  });

  const openWeight = async () => {
    const user = renderApp("/dashboard");
    await user.click(await screen.findByRole("button", { name: "Weight" }));
    return user;
  };

  it("adds a reading", async () => {
    const user = await openWeight();

    await user.type(await screen.findByLabelText("Weight (kg)"), "70.5");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("cell", { name: "70.50 kg" })).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([
      { weight: 70.5, user_id: userId },
    ]);
  });

  it("edits a reading", async () => {
    fakeSupabase.addReadings("weight_readings", userId, [{ weight: 70 }]);
    const user = await openWeight();

    await user.click(await screen.findByRole("cell", { name: "70.00 kg" }));
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.clear(dialog.getByLabelText("Weight (kg)"));
    await user.type(dialog.getByLabelText("Weight (kg)"), "71.25");
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("71.25 kg")).toBeVisible();
    expect(fakeSupabase.readings("weight_readings")).toMatchObject([{ weight: 71.25 }]);
  });

  it("says so when readings can't be loaded", async () => {
    fakeSupabase.fail("weight_readings", "select");
    await openWeight();

    expect(await screen.findByText("Error loading readings")).toBeVisible();
  });

  it("keeps what was typed when a reading can't be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeSupabase.fail("weight_readings", "insert");
    const user = await openWeight();

    await user.type(await screen.findByLabelText("Weight (kg)"), "70.5");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Failed to save weight")).toBeInTheDocument();
    expect(screen.getByLabelText("Weight (kg)")).toHaveValue("70.5");
    expect(fakeSupabase.readings("weight_readings")).toEqual([]);
  });

  it("keeps a reading that can't be deleted", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeSupabase.addReadings("weight_readings", userId, [{ weight: 70 }]);
    fakeSupabase.fail("weight_readings", "delete");
    const user = await openWeight();

    const row = (await screen.findByRole("cell", { name: "70.00 kg" })).closest("tr")!;
    await user.click(within(row).getByRole("button"));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Failed to delete reading")).toBeInTheDocument();
    expect(await screen.findByRole("cell", { name: "70.00 kg" })).toBeVisible();
  });
});
