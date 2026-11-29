# KaamBahi demo video script (target: 2:30, max 3:00)

Record on a laptop with **Chrome** at https://kaambahi.vercel.app (or `docker compose up --build` → http://localhost:3000).
Use the Windows screen recorder (**Win + Alt + R**, Xbox Game Bar) or OBS, with the **microphone on**, so viewers hear you speak to the app and hear it reply.
Before recording, open Chrome DevTools → Application → Local Storage → clear it, so the first screen is fresh.
Zoom the browser to about 125% so the text is readable, or use the phone view (DevTools → device toolbar → a 390 px wide phone).

| Time | Show on screen | Say / do |
|---|---|---|
| 0:00–0:15 | Home page title "कामबही KaamBahi" | "Crores of daily-wage workers in India are paid in cash on verbal promises, with no record of days, rates or dues. KaamBahi lets them keep that record just by speaking." |
| 0:15–0:25 | Tap **🧪 Demo data load karo** | "This is Sunil, a beldar. He has about four months of entries already." Point at the badges: "No API keys. This runs fully on free browser voice." |
| 0:25–1:05 | Tap the big 🎤 and **speak**: *"Aaj Rathore ji ki site pe 9 ghante kaam kiya, 700 tay hua, 200 advance mila, Ramesh bhi tha."* | Let the volume meter and live transcript show. The card appears and the app **speaks the read-back**. Don't talk over it. |
| 1:05–1:25 | When it asks "सही है?", **say**: *"nahi, 750"* | It reads back again with ₹750. Only the rate changed. |
| 1:25–1:35 | **Say**: *"haan"* | Chime plus "दर्ज हो गया". Say: "Saved, timestamped and hash-chained." |
| 1:35–1:55 | Tap **🧮 हिसाब सुनाओ** | It speaks earned / received / owed and the minimum-wage warning. Point at the big numbers. |
| 1:55–2:15 | Tap **📒 खाता** → the calendar | "Green is paid, red is money owed, orange is incomplete." Tap today: show the card, transcript and hash, and tap 🔊 to play the read-back. |
| 2:15–2:40 | Back home → tap **📜 मेरा सबूत** | It speaks "95+ दिन दर्ज हैं…" and opens the certificate. Scroll it: bilingual, dates, sites, hashes, "hash chain verified". Click Print / Save as PDF. |
| 2:40–2:55 | Optional: show the tap keypad ("✋ बटन से भरें") | "If there's no mic or the voice isn't clear, it falls back to big buttons." |
| 2:55–3:00 | GitHub repo URL | "Code on GitHub. Runs with docker compose up, no keys." |

Upload to YouTube as **Unlisted** (or Public). Keep it at 3:00 or less. Vimeo and Drive links are rejected.

If the read-back voice is quiet in the recording, raise system volume. On Windows the Hindi voice is "Microsoft Kalpana / Hemant" if installed, under Settings → Time & language → Speech.
