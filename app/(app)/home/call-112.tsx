"use client";

import { EmergencyCall } from "./emergency-call";

/** "Chiama 112": asks for confirmation, then opens the phone dialer. Nothing else. */
export function Call112({ size = "default", className }: { size?: "default" | "lg"; className?: string }) {
  return <EmergencyCall service="112" size={size} className={className} />;
}
