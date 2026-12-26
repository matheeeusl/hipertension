"use client";

import { TypePage } from "@/components/shared/TypePage";
import { TemperatureForm } from "@/components/temperature/TemperatureForm";

export default function TemperaturePage() {
  return <TypePage type="temperature" form={<TemperatureForm />} />;
}
