import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "./support/fakeSupabase";
import { findReading, queryReading } from "./support/history";
import { openAdd } from "./support/panel";
import { renderApp } from "./support/renderApp";
import { goTo } from "./support/router";

type User = ReturnType<typeof renderApp>;

const TABLE = "blood_pressure_readings";

const record = async (user: User, systolic: number, diastolic: number, notes?: string) => {
  const panel = await openAdd(user);
  await user.type(panel.getByLabelText("Systolic (upper)"), String(systolic));
  await user.type(panel.getByLabelText("Diastolic (lower)"), String(diastolic));
  if (notes) await user.type(panel.getByLabelText("Notes (optional)"), notes);
  await user.click(panel.getByRole("button", { name: "Save reading" }));
  await findReading(`${systolic}/${diastolic} mmHg`);
};

const recordThree = async (user: User) => {
  await record(user, 121, 71);
  await record(user, 122, 72);
  await record(user, 123, 73);
};

const signIn = async (user: User, account: { email: string; password: string }) => {
  act(() => goTo("/"));
  await user.type(await screen.findByLabelText("Email"), account.email);
  await user.type(screen.getByLabelText("Password"), account.password);
  await user.click(screen.getByRole("button", { name: "Sign In" }));
};

const signOut = async (user: User) => {
  act(() => goTo("/settings"));
  await user.click(await screen.findByRole("button", { name: "Sign Out" }));
  await screen.findByLabelText("Email");
};

/** Loads the app again in the same tab. */
const reload = (path: Parameters<typeof renderApp>[0]) => {
  cleanup();
  return renderApp(path);
};

const offer = (name: string | RegExp) => screen.findByRole("alertdialog", { name });
const offerIsGone = () =>
  waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());

const systolicIn = (userId: string) =>
  fakeSupabase
    .readings(TABLE)
    .filter((reading) => reading.user_id === userId)
    .map((reading) => reading.systolic_pressure)
    .sort();

afterEach(() => {
  vi.useRealTimers();
});

