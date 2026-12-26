import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading, queryReading } from "./support/history";
import { openAdd, panelIsClosed } from "./support/panel";
import { renderApp, renderPublished } from "./support/renderApp";
import { goTo } from "./support/router";

const fillIn = async (user: ReturnType<typeof renderApp>, email: string, password: string) => {
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign In" }));
};

describe("signing in", () => {
  it("shows progress on the button, then goes straight to the Overview", async () => {
    fakeSupabase.addAccount("me@example.com", "my-password");
    const answer = fakeSupabase.holdSignIn();
    const user = renderApp("/");
    await fillIn(user, "me@example.com", "my-password");

    expect(await screen.findByRole("button", { name: "Signing in..." })).toBeDisabled();
    // Everything a person sees on the way, including screens shown only briefly.
    const screens = new Set<string>();
    const look = () => {
      const heading = screen.queryByRole("heading", { level: 1 })?.textContent;
      screens.add(heading ?? "nothing");
    };
    const observer = new MutationObserver(look);
    observer.observe(document.body, { childList: true, subtree: true });
    await act(async () => answer());

    expect(await screen.findByRole("heading", { name: "Overview" })).toBeVisible();
    observer.disconnect();
    expect([...screens]).toEqual(["Overview"]);
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("shows only the person's own readings", async () => {
    const account = fakeSupabase.addAccount("me@example.com", "my-password");
    const other = fakeSupabase.addAccount("other@example.com");
    fakeSupabase.addReadings("blood_pressure_readings", account.id, [
      { systolic_pressure: 118, diastolic_pressure: 76 },
    ]);
    fakeSupabase.addReadings("blood_pressure_readings", other.id, [
      { systolic_pressure: 155, diastolic_pressure: 95 },
    ]);
    const user = renderApp("/");
    await fillIn(user, "me@example.com", "my-password");
    await user.click(await screen.findByRole("link", { name: "Pressure" }));

    expect(await findReading("118/76 mmHg")).toBeVisible();
    expect(queryReading("155/95 mmHg")).not.toBeInTheDocument();
  });

  it.each([
    ["en", "Wrong email or password."],
    ["pt-BR", "E-mail ou senha incorretos."],
  ])("explains a wrong password and stays on the form (%s)", async (locale, message) => {
    localStorage.setItem("locale", locale);
    fakeSupabase.addAccount("me@example.com", "my-password");
    const user = renderApp("/");
    await user.type(await screen.findByLabelText(/^E-?mail/), "me@example.com");
    await user.type(screen.getByLabelText(/^(Password|Senha)$/), "not-my-password{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText(/^E-?mail/)).toHaveValue("me@example.com");
  });
});

describe("a mistake in the sign-in form", () => {
  it.each([
    ["en", "Sign In", "Enter a valid email address", "Password must be at least 6 characters"],
    ["pt-BR", "Entrar", "Informe um endereço de e-mail válido", "A senha deve ter pelo menos 6 caracteres"],
  ])("is explained in the chosen language, beside its field (%s)", async (locale, signIn, email, password) => {
    localStorage.setItem("locale", locale);
    const user = renderApp("/");
    // The browser would refuse this address with a message in its own language.
    await user.type(await screen.findByLabelText(/^E-?mail/), "me.example.com");
    await user.type(screen.getByLabelText(/^(Password|Senha)$/), "123");
    await user.click(screen.getByRole("button", { name: signIn }));

    await waitFor(() => expect(screen.getByLabelText(/^E-?mail/)).toHaveAccessibleDescription(email));
    expect(screen.getByLabelText(/^E-?mail/)).toBeInvalid();
    expect(screen.getByLabelText(/^E-?mail/)).toHaveFocus();
    expect(screen.getByLabelText(/^(Password|Senha)$/)).toHaveAccessibleDescription(password);
  });
});

describe("signed out", () => {
  it.each(["/weight", "/temperature", "/compare"] as const)(
    "%s asks to sign in",
    async (path) => {
      renderApp(path);
      expect(await screen.findByLabelText("Email")).toBeVisible();
    },
  );

  it("a guest can open the blood pressure page and Settings", async () => {
    const user = renderApp("/");
    await user.click(await screen.findByRole("link", { name: "Pressure" }));
    expect(await screen.findByRole("heading", { name: "Blood pressure" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Add a reading" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "Compare" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Settings" }));
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Sign Out" })).not.toBeInTheDocument();
  });

  it("signing out leads to the sign-in page", async () => {
    fakeSupabase.signedIn();
    const user = renderApp("/settings");
    await user.click(await screen.findByRole("button", { name: "Sign Out" }));
    expect(await screen.findByLabelText("Email")).toBeVisible();
  });
});

describe("the frame", () => {
  it.each(["/", "/pressure", "/weight", "/temperature", "/compare", "/dashboard", "/measure"] as const)(
    "is on the page published at %s, with a placeholder",
    (path) => {
      renderPublished(path);
      for (const name of ["Overview", "Pressure", "Weight", "Temp", "Compare", "Settings"]) {
        expect(screen.getByRole("link", { name })).toBeVisible();
      }
      expect(screen.getByRole("status")).toHaveTextContent("Loading");
    },
  );

  it.each([
    ["en", ["Overview", "Pressure", "Weight", "Temp", "Compare"], "Settings"],
    ["pt-BR", ["Visão geral", "Pressão", "Peso", "Temp.", "Comparar"], "Configurações"],
  ])("leads to every page with the keyboard (%s)", async (locale, tabs, settings) => {
    localStorage.setItem("locale", locale);
    fakeSupabase.signedIn();
    const user = renderApp("/settings");
    await waitFor(() => expect(document.title).toBe(`${settings} | Health Tracker`));

    for (const name of tabs) {
      const tab = await screen.findByRole("link", { name });
      while (document.activeElement !== tab) await user.tab();
      await user.keyboard("{Enter}");
      expect(tab).toHaveAttribute("aria-current", "page");
      expect(document.title).toBe(`${name} | Health Tracker`);
      expect(await screen.findByRole("heading", { level: 1 })).toBeVisible();
      act(() => (document.activeElement as HTMLElement).blur());
    }
  });

  it.each([
    ["/dashboard", "Overview"],
    ["/measure", "Blood pressure"],
  ] as const)("the old address %s leads to %s", async (path, heading) => {
    fakeSupabase.signedIn();
    renderApp(path);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeVisible();
  });

  it("the old address /measure still lets a guest record", async () => {
    const user = renderApp("/measure");
    expect((await openAdd(user)).getByLabelText(/^Systolic/)).toBeVisible();
    await user.keyboard("{Escape}");
    await panelIsClosed();
    act(() => goTo("/"));
    expect(await screen.findByLabelText("Email")).toBeVisible();
  });

  it.each([
    ["en", "Page not found", "Go to the start page", "Overview"],
    ["pt-BR", "Página não encontrada", "Ir para a página inicial", "Visão geral"],
  ])("an unknown address says so and leads on (%s)", async (locale, title, link, start) => {
    localStorage.setItem("locale", locale);
    fakeSupabase.signedIn();
    const user = renderApp("/no-such-page");
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeVisible();
    expect(document.title).toBe(`${title} | Health Tracker`);
    await user.click(screen.getByRole("link", { name: link }));
    expect(await screen.findByRole("heading", { level: 1, name: start })).toBeVisible();
  });
});
