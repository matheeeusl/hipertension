import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { accountReadingsApi } from "@/api/accountReadings";
import { store } from "@/store";
import { fakeSupabase } from "./fakeSupabase";
import { resetSupabaseClient } from "./supabaseClient";

vi.mock("@/utils/supabaseClientBrowser", async () => {
  const { supabaseClient } = await import("./supabaseClient");
  return {
    get default() {
      return supabaseClient.current;
    },
  };
});
vi.mock("next/navigation", () => import("./router"));
vi.mock("next/link", () => import("./link"));

// Browser features that jsdom lacks.
vi.stubGlobal("matchMedia", (query: string) => ({
  matches: false,
  media: query,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

beforeEach(() => {
  vi.stubGlobal("fetch", () => {
    throw new Error("Tests must not use the network");
  });
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  store.dispatch(accountReadingsApi.util.resetApiState());
  fakeSupabase.reset();
  resetSupabaseClient();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});
