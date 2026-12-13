# कामबही · KaamBahi — *your voice is your payslip*

A voice-first work ledger for India's daily-wage and migrant workers: construction beldars, naka workers, domestic workers.

**Live:** https://kaambahi.vercel.app (open in Chrome, allow the mic) · **Pitch deck:** [docs/KaamBahi-pitch-deck.pdf](docs/KaamBahi-pitch-deck.pdf)

## The problem

Daily-wage workers are paid in cash, on verbal promises, by contractors who change every few weeks. They usually have no record of
which days they worked, what rate was agreed, how much advance they got, or how much is still owed. Wage theft is hard to argue when
you have nothing written down. Construction welfare-board registration under the Code on Social Security 2020 (in force since 21 Nov 2025) asks for **90 days of
work in 12 months**, and most workers can't show it.

Paper registers and forms don't work for people who are low-literacy, use cheap Android phones, and speak Hindi, Bhojpuri or Hinglish.

## What KaamBahi does

Each evening the worker taps one big mic button and speaks for about 10 seconds:

> "Aaj Rathore ji ki site pe 9 ghante kaam kiya, 700 tay hua, 200 advance mila, Ramesh bhi tha."

KaamBahi:

1. **Understands it**: date, employer, site, hours, agreed rate, advance, payment and co-workers. It parses Hindi number words such as *saade saat sau* = 750 and *paune do sau* = 175.
2. **Asks only for what's missing**, one question at a time ("कितने रुपये तय हुए थे?").
3. **Reads it back** aloud and on a card with icons, then listens for *haan / nahi*. You can correct it by voice: "700 nahi 750" or "ghante 8".
4. **Saves it** with a timestamp and a **SHA-256 hash chain**, so any later edit can be detected.
5. **Speaks the weekly hisaab**: "इस हफ्ते 5 दिन काम किया। 3,500 बनता है, 1,100 मिला। 2,400 बाकी है।" It warns when a rate is below minimum wage.
6. **Builds a printable bilingual Work Record** (काम का रिकॉर्ड): worker-recorded evidence for a registered union or employer to check and sign. Not a government certificate.

It also works with **no microphone and no speech support**. In that case it switches to an icon keypad (tap mode).

## One-command start

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Chrome** and allow the microphone. No `.env` and no keys are needed.

> Tip: tap **"🧪 Demo data load karo"** to load *Sunil Kumar (Beldar)*. That gives 95 days over about 4 months at two sites, ₹2,400 currently owed by Rathore ji, and a ready Work Record. The demo PIN is `1234`.

Local dev without Docker: `npm install && npm run dev`.

## No-key mode vs key mode

| Capability | No-key mode (default, free) | Key mode (optional) |
|---|---|---|
| Speech-to-text | Browser Web Speech API (`hi-IN`, interim results) | Sarvam `saaras:v4` via `/api/stt` (`SARVAM_API_KEY`) |
| Text-to-speech (Hindi voice) | `window.speechSynthesis` with a hi-IN voice | **ElevenLabs Hindi voice** (`ELEVENLABS_API_KEY`, model `eleven_flash_v2_5`) via `/api/tts`; Sarvam Bulbul `bulbul:v3` as second choice |
| Extraction | Rule-based extractor (`lib/extract.ts`) | OpenAI JSON-schema extraction, temperature 0, via `/api/extract` (`OPENAI_API_KEY`, `OPENAI_MODEL`) |

Every paid call has a fallback. If a provider fails or has no key, the app silently uses the free path. A badge in the corner shows which mode
is active, for example "Sarvam key not set — using browser voice". Keys live only on the server and are never sent to the browser.
`GET /api/status` returns `{ "sarvam": bool, "openai": bool, "elevenlabs": bool }`.

**ElevenLabs Hindi voice.** Set `ELEVENLABS_API_KEY` and every spoken line (read-backs, questions, hisaab) uses ElevenLabs. The order is ElevenLabs, then Sarvam, then the browser voice. If `ELEVENLABS_VOICE_ID` is empty, the server picks a Hindi-capable voice from your account. To choose one yourself, add a Hindi voice to *My Voices* in the ElevenLabs Voice Library and paste its ID. Numbers are normalised to Hindi (`language_code: "hi"`), and repeated lines are cached in the browser to save credits. The Voice Library can't be used through the API on the free tier. ElevenLabs default voices expire on 31 Dec 2026, so pin your own voice for anything long-lived.

