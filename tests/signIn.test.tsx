import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
