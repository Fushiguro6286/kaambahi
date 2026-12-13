"use client";

interface Props {
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
  label?: string;
  mask?: boolean; // show dots (PIN)
}

/** Big-button numeric keypad for low-literacy, no-voice input. */
export default function TapKeypad({ value, onChange, maxLength = 6, label, mask }: Props) {
  const press = (k: string) => {
    if (k === "⌫") onChange(value.slice(0, -1));
    else if (k === "C") onChange("");
    else if (value.length < maxLength) onChange(value === "0" ? k : value + k);
  };
  return (
    <div className="w-full" data-keypad>
      {label && <p className="mb-1 text-center text-sm text-gray-600">{label}</p>}
      <div className="mb-3 grid min-h-[3.5rem] place-items-center rounded-2xl border border-gray-300 bg-white py-2 text-center font-serif text-4xl font-extrabold tracking-widest text-ink shadow-inner" aria-live="polite">
        {mask ? (
          <span aria-label={`${value.length} of ${maxLength}`}>{Array.from({ length: maxLength }, (_, i) => <span key={i} className={`pin-dot ${i < value.length ? "on" : ""}`} />)}</span>
        ) : value || "—"}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === "⌫" ? "मिटाएँ (backspace)" : k === "C" ? "साफ़ (clear)" : k}
            className="key-cap"
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}
