import type { Metadata } from "next";
import QRCode from "qrcode";
import HeroOrb from "@/components/landing/HeroOrb";
import Reveal from "@/components/landing/Reveal";
import { AppLink, CountUp, LanguageShowcase, S, SiteLangPicker } from "@/components/landing/Bits";
import {
  AbacusIcon, ArrowIcon, BookIcon, CheckIcon, HandIcon, HandshakeIcon, LockIcon, MicIcon, ScrollIcon, SealIcon, SpeakerIcon, UsersIcon,
} from "@/components/Icons";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://kaambahi.vercel.app";
const REPO_URL = "https://github.com/Fushiguro6286/kaambahi";

export const metadata: Metadata = {
  title: "KaamBahi · your voice is your payslip",
  description: "A voice-first work-evidence ledger for India's daily-wage workers. Speak one Hindi sentence a day. Get a signed, QR-verifiable Work Record a union can check.",
  openGraph: { title: "KaamBahi · कामबही", description: "Your voice is your payslip.", type: "website" },
};

const NAV = [
  ["#problem", "navProblem"],
  ["#how", "navHow"],
  ["#languages", "navLanguages"],
  ["#features", "navFeatures"],
  ["#get", "navGet"],
] as const;

const FEATURES = [
  { Icon: MicIcon, t: "Hold to talk", hi: "बोलिए, लिखिए नहीं", d: "One Hindi, Hinglish or Bhojpuri sentence. It asks only for the slot it missed, and takes corrections like “700 nahi 750”." },
  { Icon: SpeakerIcon, t: "Reads it back", hi: "सुनकर पक्का कीजिए", d: "Short voice clips you can cut off mid-sentence. Nothing is saved until the worker says yes." },
  { Icon: LockIcon, t: "Signed the same day", hi: "छेड़छाड़ पकड़ में", d: "Every entry is hash-chained and receipted by the server. Edit a row later and the ledger shows exactly what changed." },
  { Icon: ScrollIcon, t: "A Work Record with a QR", hi: "काम का रिकॉर्ड", d: "Bilingual, printable, with evidence bands per day. Anyone can scan the QR and verify it in the browser." },
  { Icon: HandshakeIcon, t: "Hisaab milao", hi: "ठेकेदार से हिसाब", d: "The contractor speaks his version. The app shows the gap in two lines and saves a promise as a signed note." },
  { Icon: UsersIcon, t: "Saathi confirmation", hi: "साथी की पुष्टि", d: "A co-worker scans a QR in person and answers with one big button, in Bengali if that is their language." },
  { Icon: SealIcon, t: "Union review", hi: "यूनियन की जाँच", d: "A registered union signer approves or rejects with a reason. The record is re-signed and the worker sees it." },
  { Icon: HandIcon, t: "Works without a mic", hi: "बटन से भी", d: "Big tap keypad for phones with no speech support, and a household mode so a woman's days stay her own." },
];

const BANDS = [
  { hi: "उसी दिन", en: "Same day", d: "Signed by 11:00 IST next morning", cls: "bg-green-600", counts: true },
  { hi: "साथी की पुष्टि", en: "Saathi confirmed", d: "A co-worker said yes in person", cls: "bg-sky-800", counts: true },
  { hi: "देर से", en: "Late", d: "Signed within 3 days", cls: "bg-amber-400", counts: false },
  { hi: "बाद में लिखा", en: "Backfilled", d: "Listed apart, never counted", cls: "bg-gray-400", counts: false },
];

