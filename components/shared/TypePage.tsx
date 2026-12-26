"use client";

import { ReactNode } from "react";
import { useAccountReadings } from "@/api/accountReadings";
import { SignInGate } from "@/components/auth/SignInGate";
import { Graph } from "@/components/graph/Graph";
import { useLocale } from "@/contexts/LocaleContext";
import type { MeasurementType } from "@/utils/measurementTypes";
import { PageState } from "./PageState";
import { PagePlaceholder, ReadingsPlaceholder } from "./placeholders";

interface Props {
  type: MeasurementType;
  form: ReactNode;
  history: ReactNode;
  /** What guests see. Without it, they go to the sign-in page. */
  guest?: ReactNode;
}

const Layout = ({ type, children }: { type: MeasurementType; children: ReactNode }) => {
  const { t } = useLocale();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.measurementTypes[type]}</h1>
      {children}
    </div>
  );
};

const AccountReadings = ({ type, form, history }: Props) => {
  const { isLoading, failed, retry } = useAccountReadings(type);
  return (
    <>
      {form}
      <PageState
        loading={isLoading}
        failed={failed}
        retry={retry}
        placeholder={<ReadingsPlaceholder />}
      >
        <div className="space-y-6">
          <Graph />
          {history}
        </div>
      </PageState>
    </>
  );
};

/** The page of one measurement type. Holds the earlier form, chart and history until the new ones exist. */
export const TypePage = (props: Props) => (
  <SignInGate
    placeholder={<PagePlaceholder />}
    guest={props.guest && <Layout type={props.type}>{props.guest}</Layout>}
  >
    <Layout type={props.type}>
      <AccountReadings {...props} />
    </Layout>
  </SignInGate>
);
