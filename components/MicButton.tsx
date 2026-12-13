"use client";
import { useRef } from "react";
import { HourglassIcon, MicIcon, SpeakerIcon } from "@/components/Icons";
import { useT } from "@/lib/i18n";

export type MicState = "idle" | "listening" | "busy" | "speaking";

interface Props {
  state: MicState;
  level: number; // 0..1 live volume (display only)
  onPressStart: () => void;
  onPressEnd: () => void;
  tapToggle?: boolean; // accessibility setting: tap once to start, again to stop
  size?: "lg" | "md";
  disabled?: boolean;
}

const BARS = 36;
// Fixed per-bar sensitivity so the ring of bars looks organic instead of moving as one block.
const K = Array.from({ length: BARS }, (_, i) => 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)));

/**
 * Hold to talk, like a WhatsApp voice note. Pressing while KaamBahi speaks interrupts it.
 * A glass orb in CSS 3D: it tilts toward the pointer, sinks when pressed, its rings spin faster while listening,
 * and a ring of bars follows the live volume.
 */
export default function MicButton({ state, level, onPressStart, onPressEnd, tapToggle, size = "lg", disabled }: Props) {
  const scene = useRef<HTMLDivElement>(null);
  const listening = state === "listening";
  const tx = useT();
  const label = listening
    ? tapToggle ? `${tx("tapStop")} (Tap to stop)` : `${tx("release")} (Release to stop)`
    : state === "speaking"
      ? `${tx("interrupt")} (Press to interrupt)`
      : tapToggle ? `${tx("tapSpeak")} (Tap to speak)` : `${tx("holdTalk")} (Hold to talk)`;

  // Tilt toward the pointer without re-rendering React on every move.
  function tilt(e: React.PointerEvent) {
    const el = scene.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    el.style.setProperty("--ry", `${(x * 16).toFixed(1)}deg`);
    el.style.setProperty("--rx", `${(-y * 16).toFixed(1)}deg`);
  }
  function untilt() {
    scene.current?.style.setProperty("--rx", "0deg");
    scene.current?.style.setProperty("--ry", "0deg");
  }

  return (
    <div className="relative flex flex-col items-center gap-1">
      <div
        ref={scene}
        className="orb-scene"
        data-state={state}
        data-size={size}
        style={{ ["--lvl" as string]: Math.min(level, 1).toFixed(3) }}
        onPointerMove={tilt}
        onPointerLeave={untilt}
      >
        <div className="orb-floor" aria-hidden />
        <div className="orb-glow" aria-hidden />
        <div className="orb-bars" role="meter" aria-label="आवाज़ (volume)" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
          {K.map((k, i) => <b key={i} style={{ ["--i" as string]: i, ["--k" as string]: k }} />)}
        </div>
        <span className="orb-wave" aria-hidden /><span className="orb-wave w2" aria-hidden /><span className="orb-wave w3" aria-hidden />
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          aria-pressed={listening}
          className="orb-btn"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            if (tapToggle && listening) onPressEnd();
            else onPressStart();
          }}
          onPointerUp={() => !tapToggle && onPressEnd()}
          onPointerCancel={() => !tapToggle && onPressEnd()}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
              e.preventDefault();
              e.stopPropagation(); // the page-level Space handler would start a second turn
              if (listening) onPressEnd();
              else onPressStart();
            }
          }}
          style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
        >
          <span className="orb-ring r2" aria-hidden><i /></span>
          <span className="orb-ring r1" aria-hidden><i /></span>
          <span className="orb-body" aria-hidden>
            <span className="orb-icon">
              {state === "busy" ? <HourglassIcon /> : state === "speaking" ? <SpeakerIcon /> : <MicIcon />}
            </span>
          </span>
          <span className="orb-ring r3" aria-hidden><i /></span>
        </button>
      </div>
      <p className="-mt-3 text-center font-serif text-sm font-semibold tracking-wide text-gray-600">{label}</p>
    </div>
  );
}
