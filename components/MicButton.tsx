"use client";

export type MicState = "idle" | "listening" | "busy";

interface Props {
  state: MicState;
  level: number; // 0..1 live volume
  onClick: () => void;
  size?: "lg" | "md";
  disabled?: boolean;
}

/** Giant round mic with a live volume ring (Web Audio AnalyserNode level). */
export default function MicButton({ state, level, onClick, size = "lg", disabled }: Props) {
  const dim = size === "lg" ? "h-44 w-44 text-7xl" : "h-24 w-24 text-4xl";
  const listening = state === "listening";
  const label = listening ? "रोकें (Stop)" : state === "busy" ? "रुकिए…" : "बोलने के लिए दबाएँ (Tap to speak)";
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
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          aria-pressed={listening}
          className={`relative ${dim} rounded-full shadow-xl ring-8 transition-colors focus:outline-none focus-visible:ring-sky-400 disabled:opacity-50 ${
            listening ? "bg-red-600 ring-red-200" : state === "busy" ? "bg-amber-500 ring-amber-200" : "bg-saffron ring-orange-200 active:scale-95"
          }`}
        >
          <span aria-hidden>{listening ? "⏹" : state === "busy" ? "⏳" : "🎤"}</span>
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