describe("guest readings after signing in", () => {
  it("move only once the person confirms, with their time and notes", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-04T08:15:00Z") });
    const account = fakeSupabase.addAccount("me@example.com");
    const user = renderApp("/pressure");
    await record(user, 131, 82, "after coffee");
    vi.setSystemTime(new Date("2026-03-04T19:40:00Z"));

    await signIn(user, account);

    const dialog = await offer("Add 1 reading to your account?");
    expect(dialog).toHaveTextContent("me@example.com");
    expect(fakeSupabase.readings(TABLE)).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Add" }));

    await offerIsGone();
    act(() => goTo("/pressure"));
    expect(await findReading("131/82 mmHg")).toBeVisible();
    const [moved, ...others] = fakeSupabase.readings(TABLE);
    expect(others).toEqual([]);
    expect(moved).toMatchObject({
      user_id: account.id,
      systolic_pressure: 131,
      diastolic_pressure: 82,
      notes: "after coffee",
    });
    expect(new Date(moved.recorded_at)).toEqual(new Date("2026-03-04T08:15:00Z"));
  });

  it("stay in the tab when the person says not now, and can still be added later", async () => {
    const account = fakeSupabase.addAccount();
    let user = renderApp("/pressure");
    await recordThree(user);
    await signIn(user, account);

    await user.click(
      within(await offer("Add 3 readings to your account?")).getByRole("button", { name: "Not now" }),
    );
    await offerIsGone();

    // Loading the page again doesn't repeat the question, but the readings can still be reached.
    user = reload("/");
    expect(await screen.findByText("3 readings are only in this tab.")).toBeVisible();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(fakeSupabase.readings(TABLE)).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Add to account" }));
    await user.click(
      within(await offer("Add 3 readings to your account?")).getByRole("button", { name: "Add" }),
    );
    await waitFor(() => expect(systolicIn(account.id)).toEqual([121, 122, 123]));
  });

  it("can be reached with the keyboard right after saying not now", async () => {
    const account = fakeSupabase.addAccount();
    const user = renderApp("/pressure");
    await record(user, 131, 82);
    await signIn(user, account);
    await offer("Add 1 reading to your account?");
    await user.keyboard("{Escape}");
    await offerIsGone();
    await waitFor(() => expect(screen.getByRole("button", { name: "Add to account" })).toHaveFocus());

    await user.keyboard("{Enter}");
    await offer("Add 1 reading to your account?");
    await user.keyboard("{Escape}");
    await offerIsGone();
    await waitFor(() => expect(screen.getByRole("button", { name: "Add to account" })).toHaveFocus());
  });

  it("are still listed for a guest after declining and signing out, and offered at the next sign-in", async () => {
    const account = fakeSupabase.addAccount();
    const user = renderApp("/pressure");
    await record(user, 131, 82);
    await signIn(user, account);
    await offer("Add 1 reading to your account?");
    await user.keyboard("{Escape}");
    await offerIsGone();
    await signOut(user);

    act(() => goTo("/pressure"));
    expect(await findReading("131/82 mmHg")).toBeVisible();

    await signIn(user, account);
    expect(await offer("Add 1 reading to your account?")).toBeVisible();
  });

  it("are offered at the first sign-in after creating an account", async () => {
    const user = renderApp("/pressure");
    await record(user, 131, 82);
    act(() => goTo("/"));
    await user.click(await screen.findByRole("button", { name: /Sign up/ }));
    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: "Create Account" }));
    await screen.findByText(/Account created!/);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Already have an account/ }));
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    expect(await offer("Add 1 reading to your account?")).toBeVisible();
  });

  it.each(["/", "/pressure", "/settings"] as const)(
    "are offered when the page opens at %s already signed in",
    async (path) => {
      const account = fakeSupabase.addAccount();
      await record(renderApp("/pressure"), 131, 82);
      cleanup();
      fakeSupabase.switchTo(account);

      renderApp(path);

      expect(await offer("Add 1 reading to your account?")).toBeVisible();
      expect(fakeSupabase.readings(TABLE)).toEqual([]);
    },
  );

  it("are not mentioned when the tab holds none", async () => {
    fakeSupabase.signedIn();
    renderApp("/");

    await screen.findByRole("heading", { name: "Overview" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.queryByText(/in this tab/)).not.toBeInTheDocument();
  });

  it("that fail stay in the tab and can be retried without duplicates", async () => {
    const account = fakeSupabase.addAccount();
    const user = renderApp("/pressure");
    await recordThree(user);
    await signIn(user, account);
    fakeSupabase.failNext(TABLE, "insert");
    fakeSupabase.failNext(TABLE, "insert");

    await user.click(within(await offer(/^Add 3/)).getByRole("button", { name: "Add" }));

    const dialog = await offer("Some readings weren't added");
    expect(dialog).toHaveTextContent("2 readings couldn't be added. They're still in this tab.");
    expect(systolicIn(account.id)).toHaveLength(1);

    await user.click(within(dialog).getByRole("button", { name: "Try again" }));

    await offerIsGone();
    expect(systolicIn(account.id)).toEqual([121, 122, 123]);
    expect(await screen.findByText(`2 readings added to ${account.email}`)).toBeInTheDocument();
  });

  it("that fail are offered again after a page reload", async () => {
    const account = fakeSupabase.addAccount();
    let user = renderApp("/pressure");
    await recordThree(user);
    await signIn(user, account);
    fakeSupabase.failNext(TABLE, "insert");
    await user.click(within(await offer(/^Add 3/)).getByRole("button", { name: "Add" }));
    await offer("Some readings weren't added");

    user = reload("/");
    await user.click(
      within(await offer("Add 1 reading to your account?")).getByRole("button", { name: "Add" }),
    );

    await waitFor(() => expect(systolicIn(account.id)).toEqual([121, 122, 123]));
  });

  it("saved without the app hearing back are recognised, keeping later edits", async () => {
    const account = fakeSupabase.addAccount();
    const user = renderApp("/pressure");
    await record(user, 131, 82, "original");
    await signIn(user, account);
    fakeSupabase.loseNextResponse(TABLE, "insert");
    await user.click(within(await offer(/^Add 1/)).getByRole("button", { name: "Add" }));

    const dialog = await offer("Some readings weren't added");
    expect(dialog).toHaveTextContent("1 reading couldn't be added. It's still in this tab.");

    // Meanwhile the saved reading is edited on another device.
    fakeSupabase.edit(TABLE, account.id, { notes: "edited" });
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));

    await offerIsGone();
    expect(fakeSupabase.readings(TABLE)).toMatchObject([{ systolic_pressure: 131, notes: "edited" }]);
    await signOut(user);
    act(() => goTo("/pressure"));
    await screen.findByText("No blood pressure readings yet");
    expect(queryReading("131/82 mmHg")).not.toBeInTheDocument();
  });

  it("stay in the tab when a retry can't check whether they were saved", async () => {
    const account = fakeSupabase.addAccount();
    const user = renderApp("/pressure");
    await record(user, 131, 82);
    await signIn(user, account);
    fakeSupabase.loseNextResponse(TABLE, "insert");
    await user.click(within(await offer(/^Add 1/)).getByRole("button", { name: "Add" }));
    const dialog = await offer("Some readings weren't added");

    fakeSupabase.fail(TABLE, "select");
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));

    expect(await screen.findByText(/^1 reading couldn't be added/)).toBeVisible();
    expect(fakeSupabase.readings(TABLE)).toHaveLength(1);
  });

  it("are never added to an account the person didn't confirm", async () => {
    const mine = fakeSupabase.addAccount("me@example.com");
    const other = fakeSupabase.addAccount("other@example.com");
    const user = renderApp("/pressure");
    await recordThree(user);
    await signIn(user, mine);
    fakeSupabase.failNext(TABLE, "insert");
    await user.click(within(await offer(/^Add 3/)).getByRole("button", { name: "Add" }));
    await offer("Some readings weren't added");

    act(() => fakeSupabase.switchTo(other));

    const dialog = await offer("Add 1 reading to your account?");
    expect(dialog).toHaveTextContent("other@example.com");
    expect(systolicIn(other.id)).toEqual([]);
    expect(systolicIn(mine.id)).toHaveLength(2);
  });

  it("already in another account are neither copied nor retried", async () => {
    const mine = fakeSupabase.addAccount("me@example.com");
    const other = fakeSupabase.addAccount("other@example.com");
    const user = renderApp("/pressure");
    await record(user, 131, 82);
    await signIn(user, mine);
    fakeSupabase.loseNextResponse(TABLE, "insert");
    await user.click(within(await offer(/^Add 1/)).getByRole("button", { name: "Add" }));
    await offer("Some readings weren't added");
    act(() => fakeSupabase.switchTo(other));

    await user.click(
      within(await offer("Add 1 reading to your account?")).getByRole("button", { name: "Add" }),
    );

    const dialog = await offer("Some readings weren't added");
    expect(dialog).toHaveTextContent("1 reading is already in another account");
    expect(within(dialog).queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(systolicIn(other.id)).toEqual([]);
    expect(systolicIn(mine.id)).toEqual([131]);
  });

  it("can be recorded and added where the browser has no crypto.randomUUID", async () => {
    const account = fakeSupabase.addAccount();
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    const user = renderApp("/pressure");
    await record(user, 131, 82);
    Reflect.deleteProperty(crypto, "randomUUID");
    expect(crypto.randomUUID).toBeTypeOf("function");
    await signIn(user, account);

    await user.click(within(await offer(/^Add 1/)).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(systolicIn(account.id)).toEqual([131]));
  });

  it("are offered in Portuguese", async () => {
    const account = fakeSupabase.addAccount();
    await record(renderApp("/pressure"), 131, 82);
    cleanup();
    localStorage.setItem("locale", "pt-BR");
    fakeSupabase.switchTo(account);
    renderApp("/");

    expect(await offer("Adicionar 1 medição à sua conta?")).toBeVisible();
  });
});
