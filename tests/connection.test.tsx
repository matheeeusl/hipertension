import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectionFetch } from "@/utils/connection";
import { findReading } from "./support/history";
import { renderApp } from "./support/renderApp";
import { supabaseClient } from "./support/supabaseClient";

/**
 * Checking sign-in on a bad connection. These tests use the real Supabase client
 * with a stand-in for the network, because the client's own retries, waiting and
 * idea of "signed out" are what the app has to cope with.
 */

type Answer = () => Promise<Response>;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const person = { id: "11111111-1111-4111-8111-111111111111", email: "me@example.com" };
const session = (expiresIn: number) => ({
  access_token: "token",
  refresh_token: "refresh",
  token_type: "bearer",
  expires_in: expiresIn,
  expires_at: Math.floor(Date.now() / 1000) + expiresIn,
  user: person,
});

const works: Answer = async () => json(200, session(3600));
const isDown: Answer = async () => {
  throw new TypeError("Failed to fetch");
};
const breaks =
  (status: number, code = "unexpected_failure"): Answer =>
  async () =>
    json(status, { error_code: code, msg: "Problem" });

/** How the network answers each kind of request: signing in, loading, changing. "hangs" gives no answer at all. */
let network: { auth: Answer | "hangs"; readings: Answer | "hangs"; changes: Answer | "hangs" };

/** The body of each change that reached the network. */
let sent: unknown[];

const send = (url: string, init?: RequestInit) => {
  // Like the browser, which sends nothing that was called off before.
  if (init?.signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  const answer = url.includes("/auth/v1/")
    ? network.auth
    : (init?.method ?? "GET") === "GET"
      ? network.readings
      : network.changes;
  if (!url.includes("/auth/v1/") && init?.body) sent.push(JSON.parse(String(init.body)));
  if (answer !== "hangs") return answer();
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  });
};

const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

const open = async (path: "/" | "/weight") => {
  // A new client, as on a new page, starts from what the browser has stored.
  supabaseClient.current = createClient("http://localhost:1", "anon", {
    global: { fetch: connectionFetch },
  });
  renderApp(path);
  await wait(0);
};

const returning = ({ expired }: { expired: boolean }) =>
  localStorage.setItem("sb-localhost-auth-token", JSON.stringify(session(expired ? -60 : 3600)));

beforeEach(() => {
  vi.useFakeTimers();
  network = { auth: works, readings: async () => json(200, []), changes: works };
  sent = [];
  vi.stubGlobal("fetch", (url: string | URL, init?: RequestInit) => send(String(url), init));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  // Animation frames, with which the store announces changes, stop for good if one is left on a fake timer.
  if (vi.isFakeTimers()) vi.advanceTimersByTime(100);
  vi.useRealTimers();
});

const tryAgain = () => screen.getByRole("button", { name: "Try again" });
const signInForm = () => screen.queryByLabelText("Email");

