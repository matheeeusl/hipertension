"use client";

import { History } from "@/components/history/History";
import { LocalReadingsView } from "@/components/measure/LocalReadingsView";
import { Measure } from "@/components/measure/Measure";
import { TypePage } from "@/components/shared/TypePage";
import { useGuestReadings } from "@/hooks/useGuestReadings";

const GuestPressure = () => {
  const { readings, addReading, deleteReading } = useGuestReadings();
  return (
    <>
      <Measure onSave={addReading} />
      <LocalReadingsView readings={readings} onDelete={deleteReading} />
    </>
  );
};

export default function PressurePage() {
  return (
    <TypePage
      type="bloodPressure"
      form={<Measure />}
      history={<History />}
      guest={<GuestPressure />}
    />
  );
}
