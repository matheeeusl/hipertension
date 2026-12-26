import { act, cleanup, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { hydratePublished, renderApp } from "./support/renderApp";

const browserLanguage = (language: string) =>
  vi.spyOn(window.navigator, "language", "get").mockReturnValue(language);

describe("language on a first visit", () => {
  it.each([
    ["pt-BR", "Configurações", "pt-BR"],
    ["pt-PT", "Configurações", "pt-BR"],
    ["pt", "Configurações", "pt-BR"],
    ["en-GB", "Settings", "en"],
    ["fr-FR", "Settings", "en"],
  ])("with a browser in %s, the page is %s", async (language, heading, declared) => {
    browserLanguage(language);
    renderApp("/settings");
    expect(await screen.findByRole("heading", { name: heading })).toBeVisible();
    expect(document.documentElement).toHaveAttribute("lang", declared);
  });

  it("an earlier choice wins over the browser", async () => {
    localStorage.setItem("locale", "en");
    browserLanguage("pt-BR");
    renderApp("/settings");
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeVisible();
    expect(document.documentElement).toHaveAttribute("lang", "en");
  });

  it("the published English page turns Portuguese without a mismatch", async () => {
    browserLanguage("pt-PT");
    const problems = vi.spyOn(console, "error");
    hydratePublished("/settings");
    expect(await screen.findByRole("heading", { name: "Configurações" })).toBeVisible();
    expect(problems).not.toHaveBeenCalled();
  });
});

const option = (name: string) => screen.findByRole("radio", { name });

/** Closes the app and opens it again on the same device. */
const reopen = (path: Parameters<typeof renderApp>[0]) => {
  cleanup();
  return renderApp(path);
};

const deviceIsDark = (matches: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (media) =>
      ({
        matches,
        media,
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList,
  );

describe("Settings", () => {
  it("remembers the language", async () => {
    const user = renderApp("/settings");
    expect(await option("English")).toBeChecked();
    await user.click(await option("Português"));

    expect(screen.getByRole("heading", { name: "Configurações" })).toBeVisible();
    expect(document.documentElement).toHaveAttribute("lang", "pt-BR");
    expect(document.title).toBe("Configurações | Health Tracker");

    reopen("/settings");
    expect(await screen.findByRole("heading", { name: "Configurações" })).toBeVisible();
    expect(await option("Português")).toBeChecked();
  });

  it("starts with the device's theme and remembers another", async () => {
    deviceIsDark(true);
    const user = renderApp("/settings");
    expect(await option("Device")).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");

    await user.click(await option("Light"));
    expect(document.documentElement).not.toHaveClass("dark");

    reopen("/settings");
    expect(await option("Light")).toBeChecked();
    expect(document.documentElement).not.toHaveClass("dark");

    await user.click(await option("Device"));
    expect(document.documentElement).toHaveClass("dark");
  });

  it("starts with °C in both languages and remembers °F", async () => {
    const user = renderApp("/settings");
    expect(await option("°C")).toBeChecked();
    await user.click(await option("Português"));
    expect(await option("°C")).toBeChecked();

    await user.click(await option("°F"));
    await user.click(await option("English"));
    expect(await option("°F")).toBeChecked();

    reopen("/settings");
    expect(await option("°F")).toBeChecked();
  });

  it("changes a choice with the arrow keys, one Tab stop per question", async () => {
    const user = renderApp("/settings");
    const device = await screen.findByRole("radio", { name: "Device" });
    while (document.activeElement !== device) await user.tab();
    await user.keyboard("{ArrowRight}{ArrowRight}");

    expect(await option("Dark")).toBeChecked();
    expect(await option("Dark")).toHaveFocus();
    expect(document.documentElement).toHaveClass("dark");
    await user.tab();
    expect(await option("°C")).toHaveFocus();
  });

  it("names each question", async () => {
    renderApp("/settings");
    for (const name of ["Language", "Theme", "Temperature unit"]) {
      expect(await screen.findByRole("radiogroup", { name })).toBeVisible();
    }
  });

  it("follows a change made in another tab", async () => {
    renderApp("/settings");
    await option("°C");
    localStorage.setItem("temperatureUnit", "F");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "temperatureUnit", newValue: "F" }));
    });
    expect(await option("°F")).toBeChecked();
  });

  it("keeps choices for the visit when the browser blocks storage", async () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    const user = renderApp("/settings");
    await user.click(await option("°F"));
    await user.click(await option("Dark"));
    await user.click(await option("Português"));

    await user.click(await screen.findByRole("link", { name: "Pressão" }));
    await user.click(await screen.findByRole("link", { name: "Configurações" }));
    expect(await option("°F")).toBeChecked();
    expect(await option("Escuro")).toBeChecked();
    expect(await option("Português")).toBeChecked();
  });
});

describe("the sign-in page", () => {
  it("has a language switch that keeps what was typed", async () => {
    const user = renderApp("/");
    await user.type(await screen.findByLabelText("Email"), "me@example.com");
    await user.click(await option("Português"));
    expect(await screen.findByLabelText("E-mail")).toHaveValue("me@example.com");

    reopen("/");
    expect(await screen.findByLabelText("E-mail")).toBeVisible();
  });
});
