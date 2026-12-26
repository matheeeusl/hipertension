import { screen, within } from "@testing-library/react";

/** A page's list of readings: a region with a heading for each day and a button for each reading. */
export const history = (name = "History") => within(screen.getByRole("region", { name }));

/** The button that opens a reading in the list, found by what it shows, such as "70.50 kg". */
export const findReading = (shown: string | RegExp) =>
  screen.findByRole("button", { name: typeof shown === "string" ? containing(shown) : shown });

export const queryReading = (shown: string) =>
  screen.queryByRole("button", { name: containing(shown) });

const containing = (text: string) =>
  new RegExp(`(^|\\s)${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`);
