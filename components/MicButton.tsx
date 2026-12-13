"use client";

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

/** Hold to talk, like a WhatsApp voice note. Pressing while KaamBahi speaks interrupts it. */
export default function MicButton({ state, level, onPressStart, onPressEnd, tapToggle, size = "lg", disabled }: Props) {
  const dim = size === "lg" ? "h-44 w-44 text-7xl" : "h-24 w-24 text-4xl";
  const listening = state === "listening";
  const label = listening
    ? tapToggle ? "रोकने के लिए दबाएँ (Tap to stop)" : "छोड़िए तो रुकेगा (Release to stop)"
    : state === "speaking"
      ? "बीच में बोलने के लिए दबाइए (Press to interrupt)"
      : tapToggle ? "बोलने के लिए दबाएँ (Tap to speak)" : "दबाकर रखिए और बोलिए (Hold to talk)";
  return (
    <div className="relative flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        {listening && (
          <span
            aria-hidden
            className="absolute rounded-full bg-red-400/40 transition-transform duration-75"
            style={{ inset: 0, transform: `scale(${1 + Math.min(level, 1) * 0.6})` }}
          />
        )}
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          aria-pressed={listening}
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
          className={`relative ${dim} select-none rounded-full shadow-xl ring-8 transition-colors focus:outline-none focus-visible:ring-sky-400 disabled:opacity-50 ${
            listening ? "bg-red-600 ring-red-200" : state === "busy" ? "bg-amber-500 ring-amber-200" : state === "speaking" ? "bg-sky-600 ring-sky-200" : "bg-saffron ring-orange-200 active:scale-95"
          }`}
        >
          <span aria-hidden>{listening ? "🎙" : state === "busy" ? "⏳" : state === "speaking" ? "🔊" : "🎤"}</span>
        </button>
      </div>
      {listening && (
        <div className="flex h-3 w-44 overflow-hidden rounded-full bg-gray-200" role="meter" aria-label="आवाज़ (volume)" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
          <div className={`h-full transition-[width] duration-75 ${level < 0.15 ? "bg-amber-400" : "bg-green-500"}`} style={{ width: `${Math.round(level * 100)}%` }} />
        </div>
      )}
      <p className="text-center text-sm text-gray-600">{label}</p>
    </div>
  );
}
