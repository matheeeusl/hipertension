"use client";

import { TypePage } from "@/components/shared/TypePage";
import { TemperatureForm } from "@/components/temperature/TemperatureForm";
import { TemperatureHistory } from "@/components/temperature/TemperatureHistory";

export default function TemperaturePage() {
  return (
    <TypePage type="temperature" form={<TemperatureForm />} history={<TemperatureHistory />} />
  );
}
