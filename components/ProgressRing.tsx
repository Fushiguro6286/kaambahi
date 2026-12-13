"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

interface Props {
  days: number;
  goal: number;
}

/** Progress toward the 90 days a welfare board asks for: a stamped dial that fills when the page loads. */
export default function ProgressRing({ days, goal }: Props) {
  const [shown, setShown] = useState(0);
  const tx = useT();
  useEffect(() => {
    const t = setTimeout(() => setShown(Math.min(days / goal, 1)), 120);
    return () => clearTimeout(t);
  }, [days, goal]);
  const R = 46;
  const C = 2 * Math.PI * R;
  const done = days >= goal;
  const ticks = Array.from({ length: 30 }, (_, i) => i);
  return (
    <div className="relative h-32 w-32 shrink-0" role="img" aria-label={`${days} of ${goal} days`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="ringgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={done ? "#4a9267" : "#ee5a3f"} />
            <stop offset="1" stopColor={done ? "#1f4a37" : "#7a1a0c"} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(120,95,50,.35)" strokeWidth="1" strokeDasharray="1.5 4.6" />
        <circle cx="60" cy="60" r={R} fill="#fffcf4" stroke="rgba(120,95,50,.25)" strokeWidth="9" />
        <circle
          cx="60" cy="60" r={R} fill="none" stroke="url(#ringgrad)" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - shown)}
          style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)" }}
        />
        {ticks.map((i) => (
          <line key={i} x1="60" y1="9" x2="60" y2="13" stroke="rgba(27,36,71,.28)" strokeWidth="1" transform={`rotate(${i * 12} 60 60)`} />
        ))}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div className="leading-none">
          <p className="font-serif text-3xl font-extrabold text-ink">{days}</p>
          <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-widest text-gray-500">{tx("ringDays", { n: goal })}</p>
        </div>
      </div>
    </div>
  );
}
