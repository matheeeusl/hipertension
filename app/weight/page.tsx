"use client";

import { TypePage } from "@/components/shared/TypePage";
import { WeightForm } from "@/components/weight/WeightForm";

export default function WeightPage() {
  return <TypePage type="weight" form={<WeightForm />} />;
}
