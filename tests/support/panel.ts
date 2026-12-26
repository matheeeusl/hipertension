import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import { findReading } from "./history";

/** The open panel. */
export const panel = async () => within(await screen.findByRole("dialog"));

export const panelIsClosed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

/** Opens the panel for a new reading with the button at the bottom of the screen. */
export const openAdd = async (user: UserEvent, button = "Add a reading") => {
  // It waits until it is known who is signed in.
  await waitFor(() => expect(screen.getByRole("button", { name: button })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: button }));
  return panel();
};

/** Opens a reading of the list, found by what it shows, such as "70.50 kg". */
export const openReading = async (user: UserEvent, shown: string | RegExp) => {
  await user.click(await findReading(shown));
  return panel();
};

/** Replaces what is in a field. */
export const fill = async (user: UserEvent, field: HTMLElement, text: string) => {
  await user.clear(field);
  await user.type(field, text);
};
