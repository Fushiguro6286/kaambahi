# कामबही · KaamBahi — *your voice is your payslip*

**Not a khata — a saboot.** The worker's own voice, recorded the same day, confirmed by co-workers.

KaamBahi is a voice-first work-evidence ledger for India's daily-wage construction workers. A worker speaks one Hindi sentence a day.
KaamBahi understands it, reads it back, takes corrections by voice, and keeps the worker's own voice as evidence. A server signs and
timestamps each entry, and co-workers can confirm it. KaamBahi then builds a QR-verifiable **Work Record** (काम का रिकॉर्ड):
worker-recorded evidence for a registered union or employer to check and sign. **It is not a government certificate.**

Pitch deck: [docs/KaamBahi-pitch-deck.pdf](docs/KaamBahi-pitch-deck.pdf)

**Live:**
- **Website:** [kaambahi.vercel.app/welcome](https://kaambahi.vercel.app/welcome)
- **App:** [kaambahi.vercel.app](https://kaambahi.vercel.app). Open it in Chrome on Android and use "Install app" / "Add to Home screen".
- **Demo data:** [kaambahi.vercel.app/?demo=1](https://kaambahi.vercel.app/?demo=1) (log in as Sunil, PIN 1234)

The Vercel site signs receipts and Work Records. The saathi QR and union review need server storage, so they run in the Docker setup below.

## Screenshots

All screenshots use the demo data (`/?demo=1`), which is why the DEMO stamp shows.

![KaamBahi on a phone: speak, ledger, Work Record and complaint screens](docs/screenshots/app-screens.jpg)
*Speak in Hindi; the ledger shows ₹8,850 owed; the Work Record counts 94 days; the complaint page shows the unpaid wages and where to file.*

![Proof progress, the /v verifier showing VALID, and the union review queue](docs/screenshots/trust-screens.jpg)
*94 of 90 days counted; anyone can scan the QR and see VALID; a union volunteer checks the record before signing it.*

![The KaamBahi website at /welcome](docs/screenshots/landing.jpg)
*The website at [/welcome](https://kaambahi.vercel.app/welcome).*

## The problem

- **Registration needs proof of days.** Under the Code on Social Security, 2020, in force since 21 Nov 2025 (as notified by the
  [Government of India, Nov 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251122702601.pdf)),
  a building worker registers with the welfare board after at least **90 days of building or construction work in the preceding
  12 months**: [Section 106](https://www.indiacode.nic.in/bitstream/123456789/16823/1/aA2020-36.pdf). Workers paid in cash, on verbal
  promises, by contractors who change every few weeks rarely have anything that shows those 90 days.
- **Nobody else is counting either.** In its audit of construction workers' welfare in Delhi (2019-20 to 2022-23), tabled on
  4 Aug 2025, the CAG found the Delhi government had no reliable data on how many such workers there are
  ([CAG Report No. 2 of 2025](https://cag.gov.in/en/audit-report/details/122209)).
- **The workforce is huge and informal.** The e-Shram portal for unorganised workers had **31.89 crore** registrations by
  25 Aug 2026, and construction is one of its largest occupation groups
  ([PIB backgrounder, 25 Aug 2026](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc_9692_20260825_14270901.pdf)).
- **Wages go missing at settlement.** Days get short-counted or the rate gets cut. That is hard to argue when nothing is written down,
  and paper registers don't work for low-literacy workers on cheap, shared Android phones.

## What it does

| Screen | What happens |
|---|---|
| **Home** (`/`) | Hold to talk: *"Aaj Rathore ji ki site pe saade aath ghante, saade paanch sau tay, dhai sau advance, Ramesh bhi tha."* It asks only for missing slots, reads the entry back in short clips (barge-in works), and takes corrections ("700 nahi 750"). Voice questions: *kitna baaki?*, *hisaab sunao*, *saboot banao*, *hisaab milao*, *Ramesh se confirm karwao*, *Sunita ka khata*. A tap keypad covers phones with no mic or speech support. |
| **Ledger** (`/ledger`) | Calendar: green = settled, red = owed, orange = incomplete, grey = not logged. Each card shows its evidence band, saathi confirmations, ▶ the worker's own voice, and a red "बदला गया: old → new" if a row was edited after signing. |
| **Work Record** (`/record`) | Bilingual and printable, with a watermark on every page. It shows a per-day table with bands, totals, a "Board form ke liye details" block (deliberately *not* a form), a signer block, and a QR. "Record sunao" reads it in 3 lines or fewer. |
| **Verifier** (`/v#…`) | Client-only WebCrypto check against committed public keys: green **VALID** or red **INVALID**, plus the masked name, period, days by band, saathi count and signer. It never shows wages, employer names or audio. |
| **Hisaab milao** | The contractor speaks into the same mic ("tere 18 din hue, 6,000 diye"). The app answers with the difference in two lines and a side-by-side table. A promise is saved as a signed *vaada* note. A denial offers "यूनियन साथी को दिखाएँ?". The other person's audio is never stored, and nobody is contacted. |
| **Shikayat** (`/shikayat`) | Say *"shikayat karni hai"* or tap the red tile. For each employer who still owes money it shows the days, agreed rate, earned, received, owed, same-day days, co-worker confirmations, voice notes, and the date to file by (3 years, Code on Wages s.45(6)). It also lists where to take it: your union (s.45(4)), the SAMADHAN portal (free, or through a CSC or UMANG), or the state Labour Department, each with its source. It is a printable summary of the worker's own ledger, not an official form, and the app sends it nowhere. |
| **Union review** (`/union/review`) | Behind a signer PIN. Shows the queue of submitted records, days by band, sites, ▶ 3 voices and "Record sunao". Approve or reject with a reason in a plain textarea (dictate it with Wispr Flow). Approval re-signs the record, and the worker then sees "यूनियन ने जाँच की ✓". |
| **Saathi** (`/s#token`) | A co-worker scans the worker's QR in person and gets a Bengali page with ▶ শুনুন and big ✅ হ্যাঁ / ❌ না buttons. The server signs the answer, and the worker's phone picks it up within 1.5 s. |
| **Household** | Each person has their own profile and keypad PIN, so a woman's days are hers. "Sunita bhi thi" also credits the day to Sunita's own record. The installed app shows a neutral name ("Diary") and icon. |
| **Safety** | The first run speaks about 30 s of consent. "सब मिटाओ" hides everything at once and shows a one-time restore code for the union. The data can be restored for 30 days, then it is hard-deleted. No one, contractor included, can make the evidence vanish instantly. |
| **Languages** | Hindi, Bengali, Marathi and Kannada. A switch on every screen changes the interface, the microphone language (`hi-IN`, `bn-IN`, `mr-IN`, `kn-IN`), the read-back words and the voice. Share a language with `/?lang=kn`. Native digits and the number words a worker says ("साडेपाचशे", "ಐನೂರು ಐವತ್ತು", "সাড়ে পাঁচশো") are understood, and tests check one full sentence per language. A spoken reply needs a browser voice for that language, or the optional Sarvam key; otherwise the reply shows on screen. Prompts outside the main flow fall back to Hindi, and the translations want a native-speaker review before real use. |
| **Accounts** | Sign up with a name and a four-digit PIN, then log in from the account list. Each account on a phone has its own entries and Work Record. Five wrong PINs lock logins for 30 seconds, and logout ends the session. Accounts are stored on the phone, not on a server, so a new phone starts empty (restore needs the union code from "सब मिटाओ"). |

Speech is **Hindi with Bhojpuri words**: our own normaliser handles Hindi, Hinglish and Bhojpuri number words such as *saade saat sau* = 750 and
*paune do sau* = 175. Bengali is the second language, used in the saathi flow.

## One-command start

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome and allow the microphone. You need no `.env` and no keys. Docker sets `DATA_DIR=/data`, which
turns on signing (with a dev key), receipts and the saathi flow.

- **Demo:** open **http://localhost:3000/?demo=1**. It loads *Sunil Kumar* (beldar, Delhi):
  - 98 days logged, 94 of them counting;
  - Rathore ji, Sector 62: 23 days at ₹550, with ₹8,850 owed;
  - Sharma ji: 75 earlier days;
  - 18 days confirmed by Ramesh;
  - Sunita's own profile with 12 days.

  Every screen with seeded data carries a DEMO stamp. The demo PINs are Sunil 1234, Sunita 5678 and union signer 4321.
- **Demo hotkeys** (localhost and demo data only):
  - R resets the seed;
  - T tampers day 47 so you can watch the ledger catch it;
  - H shows the latency HUD;
  - F forces cached or browser voice;
  - 1–4 play `public/backup/beat{n}.mp4`.
- **Phones across the internet** (saathi QR, stage demo): `docker compose --profile tunnel up --build`, then read the
  `trycloudflare.com` URL from `docker compose logs tunnel`.
- **Without Docker:** `npm install && npm run dev`. Set `DATA_DIR=./data` to get the server features.

Demo assets you add yourself, since there are no real recordings in the repo:
- `public/audio/seed/day47.webm` and `day93.webm`: the seed hashes them into those days' entries;
- `public/backup/beat1-4.mp4`: the backup videos for keys 1–4.

## No-key mode vs key mode

Everything works with no keys. Each provider has a timeout and falls back on its own, and a pill on screen says which path is
live (for example "cached" or "browser voice"). After one failure, the app stays on the fallback for the rest of the session.

| Capability | No keys (default) | With keys | Fallback order |
|---|---|---|---|
| Speech-to-text | Chrome Web Speech (`hi-IN`) | Sarvam `saaras:v4`, codemix, clips ≤25 s (`SARVAM_API_KEY`) | Sarvam (4 s) → browser → tap keypad |
| Hindi voice | Pre-rendered clips, then the browser's hi-IN voice | ElevenLabs with **a pinned `ELEVENLABS_VOICE_ID`** (we never auto-pick a voice), else Sarvam Bulbul | pre-rendered → ElevenLabs → Bulbul → browser (6 s total) |
| Bengali voice | Pre-rendered clips, then the browser's bn voice | Sarvam Bulbul `bn-IN` | pre-rendered → Bulbul → browser |
| Understanding | Rule-based extractor (`lib/extract.ts`) | OpenAI fills **only slots the rules left empty** and never changes a money value (`OPENAI_API_KEY`) | LLM (3 s) → rules |
| Signing | Dev key generated in `DATA_DIR/keys` (QR shows a dev-key warning), or off with no `DATA_DIR` | `SIGNING_PRIVATE_KEY` from `node scripts/gen-keys.mjs` (public half committed in `lib/pubkeys.ts`) | — |

**Paid routes are capped.** `/api/tts`, `/api/stt` and `/api/extract` accept at most 300 characters of text and 25 s of audio, and allow
30 calls a minute per IP. Keys stay on the server.

**Pre-render** the fixed lines once with your keys: `node --env-file=.env scripts/prerender-tts.mjs`. The demo runs with no network
voice calls.

**Endpoints.** `GET /api/health` returns `{ok, storage, providers, signing, demo}`. `GET /api/status` reports which keys are set.
All the variables, all optional, are listed in [`.env.example`](.env.example). Set `SIGNER_PIN` before any real union use; unset, it is
the demo PIN 4321.

## Where data goes (honestly)

| Data | Where it lives | Leaves the phone? |
|---|---|---|
| Entries: dates, employers, sites, wages, co-workers | `localStorage` (`bolbahi.entries.v1`), hash-chained | **No.** |
| The worker's voice notes | IndexedDB on the phone | **No.** Only their SHA-256 is hashed into the entry. |
| Receipt requests | Server signs and appends to `notary.jsonl` if storage is on | Only a random device id, sequence number, hashes and the work date. **No names, no wages.** |
| Work Record requests | Server recomputes counts from receipts it signed itself | Hashes, receipts, a masked name ("Su*** Ku***"), trade and state. No wages, no employer names. |
| Union review queue | `records.jsonl` | The same as a Work Record request, plus the signer's name, union and reason. |
| Saathi tokens | `saathi.jsonl`, for 24 h | The worker's **first name**, date, site and hashes, plus the signed yes or no. No phone numbers. |
| Speech | Chrome's Web Speech API sends audio to **Google**. With keys, audio goes to **Sarvam** and text to **OpenAI** and **ElevenLabs**. | Yes, for that one request. The first-run consent says so. |

**Never stored on the server:** names together with wages, phone numbers, Aadhaar, language, origin or GPS. KaamBahi never sends
WhatsApp messages, SMS or calls, and never contacts a contractor.

## Trust model

1. **Hash chain.** Every entry carries `hash = sha256(canonical(fields) + prev_hash + audio_sha256)`, using canonical JSON with integers only
   and IST dates. Corrections are new entries (`supersedes_id`), so the history is append-only.
2. **Server receipts.** After each save, the server signs `{device id, seq, entry_hash, prev_hash, audio_sha256, work_date, server_time}`
   with ECDSA P-256 (IEEE-P1363, verifiable in WebCrypto). On every load the ledger re-checks the chain and the receipts.
3. **Evidence bands.** A day is **same day** if signed by 11:00 IST the next morning, **late** if signed within 3 days, and
   **backfilled** after that. **Only same-day and saathi-confirmed days count toward the 90.** Backfilled days are listed apart as
   "बाद में लिखे — गिने नहीं गए".
4. **Saathi.** A co-worker's yes is signed by the server. Mutual A↔B confirmations of the same day are marked and count for less.
5. **Signer.** A registered union or NGO volunteer reviews the record and approves or rejects it with a reason. The record is re-signed
   with that signer block, and `/v` shows the union's name.
6. **Demo data** is signed with `demo:true` and stamped everywhere, so it can never pass as a real record.

## Legal framing

- **The Work Record is evidence, not a certificate.** It is the worker's own record for a registered union or employer to check and sign.
  It is not issued by any government body and never imitates a government form.
- **Welfare-board registration and yearly renewal:** Code on Social Security, 2020 (90 days of work in the preceding 12 months).
- **Wage claims:** Code on Wages, 2019.

  Both Labour Codes have been in force since **21 Nov 2025**.
- **Minimum wage** comes from `config/states/DL.json`. The app shows a legal amount **only with its source and date**. Until someone checks
  the notification and fills in `verified_on`, it says only "Yeh rate kam ho sakta hai — union se jaanch karwayein".

## Tests

```bash
npm test        # vitest: 211 tests
npm run build   # production build, no .env needed
```

| Test file | What it covers |
|---|---|
| `numbers`, `extract`, `understanding` | Hindi, Hinglish and Bhojpuri numbers, slots, corrections and intents |
| `ledger` | Hash chain, tampering, settlement, and the demo seed's exact figures |
| `canonical`, `evidence` | Canonical JSON, receipts, bands, Work Record signing, `/v` VALID/INVALID, and the tamper diff |
| `reconcile` | The contractor's claim and the comparison against the ledger |
| `union` | Submissions, the signer PIN, and approve/reject routes |
| `demo` | `/api/demo/seed` gating and the signed demo evidence |
| `household` | Profiles, soft delete and restore codes, saathi tokens, answers and reciprocity |
| `complaint` | Wage-claim summary per employer, evidence counts and the 3-year filing date |
| `server`, `elevenlabs` | Env handling, rate limiting, the JSONL store, signing modes and the ElevenLabs request |

CI (`.github/workflows/ci.yml`) runs type checks, tests and a Docker smoke test with no `.env`.

## Architecture

```
Phone (all worker data)                                   Server (stateless signer + optional JSONL store)
───────────────────────                                   ────────────────────────────────────────────────
mic ─► voice.ts ─► extract.ts (+ optional /api/extract)    /api/receipt        sign {pid, seq, hashes, date, time}
        │            │                                     /api/record/sign    recompute counts from own receipts, sign
        ▼            ▼                                     /api/record/submit  union queue (records.jsonl)
 phrases.ts ◄── read-back / questions                      /api/saathi[/answer] 24 h tokens, signed answers (saathi.jsonl)
        │                                                  /api/tts /api/stt /api/extract  capped, rate-limited, timed out
        ▼                                                  /api/health /api/status /api/demo/seed (localhost demo only)
 ledger.ts ── canonical hash chain ── localStorage
 audiostore.ts ── voice notes ── IndexedDB                 DATA_DIR/: notary.jsonl · records.jsonl · saathi.jsonl · keys/
 profiles.ts · trash.ts · union.ts · reconcile.ts
```

- **Next.js 14 App Router, React 18, TypeScript and Tailwind.** No database and no ORM. The only extra runtime dependency is `qrcode`.
- **Vercel** gives a stable origin for QR links. Without `DATA_DIR` it runs as `storage:"browser"`, and the server-only features hide themselves.
- **Docker** (`node:22-alpine`) with a `/data` volume and an optional cloudflared tunnel is the full setup.

---

*Built by voice with [Wispr Flow](https://wisprflow.ai).*
