import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import ComparePage from "@/app/compare/page";
import OldDashboardPage from "@/app/dashboard/page";
import OldMeasurePage from "@/app/measure/page";
import NotFoundPage from "@/app/not-found";
import OverviewPage from "@/app/page";
import PressurePage from "@/app/pressure/page";
import SettingsPage from "@/app/settings/page";
import TemperaturePage from "@/app/temperature/page";
import WeightPage from "@/app/weight/page";
import { AppFrame } from "@/components/nav/AppFrame";
import { Toasts } from "@/components/shared/Toasts";
import Wrapper from "@/components/wrapper/wrapper";
import { goTo, usePathname } from "./router";

const pages = {
  "/": OverviewPage,
  "/pressure": PressurePage,
  "/weight": WeightPage,
  "/temperature": TemperaturePage,
  "/compare": ComparePage,
  "/settings": SettingsPage,
  "/dashboard": OldDashboardPage,
  "/measure": OldMeasurePage,
  "/no-such-page": NotFoundPage,
};

const CurrentPage = () => {
  const path = usePathname();
  const Page = pages[path as keyof typeof pages];
  if (!Page) throw new Error(`renderApp: no page for "${path}"`);
  return <Page />;
};

/** Like `app/layout.tsx`, without fonts and styles. */
const app = (
  <Wrapper>
    <AppFrame>
      <CurrentPage />
    </AppFrame>
    <Toasts />
  </Wrapper>
);

/** Opens the app at an address. */
export const renderApp = (path: keyof typeof pages) => {
  goTo(path);
  render(app);
  return userEvent.setup();
};

/** Shows the page as it is published, before any script runs. */
export const renderPublished = (path: keyof typeof pages) => {
  goTo(path);
  document.body.innerHTML = renderToString(app);
};

/** Opens a page the way a visitor does: as it is published, then taken over by the script. */
export const hydratePublished = (path: keyof typeof pages) => {
  goTo(path);
  const container = document.createElement("div");
  container.innerHTML = renderToString(app);
  document.body.append(container);
  render(app, { container, hydrate: true });
  return userEvent.setup();
};
