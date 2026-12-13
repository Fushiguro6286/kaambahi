"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookIcon, MicIcon, ScrollIcon } from "@/components/Icons";

const TABS = [
  { href: "/", hi: "बोलिए", en: "Speak", Icon: MicIcon },
  { href: "/ledger", hi: "खाता", en: "Ledger", Icon: BookIcon },
  { href: "/record", hi: "सबूत", en: "Record", Icon: ScrollIcon },
];

/** A floating dock for the three main screens. Hidden on verifier, saathi and union pages, and in print. */
export default function BottomNav() {
  const path = usePathname() ?? "/";
  if (!TABS.some((t) => t.href === path)) return null;
  return (
    <nav aria-label="मुख्य मेन्यू (main menu)" className="dock print:hidden">
      {TABS.map(({ href, hi, en, Icon }) => {
        const on = path === href;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`dock-item ${on ? "dock-on" : ""}`}>
            <Icon className="h-6 w-6" />
            <span className="font-serif text-[0.8rem] font-bold leading-none">{hi}</span>
            <span className="text-[0.55rem] uppercase tracking-widest opacity-60">{en}</span>
          </Link>
        );
      })}
    </nav>
  );
}
