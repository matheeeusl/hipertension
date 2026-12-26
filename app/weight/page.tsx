"use client";

import { TypePage } from "@/components/shared/TypePage";
import { WeightForm } from "@/components/weight/WeightForm";
import { WeightHistory } from "@/components/weight/WeightHistory";

export default function WeightPage() {
  return <TypePage type="weight" form={<WeightForm />} history={<WeightHistory />} />;
}
