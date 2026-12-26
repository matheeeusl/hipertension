import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { bloodPressureApi } from "@/api/bloodPressureApi";
import { temperatureApi } from "@/api/temperatureApi";
import { weightApi } from "@/api/weightApi";
import { store } from "@/store";
import { fakeSupabase } from "./fakeSupabase";

vi.mock("@/utils/supabaseClientBrowser", async () => ({
  default: (await import("./fakeSupabase")).client,
}));
vi.mock("next/navigation", () => import("./router"));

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
  store.dispatch(bloodPressureApi.util.resetApiState());
  store.dispatch(weightApi.util.resetApiState());
  store.dispatch(temperatureApi.util.resetApiState());
  fakeSupabase.reset();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});
