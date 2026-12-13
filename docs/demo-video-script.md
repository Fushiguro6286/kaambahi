# KaamBahi demo video script (target: 2:45, max 3:00)

Record on a laptop with **Chrome** at http://localhost:3000/?demo=1 after `docker compose up --build`. Docker turns on signing, receipts and the saathi flow. The hosted Vercel site has no server storage, so use it only for a keyless fallback take.
Use the Windows screen recorder (**Win + Alt + R**) or OBS, with the **microphone on**, so viewers hear you speak to the app and hear it reply.
Zoom the browser to about 125%, or use a 390 px phone view in DevTools.
Before recording, press **R** (localhost and demo data only) to reset the seed so the first screen is fresh. Have a second tab open on `/union/review` and a phone or second window ready on `/s#token` for the saathi scene.

Demo PINs: Sunil 1234, Sunita 5678, union signer 4321.

| Time | Show on screen | Say / do |
|---|---|---|
| 0:00-0:15 | Home page "कामबही KaamBahi" | "Crores of daily-wage workers are paid in cash on verbal promises. To register with the welfare board they need proof of 90 days of work, and most have none. KaamBahi lets them build that proof by speaking one sentence a day." |
| 0:15-0:25 | Demo loaded (`/?demo=1`), DEMO stamp visible | "This is Sunil, a beldar in Delhi. 98 days are logged and 94 of them count. No API keys: this runs on free browser voice." |
| 0:25-0:55 | **Hold** the mic and say: *"Aaj Rathore ji ki site pe saade aath ghante, saade paanch sau tay, dhai sau advance, Ramesh bhi tha."* | Live transcript shows. The app asks only for slots it is missing, then reads the entry back in short clips. Don't talk over it. |
| 0:55-1:10 | While it reads back, **say**: *"700 nahi 750"* | Barge-in cuts the read-back and it repeats with the new rate. Then say *"haan"*. Chime, entry saved. "Signed and timestamped by the server." |
| 1:10-1:25 | Tap **📒 Ledger** | "Green is settled, red is owed, orange is incomplete." Open today: evidence band, ▶ the worker's own voice, saathi confirmations. |
| 1:25-1:45 | Say *"hisaab milao"*, then speak as the contractor: *"tere 18 din hue, 6,000 diye"* | App states the difference in two lines with a side-by-side table. "A promise is saved as a signed vaada note. The contractor's audio is never stored." |
| 1:45-2:05 | Say *"saboot banao"* → **Work Record** (`/record`) | Scroll: bilingual, evidence bands, totals, signer block, QR. "Not a government certificate. It is evidence for a union or employer to check and sign." |
| 2:05-2:20 | Scan the QR to open `/v#…` | Green **VALID**: masked name, period, days by band. "Checked in the browser against committed public keys. No wages, employers or audio are shown." |
| 2:20-2:35 | Open `/union/review`, enter 4321, approve the record | "The union signer approves, the record is re-signed, and the worker sees 'यूनियन ने जाँच की ✓'." |
| 2:35-2:45 | Press **T** (tamper day 47), open the Ledger | Red "बदला गया: old → new" appears. "Edit a signed row and the ledger catches it." |
| 2:45-2:55 | Optional: the saathi page `/s#token` in Bengali, or the keypad | "A co-worker confirms in person, in Bengali, with one tap. With no mic, big buttons take over." |
| 2:55-3:00 | GitHub repo URL | "Open source. `docker compose up`, no keys needed." |

Upload to YouTube as **Unlisted** (or Public). Keep it at 3:00 or less. Vimeo and Drive links are rejected.
If time runs over, drop the saathi/keypad row first, then the tamper row.
If the read-back is quiet in the recording, raise system volume. On Windows the Hindi voice is "Microsoft Kalpana / Hemant" if installed, under Settings → Time & language → Speech.
Press **F** to force cached or browser voice if the network is flaky. **1-4** play the backup clips in `public/backup/`, if you added them.
