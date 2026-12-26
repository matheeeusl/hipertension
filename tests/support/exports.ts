import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect, vi } from "vitest";

/** Uses the export menu and gives the downloaded file. */
export const exportedFile = async (user: UserEvent, menu: string, item: string) => {
  const files: Blob[] = [];
  const names: string[] = [];
  // jsdom has no object URLs.
  Object.assign(URL, {
    createObjectURL: (file: Blob) => `blob:${files.push(file)}`,
    revokeObjectURL: () => {},
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  await user.click(screen.getByRole("button", { name: menu }));
  await user.click(screen.getByRole("button", { name: item }));
  await waitFor(() => expect(names).toHaveLength(1));
  return { name: names[0], file: files[0], text: await files[0].text() };
};
