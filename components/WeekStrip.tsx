"use client";
import { CheckIcon } from "@/components/Icons";
import { isoDate } from "@/lib/extract";
import { useLocale, WEEKDAYS } from "@/lib/i18n";

/** The last seven days as a row of ink dots: filled and ticked when a day is logged, ringed for today. */
export default function WeekStrip({ loggedDates }: { loggedDates: Set<string> }) {
  const [loc] = useLocale();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { iso: isoDate(d), label: WEEKDAYS[loc][(d.getDay() + 6) % 7], today: i === 6 };
  });
  const n = days.filter((d) => loggedDates.has(d.iso)).length;
  return (
    <div className="flex items-end justify-between gap-1" role="img" aria-label={`${n} / 7`}>
      {days.map((d, i) => {
        const on = loggedDates.has(d.iso);
        return (
          <div key={d.iso} className="flex flex-1 flex-col items-center gap-1" style={{ animation: `rise .5s ${i * 60}ms both` }}>
            <span className={`week-dot ${on ? "week-dot-on" : ""} ${d.today ? "week-dot-today" : ""}`}>{on && <CheckIcon className="h-3.5 w-3.5" />}</span>
            <span className={`text-[0.65rem] font-semibold ${d.today ? "text-ink" : "text-gray-500"}`}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}