describe("opening the app with a session that has to be renewed", () => {
  beforeEach(() => returning({ expired: true }));

  it("shows the frame and a placeholder, then the page", async () => {
    network.auth = "hangs";
    await open("/");

    expect(screen.getByRole("link", { name: "Pressure" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(signInForm()).not.toBeInTheDocument();
  });

  it.each([
    ["is down", isDown],
    ["gives no answer", "hangs"],
    ["has a server that is unavailable", breaks(503)],
    ["has a server that fails", breaks(500)],
    ["refuses too many requests", breaks(429, "over_request_rate_limit")],
  ] as const)("recovers with Try again when the connection %s", async (_name, problem) => {
    network.auth = problem;
    await open("/weight");
    await wait(9);

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't connect");
    expect(screen.getByRole("link", { name: "Weight" })).toHaveAttribute("aria-current", "page");
    expect(signInForm()).not.toBeInTheDocument();

    network.auth = works;
    act(() => tryAgain().click());
    await wait(0.5);

    expect(screen.getByRole("heading", { name: "Weight" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says so again if trying again doesn't help, however long it lasts", async () => {
    network.auth = isDown;
    await open("/");
    await wait(9);

    network.auth = "hangs";
    act(() => tryAgain().click());
    await wait(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
    await wait(9);
    expect(tryAgain()).toBeVisible();

    await wait(120);
    expect(tryAgain()).toBeVisible();
    expect(signInForm()).not.toBeInTheDocument();
  });

  it("recovers by itself when the connection returns", async () => {
    network.auth = isDown;
    await open("/");
    await wait(9);
    expect(tryAgain()).toBeVisible();

    network.auth = works;
    await wait(6);

    expect(screen.getByRole("heading", { name: "Overview" })).toBeVisible();
  });

  it("asks to sign in when the server says the session is over", async () => {
    network.auth = breaks(400, "refresh_token_not_found");
    await open("/weight");
    await wait(1);

    expect(signInForm()).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains it in Portuguese", async () => {
    localStorage.setItem("locale", "pt-BR");
    network.auth = isDown;
    await open("/");
    await wait(9);

    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível conectar");
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  });
});

describe("loading readings", () => {
  it("offers Try again when they never arrive", async () => {
    returning({ expired: false });
    network.readings = "hangs";
    await open("/weight");
    expect(screen.getByRole("status")).toBeInTheDocument();
    await wait(16);
    vi.useRealTimers();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Weight" })).toBeVisible();

    const at = new Date().toISOString();
    network.readings = async () =>
      json(200, [{ id: "1", user_id: person.id, weight: 70.5, notes: null, recorded_at: at, created_at: at, updated_at: at }]);
    act(() => tryAgain().click());

    expect(await findReading("70.50 kg")).toBeVisible();
  });
});

describe("saving a reading", () => {
  const fillIn = (weight: string) =>
    fireEvent.change(screen.getByLabelText("Weight (kg)"), { target: { value: weight } });
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const at = new Date().toISOString();
  const saved = { user_id: person.id, notes: null, recorded_at: at, created_at: at, updated_at: at };

  it("stops waiting for an answer that never comes, and can be repeated", async () => {
    returning({ expired: false });
    network.changes = "hangs";
    await open("/weight");
    press("Add a reading");
    await wait(0.1);
    fillIn("70.5");
    press("Save reading");
    await wait(1);
    expect(screen.getByRole("button", { name: "Saving..." })).toBeVisible();
    await wait(15);

    expect(screen.getByRole("alert")).toHaveTextContent("couldn't confirm that this was saved");
    expect(screen.getByLabelText("Weight (kg)")).toHaveValue("70.5");

    network.changes = async () => json(201, { ...saved, id: "1", weight: 70.5 });
    press("Save reading");
    await wait(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toHaveLength(2);
    const [[first], [second]] = sent as { id: string }[][];
    expect(second).toEqual(first);
    expect(first.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("doesn't send a save later that it gave up on while the sign-in was being renewed", async () => {
    returning({ expired: false });
    await open("/weight");
    press("Add a reading");
    await wait(0.1);
    fillIn("70.5");
    // Opened long ago: the session has run out and can't be renewed.
    network.auth = "hangs";
    await wait(3600);
    press("Save reading");
    await wait(16);
    expect(screen.getByRole("alert")).toHaveTextContent("couldn't confirm that this was saved");

    network.auth = works;
    await wait(20);
    expect(sent).toEqual([]);
  });
});

describe("signing in", () => {
  // user-event waits on real timers.
  const signIn = () => {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "me@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
  };

  it("explains a connection problem, keeps what was typed and works when repeated", async () => {
    network.auth = isDown;
    await open("/");
    signIn();
    await wait(0.1);

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't connect");
    expect(screen.getByLabelText("Password")).toHaveValue("secret123");

    network.auth = works;
    act(() => tryAgain().click());
    await wait(0.1);
    expect(screen.getByRole("heading", { name: "Overview" })).toBeVisible();
  });

  it("stops waiting for a connection that gives no answer", async () => {
    network.auth = "hangs";
    await open("/");
    signIn();
    await wait(1);
    expect(screen.getByRole("button", { name: "Signing in..." })).toBeDisabled();
    await wait(15);

    expect(tryAgain()).toBeEnabled();
  });
});
