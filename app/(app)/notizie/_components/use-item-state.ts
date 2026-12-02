"use client";

import { useEffect, useState, useTransition } from "react";
import type { ItemSnapshot } from "../_lib/types";
import { setRead, setSaved } from "../actions";
import { useNotizieGuest } from "./guest-context";

/** Saved / read state of one item, updated at once on screen and confirmed by the server. */
export function useItemState(snapshot: ItemSnapshot, initialSaved: boolean, initialRead: boolean) {
  const [saved, setSavedState] = useState(initialSaved);
  const [read, setReadState] = useState(initialRead);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const guest = useNotizieGuest(); // null for members

  // Keep in step with the server after a refresh.
  useEffect(() => setSavedState(initialSaved), [initialSaved]);
  useEffect(() => setReadState(initialRead), [initialRead]);

  function report(ok: boolean, message: string) {
    setFailed(!ok);
    setStatus(ok ? message : "Non è stato possibile salvare la scelta. Riprova.");
  }

  function toggleSaved() {
    if (guest) return guest.askToLogin("per salvare le notizie da leggere dopo");
    const next = !saved;
    setSavedState(next);
    startTransition(async () => {
      const { ok } = await setSaved({ saved: next, item: snapshot });
      if (!ok) setSavedState(!next);
      report(ok, next ? "Salvato in «Da leggere dopo»." : "Tolto da «Da leggere dopo».");
    });
  }

  function toggleRead() {
    if (guest) return guest.askToLogin("per segnare le notizie che hai letto");
    const next = !read;
    setReadState(next);
    startTransition(async () => {
      const { ok } = await setRead({ read: next, key: snapshot.key });
      if (!ok) setReadState(!next);
      report(ok, next ? "Segnato come letto." : "Segnato come da leggere.");
    });
  }

  /** Called when the person opens the item: it counts as read. Quiet, no message. */
  function markOpened() {
    if (guest || read) return; // guests: the link opens normally, nothing is recorded
    setReadState(true);
    startTransition(async () => {
      const { ok } = await setRead({ read: true, key: snapshot.key });
      if (!ok) setReadState(false);
    });
  }

  return { saved, read, status, failed, pending, toggleSaved, toggleRead, markOpened };
}
