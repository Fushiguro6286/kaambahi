/** Small line-icon set (1.8px stroke, currentColor) so the main controls don't depend on emoji fonts. */
type P = { className?: string };
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const MicIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
  </svg>
);
export const SpeakerIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" stroke="none" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </svg>
);
export const HourglassIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9" />
  </svg>
);
export const AbacusIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="3.5" y="4" width="17" height="16" rx="2" />
    <path d="M3.5 9.5h17M3.5 14.5h17" />
    <circle cx="8" cy="7" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="16" cy="17" r="1" fill="currentColor" />
  </svg>
);
export const ScrollIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M7 4h11a2 2 0 0 1 2 2v1H9M7 4a2 2 0 0 0-2 2v11a3 3 0 0 0 3 3h9a2 2 0 0 0 2-2V7M9 11h6M9 15h4" />
  </svg>
);
export const HandshakeIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M3 11l4-4 4 1 3-2 3 2 4 3M3 11l5 6a2 2 0 0 0 3 0l1-1 1.5 1.5a2 2 0 0 0 3 0L21 11M11 8l-2 3a1.5 1.5 0 0 0 2.5 1.5L14 10" />
  </svg>
);
export const BookIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z" />
    <path d="M5 17a3 3 0 0 1 3-3h11M10 8h5" />
  </svg>
);
export const HandIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5.5a1.5 1.5 0 0 1 3 0V13M8 12l-1.7-2.2a1.5 1.5 0 0 0-2.3 1.9L7 17a6 6 0 0 0 5 3h1a5 5 0 0 0 5-5v-2" />
  </svg>
);
export const GearIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
  </svg>
);
export const UsersIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="9" cy="8.5" r="3" /><path d="M3 20a6 6 0 0 1 12 0M16 6a3 3 0 0 1 0 5.5M18 14.5a6 6 0 0 1 3 5.5" />
  </svg>
);
export const FlaskIcon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M9 3h6M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3M7.5 15h9" />
  </svg>
);
export const CheckIcon = ({ className }: P) => (
  <svg {...base} strokeWidth={2.6} className={className}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
export const CrossIcon = ({ className }: P) => (
  <svg {...base} strokeWidth={2.6} className={className}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
