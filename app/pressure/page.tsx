"use client";

import { GuestNotice } from "@/components/guest/GuestNotice";
import { TypePage, TypePageBody } from "@/components/shared/TypePage";
import { useGuestReadings } from "@/hooks/useGuestReadings";

const GuestPressure = () => (
  <>
    <GuestNotice />
    <TypePageBody type="bloodPressure" readings={useGuestReadings()} />
  </>
);

export default function PressurePage() {
  return <TypePage type="bloodPressure" guest={<GuestPressure />} />;
}
