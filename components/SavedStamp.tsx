"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

/** A rubber-stamp "SAVED" that thumps onto the screen for a moment each time an entry is signed. `at` changes on every save. */
export default function SavedStamp({ at }: { at: number }) {
  const tx = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!at) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 1700);
    return () => clearTimeout(t);
  }, [at]);
  if (!show) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] grid place-items-center">
      <div className="saved-stamp">
        <span className="font-serif text-4xl font-extrabold leading-none">{tx("saved")}</span>
        <span className="mt-1 text-xs font-bold uppercase tracking-[0.35em]">Signed · Saved</span>
      </div>
    </div>
  );
}
