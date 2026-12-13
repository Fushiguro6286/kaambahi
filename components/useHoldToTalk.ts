"use client";

import { useRef, useState } from "react";
import { playEarcon, startTurn, type Turn, type TurnResult } from "@/lib/voice";

export interface TurnMeta {
  auto: boolean; // hands-free auto-listen after a read-back
  releasedAt: number; // performance.now() at release (latency HUD)
}

/** Hold-to-talk turns plus hands-free auto-listen. A press always wins over an auto-listen. */
export function useHoldToTalk(opts: { useSarvam: boolean; onPressStart?: () => void; onTurn: (r: TurnResult, meta: TurnMeta) => void }) {
  const [listening, setListening] = useState(false);
  const [level, setLevel] = useState(0);
  const [interim, setInterim] = useState("");
  const turn = useRef<{ t: Turn; auto: boolean; cancelled: boolean } | null>(null);
  const releasedAt = useRef(0);
  const o = useRef(opts);
  o.current = opts;

  function begin(auto: boolean, maxMs?: number) {
    if (turn.current) {
      if (turn.current.auto && !auto) {
        turn.current.cancelled = true;
        turn.current.t.cancel();
      } else return;
    }
    setInterim("");
    setListening(true);
    if (!auto) playEarcon("start");
    const t = startTurn({ useSarvam: o.current.useSarvam, onInterim: setInterim, onLevel: setLevel, maxMs, endOnFinal: auto });
    const me = { t, auto, cancelled: false };
    turn.current = me;
    void t.result.then((r) => {
      if (turn.current === me) {
        turn.current = null;
        setListening(false);
      }
      if (!me.cancelled) o.current.onTurn(r, { auto, releasedAt: auto ? performance.now() : releasedAt.current });
    });
  }

  return {
    listening,
    level,
    interim,
    pressStart: () => {
      o.current.onPressStart?.();
      begin(false);
    },
    pressEnd: () => {
      const cur = turn.current;
      if (!cur || cur.auto) return;
      releasedAt.current = performance.now();
      playEarcon("end");
      cur.t.end();
    },
    autoListen: (ms: number) => begin(true, ms),
    stopAuto: () => {
      if (turn.current?.auto) {
        turn.current.cancelled = true;
        turn.current.t.cancel();
        turn.current = null;
        setListening(false);
      }
    },
  };
}
