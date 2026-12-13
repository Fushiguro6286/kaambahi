"use client";

import { useEffect } from "react";
import { isLocalhost, tamperDay47 } from "@/lib/demo";
import { loadWorker } from "@/lib/ledger";

/** Demo hotkeys, localhost + demo data only. T = tamper day 47 (no re-hash). */
export default function DemoKeys() {
  useEffect(() => {
    if (!isLocalhost()) return;
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!loadWorker()?.demo) return;
      if (e.key === "t" || e.key === "T") tamperDay47();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);
  return null;
}
