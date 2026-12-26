"use client";

import { ReactNode } from "react";
import { useAccountReadings } from "@/api/accountReadings";
import { SignInGate } from "@/components/auth/SignInGate";
import { ReadingHistory } from "@/components/history/ReadingHistory";
import { LatestReading } from "@/components/type/LatestReading";
import { useLocale } from "@/contexts/LocaleContext";
import type { Reading } from "@/interfaces/Reading";
import type { MeasurementType } from "@/utils/measurementTypes";
import { BPCitationFooter } from "./BPCitationFooter";
import { PageState } from "./PageState";
import { LatestPlaceholder, PagePlaceholder, ReadingsPlaceholder } from "./placeholders";

const Layout = ({ type, children }: { type: MeasurementType; children: ReactNode }) => {
  const { t } = useLocale();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.measurementTypes[type]}</h1>
      {children}
    </div>
  );
};

interface BodyProps {
  type: MeasurementType;
  /** All readings of the type, newest first. */
  readings: Reading[];
  isLoading?: boolean;
  failed?: boolean;
  retry?: () => void;
}

/** The latest reading and the history of one type. Knows nothing about where the readings come from. */
export const TypePageBody = ({
  type,
  readings,
  isLoading = false,
  failed = false,
  retry = () => {},
}: BodyProps) => (
  <>
    <PageState loading={isLoading} failed={failed} retry={retry} placeholder={<LatestPlaceholder />}>
      <LatestReading type={type} readings={readings} />
    </PageState>
    {isLoading && (
      <div aria-hidden>
        <ReadingsPlaceholder />
      </div>
    )}
    {readings.length > 0 && <ReadingHistory type={type} readings={readings} />}
    {type === "bloodPressure" && <BPCitationFooter />}
  </>
);

const AccountReadings = ({ type }: { type: MeasurementType }) => (
  <TypePageBody type={type} {...useAccountReadings(type)} />
);

interface Props {
  type: MeasurementType;
  /** What guests see. Without it, they go to the sign-in page. */
  guest?: ReactNode;
}

/** The page of one measurement type. */
export const TypePage = ({ type, guest }: Props) => (
  <SignInGate placeholder={<PagePlaceholder />} guest={guest && <Layout type={type}>{guest}</Layout>}>
    <Layout type={type}>
      <AccountReadings type={type} />
    </Layout>
  </SignInGate>
);
