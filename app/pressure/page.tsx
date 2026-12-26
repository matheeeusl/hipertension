"use client";

import { LocalReadingsView } from "@/components/measure/LocalReadingsView";
import { TypePage } from "@/components/shared/TypePage";
import { LatestReading } from "@/components/type/LatestReading";
import { useGuestReadings } from "@/hooks/useGuestReadings";

const GuestPressure = () => {
  const { readings, deleteReading } = useGuestReadings();
  // Without readings, this says so.
  if (readings.length === 0) return <LatestReading type="bloodPressure" readings={readings} />;
  return <LocalReadingsView readings={readings} onDelete={deleteReading} />;
};

export default function PressurePage() {
  return <TypePage type="bloodPressure" guest={<GuestPressure />} />;
}
