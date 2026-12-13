"use client";

/** Every page that shows seeded data carries this. "corner" for working screens, diagonal for records and prints. */
export default function DemoStamp({ corner = false }: { corner?: boolean }) {
  if (corner)
    return (
      <p className="pointer-events-none fixed left-1/2 top-0 z-40 -translate-x-1/2 rounded-b-lg border-2 border-t-0 border-red-600 bg-red-50/95 px-3 py-0.5 text-[10px] font-black tracking-widest text-red-700">
        DEMO · नमूना डेटा
      </p>
    );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden">
      <p className="-rotate-[30deg] whitespace-nowrap rounded-xl border-8 border-red-600/40 px-6 py-2 text-5xl font-black tracking-widest text-red-600/30 sm:text-7xl">
        DEMO — NOT A REAL RECORD
      </p>
    </div>
  );
}
