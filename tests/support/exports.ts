import { inflateSync } from "node:zlib";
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
  // The code for PDFs loads when it is first needed.
  await waitFor(() => expect(names).toHaveLength(1), { timeout: 4000 });
  return { name: names[0], file: files[0], text: await files[0].text() };
};

/** A picture of one pixel. */
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** Stands in for the canvas that jsdom lacks. Gives the charts drawn on it, as SVG. */
export const canvas = (): SVGSVGElement[] => {
  const drawn: SVGSVGElement[] = [];
  vi.stubGlobal(
    "Image",
    class {
      onload = () => {};
      set src(url: string) {
        const source = decodeURIComponent(url.slice(url.indexOf(",") + 1));
        const { documentElement } = new DOMParser().parseFromString(source, "image/svg+xml");
        drawn.push(documentElement as unknown as SVGSVGElement);
        setTimeout(() => this.onload());
      }
    },
  );
  const context = { fillRect: () => {}, drawImage: () => {} };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(PNG);
  return drawn;
};

/** Every piece of text in a PDF, in the order written. */
export const pdfText = async (file: Blob): Promise<string[]> => {
  const pdf = Buffer.from(await file.arrayBuffer()).toString("latin1");
  return [...pdf.matchAll(/\/FlateDecode[^]*?stream\n([^]*?)\nendstream/g)].flatMap(([, stream]) => {
    const content = inflateSync(Buffer.from(stream, "latin1")).toString("latin1");
    return [...content.matchAll(/\((.*)\) Tj/g)].map(([, text]) => text.replace(/\\([()\\])/g, "$1"));
  });
};