To use keys: `cp .env.example .env`, fill it in, then run `docker compose up --build`. Optional overrides: `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL`, `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER`.

## Tests

```bash
npm install
npm test
```

There are 52 Vitest tests covering:

- the Hindi number parser (`tests/numbers.test.ts`)
- the extractor, corrections, yes/no and intents, sanity checks and fuzzy names (`tests/extract.test.ts`)
- the ElevenLabs request shape and fallback (`tests/elevenlabs.test.ts`)
- the hash chain and tamper detection, the pure-JS SHA-256 fallback, demo data, hisaab numbers and read-back phrasing (`tests/ledger.test.ts`)

## Architecture

```
 ┌───────────────────────── Browser (all worker data stays here) ─────────────────────────┐
 │                                                                                         │
 │  🎤 MicButton ──► lib/voice.ts ──► transcript ──► lib/extract.ts ──► Fields             │
 │   (AnalyserNode     │  Web Speech API (hi-IN)        │ numbers.ts (Hindi numbers)        │
 │    volume meter,    │  or /api/stt (Sarvam)          │ fuzzy names from past entries     │
 │    2 s silence)     │                                │ or /api/extract (LLM, optional)   │
 │                     ▼                                ▼                                   │
 │               lib/phrases.ts ◄── read-back ── missing-field Qs ── sanity check          │
 │               (every spoken line)   │                                                   │
 │                     │ speak()       ▼ haan / nahi / "700 nahi 750" / ✅ ❌               │
 │                     ▼                                                                   │
 │        speechSynthesis or /api/tts (ElevenLabs → Sarvam)        lib/ledger.ts ── SHA-256 hash chain ──►       │
 │                                           localStorage (bolbahi.entries.v1)             │
 │                                                │                                        │
 │                     lib/hisaab.ts ◄────────────┼────────────► /ledger (calendar)        │
 │                     weekly earned/received/owed│              /record (print)           │
 └────────────────────────────────────────────────┼────────────────────────────────────────┘
                                                  │ optional, only if keys are set
                         Next.js route handlers: /api/status · /api/stt · /api/tts · /api/extract
                         (keys read from process.env at request time; never shipped to the client)
```

* **No database.** All data is in `localStorage`, so the app runs the same in Docker or on Vercel with no server state.
* **Hash chain.** Each entry stores `prev_hash` and `hash = SHA-256(entry fields + prev_hash)`. The Work Record page re-verifies the whole chain.
* **Settlement.** Advances and payments pay off the oldest unpaid day per employer (FIFO). That gives the ledger colours: green = paid, red = owed, orange = incomplete, grey = not logged.
* **Config** is in `lib/config.ts`; the state minimum wage, with its source and dates, is in `config/states/DL.json`.

## Error handling you can see

* Quiet, empty or low-confidence speech → "आवाज़ साफ़ नहीं आई…". After 2 failures the app switches to the tap keypad.
* No Web Speech API (e.g. Firefox) → "इस ब्राउज़र में आवाज़ नहीं चलेगी — Chrome खोलिए", and the tap form is shown.
* Mic permission denied → a Hindi message and tap mode.
* 8 s of silence while waiting for haan/nahi → the app asks once more, then waits for the ✅ / ❌ buttons.
* Settings → "सब मिटाओ" deletes everything after two confirmations (a button, then your PIN).

## Roadmap

* **WhatsApp voice-note intake.** Forward a voice note to a number and get the read-back as a reply.
* **Missed-call IVR** for feature phones. Give a missed call, get a call back, speak your entry.
* **Co-worker voice confirmations.** "Ramesh bhi tha" sends Ramesh a one-tap confirm, which makes the record stronger.
* **UPI SMS matching.** Auto-match incoming UPI credit SMS to owed days.
* **Worker-approved reminder calls** to employers about dues, only when the worker approves each one.
* **Union group claims.** Pool hash-chained ledgers so a union can file a claim for many workers.
