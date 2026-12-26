import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import DashboardPage from "@/app/dashboard/page";
import MeasurePage from "@/app/measure/page";
import HomePage from "@/app/page";
import { GuestReadingsOffer } from "@/components/measure/GuestReadingsOffer";
import { NavMenu } from "@/components/nav/NavMenu";
import Wrapper from "@/components/wrapper/wrapper";
import { goTo, usePathname } from "./router";

const pages = {
  "/": HomePage,
  "/measure": MeasurePage,
  "/dashboard": DashboardPage,
};

const CurrentPage = () => {
  const path = usePathname();
  const Page = pages[path as keyof typeof pages];
  if (!Page) throw new Error(`renderApp: no page for "${path}"`);
  return <Page />;
};

/** Opens the app at an address, like `app/layout.tsx` but without fonts and styles. */
export const renderApp = (path: keyof typeof pages) => {
  goTo(path);
  render(
    <Wrapper>
      <NavMenu />
      <GuestReadingsOffer />
      <CurrentPage />
      <Toaster />
    </Wrapper>,
  );
  return userEvent.setup();
};
