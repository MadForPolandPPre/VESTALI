"use client";

import { createContext, useContext } from "react";
import { Bookmark } from "lucide-react";
import { useLoginRequired } from "@/components/shared/login-required-dialog";
import { Button } from "@/components/ui/button";

type NotizieGuest = { askToLogin: (reason: string) => void };

const GuestContext = createContext<NotizieGuest | null>(null);

/**
 * Guests can read all of Notizie. Saving and "read" marks need an account:
 * inside this provider they open the "Serve un account" dialog instead.
 */
export function NotizieGuestProvider({ isGuest, children }: { isGuest: boolean; children: React.ReactNode }) {
  const { askToLogin, loginDialog } = useLoginRequired();
  if (!isGuest) return <>{children}</>;
  return (
    <GuestContext.Provider value={{ askToLogin }}>
      {children}
      {loginDialog}
    </GuestContext.Provider>
  );
}

/** Null for members. */
export function useNotizieGuest() {
  return useContext(GuestContext);
}

/** "Da leggere dopo" in the page header, for guests. */
export function GuestSavedButton() {
  const guest = useNotizieGuest();
  return (
    <Button variant="outline" onClick={() => guest?.askToLogin("per salvare le notizie da leggere dopo")}>
      <Bookmark aria-hidden="true" />
      Da leggere dopo
    </Button>
  );
}
