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

type Answer = (init?: RequestInit, url?: string) => Promise<Response>;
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
  if (answer !== "hangs") return answer(init, url);
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  });
};

/** Whether another tab holds on to the session and never lets go. */
let otherTabIsStuck: boolean;

// The browser's locks, which jsdom lacks. The client uses them to take turns with other tabs.
Object.defineProperty(navigator, "locks", {
  value: {
    request: async (_name: string, _options: unknown, run: (lock: object) => unknown) =>
      otherTabIsStuck ? new Promise(() => {}) : run({}),
  },
});

const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

const open = async (path: "/" | "/weight" | "/settings") => {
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
  otherTabIsStuck = false;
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
// Not user-event, which waits on real timers.
const signIn = (email = person.email) => {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
};
const storedSession = () => localStorage.getItem("sb-localhost-auth-token");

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

describe("a list that is loading when the session ends", () => {
  const other = { id: "22222222-2222-4222-8222-222222222222", email: "other@example.com" };
  const at = new Date().toISOString();
  const readingsOf = (owner: { id: string }, count: number, weight: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `${owner.id}-${i}`, user_id: owner.id, weight, notes: null, recorded_at: at, created_at: at, updated_at: at,
    }));
  /** What the database has for the bearer of each token. Anyone else gets an empty list, not an error. */
  let rows: Record<string, unknown[]>;
  /** While set, answers wait. What is in them was decided when they were asked for. */
  let held: Promise<void> | undefined;

  const hold = () => {
    let answer = () => {};
    held = new Promise((resolve) => (answer = resolve));
    return () => {
      held = undefined;
      answer();
    };
  };

  beforeEach(() => {
    rows = {};
    held = undefined;
    network.readings = async (init, url) => {
      const token = new Headers(init?.headers).get("Authorization")!.replace("Bearer ", "");
      const all = (url!.includes("/weight_readings") && rows[token]) || [];
      const from = Number(new URL(url!).searchParams.get("offset") ?? 0);
      const part = all.slice(from, from + 1000);
      await held;
      return new Response(JSON.stringify(part), {
        status: 200,
        headers: { "content-type": "application/json", "content-range": `0-0/${all.length}` },
      });
    };
  });

  const accounts: Answer = async (init) => {
    const { email } = JSON.parse(String(init?.body ?? "{}"));
    return json(
      200,
      email === other.email
        ? { ...session(3600), access_token: "other token", user: other }
        : { ...session(3600), access_token: "token" },
    );
  };
  /** The session runs out, and the server refuses to renew it. */
  const endSession = async () => {
    const stored = JSON.parse(storedSession()!);
    localStorage.setItem(
      "sb-localhost-auth-token",
      JSON.stringify({ ...stored, expires_at: Math.floor(Date.now() / 1000) - 60 }),
    );
    network.auth = breaks(400, "refresh_token_not_found");
  };
  /** The client looks at the session again when the tab is looked at again. */
  const lookAgain = async () => {
    window.dispatchEvent(new Event("visibilitychange"));
    await wait(1);
  };
  const comeBack = async (email?: string) => {
    network.auth = accounts;
    signIn(email);
    await wait(1);
  };
  const goTo = async (name: string) => {
    fireEvent.click(screen.getByRole("link", { name }));
    await wait(1);
  };

  it("loads again by itself for the same person", async () => {
    rows.token = readingsOf(person, 3, 70.5);
    returning({ expired: false });
    await open("/settings");
    await endSession();
    await goTo("Weight");
    expect(signInForm()).toBeVisible();

    await comeBack();
    await goTo("Weight");
    expect(screen.queryByText("No weight readings yet")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByText("70.50")).not.toHaveLength(0);
  });

  it.each([
    ["the same person", undefined],
    ["another person first", other.email],
  ])("loads again by itself if it ended between two parts, with %s", async (_name, next) => {
    rows.token = readingsOf(person, 1001, 70.5);
    rows["other token"] = readingsOf(other, 2, 88);
    returning({ expired: false });
    await open("/settings");
    const answer = hold();
    await goTo("Weight");
    await endSession();
    await lookAgain();
    expect(signInForm()).toBeVisible();

    if (next) {
      network.auth = accounts;
      signIn(next);
      await wait(0);
      answer();
      await wait(1);
      await goTo("Weight");
      expect(screen.getAllByText("88.00")).not.toHaveLength(0);
      expect(screen.queryByText("70.50")).not.toBeInTheDocument();
      await endSession();
      await lookAgain();
    } else {
      answer();
      await wait(1);
    }
    await comeBack();
    await goTo("Weight");
    expect(screen.queryByText("No weight readings yet")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByText("70.50")).not.toHaveLength(0);
    expect(screen.queryByText("88.00")).not.toBeInTheDocument();
  });

  it("still says that an account without readings has none", async () => {
    returning({ expired: false });
    await open("/settings");
    await endSession();
    await goTo("Weight");
    await comeBack();
    await goTo("Weight");
    expect(screen.getByText("No weight readings yet")).toBeVisible();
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

  it("gives back what was typed when the server ends the session during a save", async () => {
    returning({ expired: false });
    await open("/weight");
    press("Add a reading");
    await wait(0.1);
    fillIn("70.5");
    network.auth = "hangs";
    await wait(3600);
    press("Save reading");
    await wait(1);
    // The pause before the next attempt, which the server then refuses.
    network.auth = breaks(400, "refresh_token_not_found");
    network.changes = breaks(401, "42501");
    await wait(14);

    expect(signInForm()).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("You were signed out");
    const [[refused]] = sent as { id: string }[][];

    network.auth = works;
    network.changes = async () => json(201, { ...saved, id: refused.id, weight: 70.5 });
    signIn();
    await wait(1);
    expect(screen.getByLabelText("Weight (kg)")).toHaveValue("70.5");
    expect(screen.getByRole("alert")).toHaveTextContent("couldn't confirm that this was saved");
    press("Save reading");
    await wait(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });
});

describe("signing out", () => {
  const signOut = () => fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));

  it.each([
    ["the session has run out and can't be renewed", 3700, "hangs"],
    ["the session has run out and the connection is down", 3700, isDown],
    ["the server can't be told", 0, "hangs"],
    ["the server fails", 0, breaks(500)],
  ] as const)("still works on this device when %s", async (_name, seconds, problem) => {
    returning({ expired: false });
    await open("/settings");
    network.auth = problem;
    await wait(seconds);
    signOut();
    await wait(11);

    expect(signInForm()).toBeVisible();
    expect(storedSession()).toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // Nothing left over signs the person in again.
    network.auth = works;
    await wait(120);
    expect(signInForm()).toBeVisible();
    expect(storedSession()).toBeNull();
  });

  it("says so when it can't, and can be tried again", async () => {
    returning({ expired: false });
    await open("/settings");
    otherTabIsStuck = true;
    signOut();
    await wait(1);
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeDisabled();
    await wait(10);
    expect(screen.getByText(/Couldn't sign out\. Check your connection/)).toBeInTheDocument();

    otherTabIsStuck = false;
    signOut();
    await wait(1);
    expect(signInForm()).toBeVisible();
    expect(storedSession()).toBeNull();
  });

  it("isn't undone by a renewal that is answered later", async () => {
    returning({ expired: false });
    await open("/settings");
    // Like a request that the browser can no longer call off.
    let answer = () => {};
    network.auth = () => new Promise((resolve) => (answer = () => resolve(json(200, session(3600)))));
    await wait(3700);
    signOut();
    await wait(11);
    expect(signInForm()).toBeVisible();

    answer();
    await wait(5);
    expect(signInForm()).toBeVisible();
    expect(storedSession()).toBeNull();
  });
});

describe("signing in", () => {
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
