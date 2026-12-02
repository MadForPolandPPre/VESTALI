"use client";

import { createContext, useContext, useState } from "react";

/**
 * While the voice card is busy (understanding, confirming, correcting), other buttons step aside
 * so the screen keeps one main action: "Mostra tutto" and the advice card's "Ascolta" hide.
 */
const VoiceBusyContext = createContext<{ busy: boolean; setBusy: (busy: boolean) => void }>({
  busy: false,
  setBusy: () => {},
});

export function VoiceBusyProvider({ children }: { children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  return <VoiceBusyContext.Provider value={{ busy, setBusy }}>{children}</VoiceBusyContext.Provider>;
}

export function useVoiceBusy() {
  return useContext(VoiceBusyContext);
}