export default async function Welcome() {
  const qr = await QRCode.toString(APP_URL, { type: "svg", margin: 1, width: 220, color: { dark: "#1b2447", light: "#fffcf4" } });
  return (
    <div className="landing text-ink">
      {/* ---------- nav ---------- */}
      <header className="sticky top-0 z-40 border-b border-gray-200/70 bg-[rgba(244,236,218,.82)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <a href="#top" className="wordmark whitespace-nowrap text-3xl">कामबही<span className="seal" aria-hidden>क</span></a>
          <nav className="hidden items-center gap-5 whitespace-nowrap text-sm font-semibold text-gray-700 xl:flex" aria-label="Sections">
            {NAV.map(([h, l]) => <a key={h} href={h} className="hover:text-saffron"><S k={l} /></a>)}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden md:block"><SiteLangPicker /></div>
            <AppLink base={APP_URL} className="chip-link whitespace-nowrap !py-2 text-sm"><S k="openApp" /> <ArrowIcon className="h-4 w-4" /></AppLink>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ---------- hero ---------- */}
        <section className="relative overflow-hidden">
          <div className="hero-blob hero-blob-a" aria-hidden />
          <div className="hero-blob hero-blob-b" aria-hidden />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-12 md:grid-cols-[1.1fr_.9fr] md:pb-24 md:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-widest text-sky-800">
                <span className="h-2 w-2 rounded-full bg-saffron" /> Built for Bharat · Voice-first
              </p>
              <div className="mt-5 md:hidden"><SiteLangPicker /></div>
              <h1 className="mt-5 font-serif text-5xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl lg:text-[3.9rem] xl:text-7xl">
                <span className="ink-underline"><S k="heroTitle" /></span>
              </h1>
              <p className="mt-4 font-serif text-2xl font-semibold text-sky-800"><S k="heroSub" /></p>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-gray-700"><S k="heroP" /></p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <AppLink base={APP_URL} className="tile inline-flex items-center gap-2 !rounded-full !px-6 !py-4 text-lg font-bold" style={{ background: "linear-gradient(155deg,#ee5a3f,#c8321e 60%,#8f2213)" }}>
                  <S k="openApp" /> <ArrowIcon className="h-5 w-5" />
                </AppLink>
                <AppLink base={APP_URL} demo className="chip-link !px-5 !py-4 text-base"><S k="tryDemo" /></AppLink>
                <a href={REPO_URL} className="px-2 py-4 text-sm font-bold text-sky-800 underline decoration-dotted underline-offset-4">View on GitHub</a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-gray-600">
                {["Hindi · Bengali · Marathi · Kannada", "No API keys needed", "Open source", "Installs on any Android phone"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5"><CheckIcon className="h-4 w-4 text-green-600" />{t}</li>
                ))}
              </ul>
            </div>

            {/* phone */}
            <div className="relative mx-auto w-full max-w-[330px]">
              <div className="phone">
                <div className="phone-notch" aria-hidden />
                <div className="phone-screen">
                  <div className="px-4 pt-7">
                    <p className="wordmark text-3xl">कामबही<span className="seal" aria-hidden>क</span></p>
                    <p className="mt-0.5 font-serif text-[0.8rem] font-semibold text-sky-800">आपकी आवाज़ ही आपकी पर्ची</p>
                    <div className="ink-rule mt-2" />
                  </div>
                  <HeroOrb />
                  <div className="space-y-2 px-4 pb-5">
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {["तारीख", "मालिक", "घंटे", "रेट", "एडवांस"].map((c, k) => (
                        <span key={c} className={`rounded-md border px-2 py-0.5 font-serif text-xs ${k < 4 ? "-rotate-1 border-green-700/40 bg-green-100 font-bold text-green-900" : "border-dashed border-gray-300 text-gray-400"}`}>{c}</span>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="tile tile-ink !rounded-2xl !p-3"><AbacusIcon className="mb-1 h-5 w-5" /><p className="font-serif text-sm font-bold">हिसाब सुनाओ</p></div>
                      <div className="tile tile-leaf !rounded-2xl !p-3"><ScrollIcon className="mb-1 h-5 w-5" /><p className="font-serif text-sm font-bold">मेरा सबूत</p></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="float-card float-a">
                <p className="text-[0.6rem] uppercase tracking-widest text-gray-500">Signed receipt</p>
                <p className="font-mono text-xs font-bold text-ink">hash 07b0f9b11d…</p>
              </div>
              <div className="float-card float-b">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-green-600 text-white"><CheckIcon className="h-4 w-4" /></span>
                <div><p className="text-[0.6rem] uppercase tracking-widest text-gray-500">Verified</p><p className="font-serif text-sm font-extrabold text-green-700">VALID</p></div>
              </div>
            </div>
          </div>
        </section>

        <div className="ribbon" aria-hidden>
          <div className="ribbon-track">
            {Array.from({ length: 2 }).map((_, k) => (
              <span key={k} className="ribbon-set">
                {["बोलिए", "বলুন", "बोला", "ಮಾತನಾಡಿ", "Speak", "सुनिए", "শুনুন", "ऐका", "ಕೇಳಿ", "Listen", "सबूत", "প্রমাণ", "पुरावा", "ಪುರಾವೆ", "Proof"].map((w) => (
                  <span key={`${k}${w}`}>{w}<i /></span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* ---------- problem ---------- */}
        <section id="problem" className="border-y border-gray-200 bg-white/60 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <p className="eyebrow">The problem</p>
              <h2 className="section-title max-w-3xl"><S k="problemT" /></h2>
            </Reveal>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                { n: "90", num: 90, dec: 0, u: "days", d: "of building work in the preceding 12 months, to register with the welfare board.", s: "Code on Social Security, 2020, s.106", h: "https://www.indiacode.nic.in/bitstream/123456789/16823/1/aA2020-36.pdf" },
                { n: "31.89", num: 31.89, dec: 2, u: "crore", d: "workers registered on e-Shram by 25 Aug 2026. Construction is one of its largest groups.", s: "PIB backgrounder, Aug 2026", h: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc_9692_20260825_14270901.pdf" },
                { n: "No", u: "reliable count", d: "In Delhi, the CAG found the government had no reliable data on how many construction workers there are.", s: "CAG Report No. 2 of 2025", h: "https://cag.gov.in/en/audit-report/details/122209" },
              ].map((c, k) => (
                <Reveal key={c.n} delay={k * 90}>
                  <a href={c.h} target="_blank" rel="noreferrer" className="stat-card group block h-full">
                    <p className="font-serif text-6xl font-extrabold leading-none text-saffron">{c.num ? <CountUp to={c.num} decimals={c.dec} /> : c.n}<span className="ml-2 text-xl font-bold text-sky-800">{c.u}</span></p>
                    <p className="mt-4 text-base leading-relaxed text-gray-700">{c.d}</p>
                    <p className="mt-4 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-sky-800">{c.s} <ArrowIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></p>
                  </a>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- how ---------- */}
        <section id="how" className="py-20">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <p className="eyebrow">How it works</p>
              <h2 className="section-title max-w-3xl"><S k="howT" /></h2>
            </Reveal>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                { n: "१", t: "s1T", d: "s1", Icon: MicIcon },
                { n: "२", t: "s2T", d: "s2", Icon: SpeakerIcon },
                { n: "३", t: "s3T", d: "s3", Icon: ScrollIcon },
              ].map((s, k) => (
                <Reveal key={s.n} delay={k * 110}>
                  <div className="step-card">
                    <span className="step-num">{s.n}</span>
                    <s.Icon className="mb-4 h-9 w-9 text-sky-800" />
                    <h3 className="font-serif text-2xl font-extrabold"><S k={s.t as "s1T"} /></h3>
                    <p className="mt-2 leading-relaxed text-gray-700"><S k={s.d as "s1"} /></p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- languages ---------- */}
        <section id="languages" className="py-20">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <p className="eyebrow">हिन्दी · বাংলা · मराठी · ಕನ್ನಡ</p>
              <h2 className="section-title max-w-3xl"><S k="langT" /></h2>
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-gray-700"><S k="langP" /></p>
            </Reveal>
            <Reveal delay={120}>
              <div className="mt-10"><LanguageShowcase /></div>
            </Reveal>
          </div>
        </section>

        {/* ---------- features ---------- */}
        <section id="features" className="border-y border-gray-200 bg-white/60 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <p className="eyebrow">What is inside</p>
              <h2 className="section-title max-w-3xl">Everything a worker, a contractor and a union needs to agree on the days.</h2>
            </Reveal>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f, k) => (
                <Reveal key={f.t} delay={(k % 4) * 80}>
                  <div className="feature-card h-full">
                    <span className="feature-icon"><f.Icon className="h-6 w-6" /></span>
                    <h3 className="mt-4 font-serif text-xl font-extrabold leading-tight">{f.t}</h3>
                    <p className="font-serif text-sm font-semibold text-saffron">{f.hi}</p>
                    <p className="mt-2 text-sm leading-relaxed text-gray-700">{f.d}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- trust ---------- */}
        <section id="trust" className="py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
            <Reveal>
              <p className="eyebrow">Evidence you can trust</p>
              <h2 className="section-title">Honest about what each day is worth.</h2>
              <p className="mt-4 text-lg leading-relaxed text-gray-700">
                A day recorded the same day counts. A day a co-worker confirmed counts. A day written up later is listed, but never counted
                toward the 90. The Work Record says so on its face.
              </p>
              <div className="mt-6 rounded-2xl border border-saffron/30 bg-red-50 p-4 text-sm leading-relaxed text-red-900">
                <b>Not a government certificate.</b> The Work Record is the worker&apos;s own evidence, for a registered union or employer to
                check and sign. KaamBahi never imitates a government form.
              </div>
              <ul className="mt-6 grid gap-2 text-sm font-semibold text-gray-700 sm:grid-cols-2">
                {["Hash-chained entries", "ECDSA P-256 server receipts", "Verified in the browser, offline-capable", "No names with wages on the server", "Never contacts a contractor", "Delete-all with a 30-day restore code"].map((t) => (
                  <li key={t} className="flex items-start gap-2"><CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{t}</li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120}>
              <div className="rounded-3xl bg-white p-6">
                <p className="mb-4 text-xs font-bold uppercase tracking-widest text-gray-500">Evidence bands</p>
                <ul className="space-y-3">
                  {BANDS.map((b) => (
                    <li key={b.en} className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-gray-50 p-3">
                      <span className={`h-12 w-2 shrink-0 rounded-full ${b.cls}`} />
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-lg font-extrabold leading-tight">{b.hi} <span className="text-sm font-semibold text-gray-500">· {b.en}</span></p>
                        <p className="text-sm text-gray-600">{b.d}</p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.counts ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-600"}`}>{b.counts ? "Counts" : "Listed only"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- accounts ---------- */}
        <section className="border-y border-gray-200 bg-white/60 py-16">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 md:grid-cols-[1fr_auto]">
            <Reveal>
              <p className="eyebrow">Login · Sign up</p>
              <h2 className="section-title max-w-2xl"><S k="accountsT" /></h2>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-700"><S k="accountsP" /></p>
            </Reveal>
            <Reveal delay={120}>
              <div className="flex items-center gap-4 rounded-3xl bg-white p-5">
                {["SK", "SD", "R"].map((i, k) => (
                  <span key={i} className="avatar !h-14 !w-14" style={{ marginLeft: k ? "-0.9rem" : 0, zIndex: 3 - k }}>{i}</span>
                ))}
                <div className="pl-2 text-sm"><p className="font-serif text-lg font-extrabold">3 accounts</p><p className="text-gray-500">1 phone · 3 separate ledgers</p></div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- get the app ---------- */}
        <section id="get" className="relative overflow-hidden bg-sky-900 py-20 text-white">
          <div className="hero-blob hero-blob-c" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[1.1fr_.9fr]">
            <Reveal>
              <p className="eyebrow !text-amber-300">Get the app</p>
              <h2 className="section-title !text-white"><S k="getT" /></h2>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-sky-100">
                KaamBahi is a web app that installs to your home screen. Scan the code, or open the link on your phone.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <AppLink base={APP_URL} className="tile inline-flex items-center gap-2 !rounded-full !px-6 !py-4 text-lg font-bold" style={{ background: "linear-gradient(155deg,#ee5a3f,#c8321e 60%,#8f2213)" }}>
                  <S k="openApp" /> · {APP_URL.replace("https://", "")} <ArrowIcon className="h-5 w-5" />
                </AppLink>
                <AppLink base={APP_URL} demo className="inline-flex items-center rounded-full border border-white/40 px-5 py-4 text-base font-bold text-white hover:bg-white/10"><S k="tryDemo" /></AppLink>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                <div className="install-card">
                  <p className="font-serif text-lg font-extrabold">Android · Chrome</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-sky-100">
                    <li>Open the link in Chrome and allow the microphone.</li>
                    <li>Tap the ⋮ menu, then <b>Install app</b> or <b>Add to Home screen</b>.</li>
                  </ol>
                </div>
                <div className="install-card">
                  <p className="font-serif text-lg font-extrabold">iPhone · Safari</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-sky-100">
                    <li>Open the link in Safari.</li>
                    <li>Tap Share, then <b>Add to Home Screen</b>. Voice input needs the tap keypad on some iPhones.</li>
                  </ol>
                </div>
              </div>
              <p className="mt-5 max-w-xl text-sm text-sky-200">
                It installs as a plain notebook called <b>“Diary”</b> on purpose, so a glance at the home screen does not give the worker away.
              </p>
            </Reveal>
            <Reveal delay={140}>
              <div className="mx-auto w-full max-w-[300px] rounded-[2rem] bg-white p-6 text-center text-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)]">
                <p className="font-serif text-xl font-extrabold"><S k="scan" /></p>
                <div className="qr mx-auto my-4 h-[220px] w-[220px]" dangerouslySetInnerHTML={{ __html: qr }} aria-label={`QR code for ${APP_URL}`} role="img" />
                <p className="break-all font-mono text-xs text-gray-600">{APP_URL}</p>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- run it yourself ---------- */}
        <section className="py-16">
          <div className="mx-auto max-w-4xl px-5 text-center">
            <Reveal>
              <p className="eyebrow">For judges and developers</p>
              <h2 className="section-title">One command. No keys.</h2>
              <pre className="mx-auto mt-6 max-w-md overflow-x-auto rounded-2xl bg-sky-900 px-6 py-4 text-left font-mono text-base text-amber-200 shadow-paper"><code>docker compose up --build</code></pre>
              <p className="mt-4 text-gray-600">
                Opens at localhost:3000 with signing, receipts and the saathi flow on. Add <code className="rounded bg-gray-100 px-1.5">/?demo=1</code> to load Sunil, 98 days of seeded work.
              </p>
              <a href={REPO_URL} className="chip-link mt-6">
                <BookIcon className="h-5 w-5" /> Read the README on GitHub
              </a>
            </Reveal>
          </div>
        </section>
      </main>

      {/* ---------- footer ---------- */}
      <footer className="border-t border-gray-300 bg-white/70 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-center text-sm text-gray-600 md:flex-row md:text-left">
          <div>
            <p className="wordmark text-2xl">कामबही<span className="seal" aria-hidden>क</span></p>
            <p className="mt-1">KaamBahi · open-source work evidence for India&apos;s daily-wage workers.</p>
          </div>
          <p className="max-w-md text-xs">
            Not a government certificate or form. The Work Record is worker-recorded evidence for a registered union or employer to check and sign.
          </p>
          <div className="flex gap-4 font-bold text-sky-800">
            <a href={REPO_URL} className="hover:underline">GitHub</a>
            <a href={APP_URL} className="hover:underline">App</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
