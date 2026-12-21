# BASIRA (بصيرة) — frontend prototype

Multilingual assistive vision & voice companion for blind and low-vision users.
Vanilla HTML/CSS/JS, **no build step**. Deploys on Vercel as a static site plus optional serverless functions in `api/` (API keys only as server environment variables, never in the code).

## Structure
```
index.html            app shell (semantic landmarks, live regions)
css/styles.css        navy/teal/gold theme, high-contrast mode, RTL-safe (logical properties)
js/config.js          optional integrations (model path, OCR languages, ASR server URL)
js/vision.js          OCR, QR/barcode scan, YOLO-ONNX detection, ASR-server client
js/state.js           settings (localStorage, optional) + runtime flags + event bus
js/i18n.js            ar · arq (Darija) · tzm (Tifinagh, PARTIAL) · fr · en, fallback chains, icon-pack paths
js/speech.js          SpeechSynthesis / SpeechRecognition wrappers + honest no-voice handling + earcons
js/modules.js         Talk shortcut phrases, local command parser, dialogue state machine, wake-word loop
js/screens.js         blind-first navigation: every screen = exactly 6 tiles, spoken positions, long-press repeat/home
js/app.js             shell, caption overlay, keyboard shortcuts (1-6, Backspace, R, H, Esc), spoken labels on focus
assets/icons/<Pack>/  Arabic · French · English · Tamazight icon pack (with fallback to English → Arabic → logo)
assets/logo/          logo + 192/512 app icons
vercel.json, manifest.webmanifest
```

## Deploy on Vercel (static)
1. Push this folder to a GitHub repo (or run `npx vercel` inside it).
2. Vercel → **Add New → Project** → import the repo. Framework preset: **Other**. Build command: *none*. Output directory: *(leave empty / root)*.
3. Deploy. HTTPS is automatic — required for camera, microphone and speech recognition on phones.

Local test: `python3 -m http.server 8000` then open `http://localhost:8000` (localhost counts as secure).

## What is real (strict mode is the default)

BASIRA returns **real results or says it cannot**. There is no demo mode and no sample, simulated or mock data anywhere in the app or the server.

| Feature | Works with no API key? | Notes |
|---|---|---|
| Six-tile spoken navigation, 4 languages, memory of language | yes | needs a voice for the language (System check tells you) |
| Speech output | yes | best installed browser voice is chosen; **Settings → Voice and speed → Change voice**; no voice ⇒ BASIRA says so (never silent pretending); server voice with Cloud AI + ElevenLabs |
| Speech input | Chrome/Edge/Safari yes; **Firefox no** | Firefox/Tamazight: server recognition via `/api/asr` (Cloud AI + `OPENAI_API_KEY`; not Tamazight) |
| READ: camera or photo from phone or copied text | yes | Tesseract OCR (downloads on first use, internet needed), orientation retry, reads sentence by sentence: pause, next, previous, repeat, from start |
| SEE: camera or photo | yes | COCO-SSD detector downloaded on first use (80 object types, hazards first); Cloud AI gives richer descriptions and questions. Never says the way is clear, never gives distances |
| GUIDE ME | yes (internet + GPS) | real position, OpenStreetMap search, walking route, spoken turns, re-route; always with a safety warning |
| IDENTIFY: QR/barcode | yes | BarcodeDetector or jsQR |
| IDENTIFY: medicine/product | yes | reads the label text; never judges dose or safety |
| IDENTIFY: money | needs trained model or Cloud AI | see dinar-vision section |
| TALK | partly | local commands; open questions need Cloud AI |
| Hands-free | partly | listens only while the page is open; **not** a background wake-word |

First visit: one full-screen "Start" button (announced by screen readers) unlocks audio, then the spoken intro begins. If the page shows "needs JavaScript", you opened the file in a viewer that blocks scripts: open the **https address** in Chrome, Firefox or Samsung Internet.

## BASIRA's own voice (optional, free)

Settings → Voice and speed → **Change voice** → choose **BASIRA voice**. It downloads a neural voice (about 40 MB per language, Arabic / French / English, once) that runs inside the page, so it sounds the same on every browser and does not depend on the device's voices. Nothing you say is sent anywhere; only the model files are downloaded (from Hugging Face via jsDelivr). Until it is ready the device voice speaks. Tamazight has no model. Licence: the MMS-TTS models are **CC-BY-NC 4.0 (non-commercial)**, so check this before any commercial release. The first sentence of each reply takes a moment to generate on slow phones.

## Money (Algerian dinar)

With Cloud AI on (Gemini or Anthropic key on the server), Identify → Money photographs the notes and coins; the model only reads each item's value, and the **server adds up the total** and accepts only real dinar values (coins 1, 2, 5, 10, 20, 50, 100; notes 200, 500, 1000, 2000). Anything unclear is counted as unclear and the total is then said to be possibly higher. BASIRA always tells the user to confirm the amount with a trusted person and never authenticates notes. A trained on-device model (tools/dinar-vision) is used first when present.

## Permissions

BASIRA asks for camera, microphone and location only when a feature needs them. It first explains by voice what the browser box is for (a blind user cannot see it), then triggers the browser's own request. If a permission is blocked it says how to unblock it (lock icon → Permissions). Settings → System check → **Permissions** asks for all three and reports their state. Browsers only allow these on https.

## Everyday help (no API keys)

Talk → **Right now** (or just say it): time, date and battery; weather (Open-Meteo); prayer times (Aladhan, Algerian ministry method); what is near you (pharmacy, mosque, bakery, bus stop, hospital, from OpenStreetMap volunteers' data via Overpass); emergency numbers (14 civil protection, 17 police, 1055 gendarmerie, 115 SAMU: please verify these locally). Your approximate position is sent to the service only when you ask, and BASIRA says so the first time. Nearby results are compass directions, not walking routes.

## Test it on your phone (3 steps)

1. Put the project in a GitHub repository (Upload files) and import it at vercel.com (Add New → Project). No build settings needed.
2. Optional keys (Project → Settings → Environment Variables): `GEMINI_API_KEY` (free tier, from aistudio.google.com/apikey: photo reading, scene description, questions and Firefox voice input) or `ANTHROPIC_API_KEY` (used first if both are set), `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_ID`, `OPENAI_API_KEY`. Redeploy.
3. Open the Vercel address in Chrome on the phone, tap **Start**, then Settings → System check to hear what works on that phone.

## Integrated projects (what actually runs)
| Repo | License | What BASIRA does with it |
|---|---|---|
| [android-ocr](https://github.com/SubhamTyagi/android-ocr) | Apache-2.0 | Same engine family (Tesseract 5). In the browser BASIRA uses **tesseract.js** (Apache-2.0, loaded from jsDelivr) for **Read → camera**, **Identify → medicine / product** (Arabic, French, English). |
| [ngx-scanner-qrcode](https://github.com/id1945/ngx-scanner-qrcode) | LGPL-2.1 | Angular-only, so not embedded. **Identify → Scan a code** gives the same function with the browser `BarcodeDetector` (QR, EAN, UPC, Code 128…) and **jsQR** (Apache-2.0) as fallback. |
| [yolov13](https://github.com/iMoonLab/yolov13) | **AGPL-3.0** | **See → camera** runs a YOLO ONNX model in the browser with onnxruntime-web and speaks objects by side (left / ahead / right) and rough distance. **The weights are not included.** Export: `yolo export model=yolov13n.pt format=onnx imgsz=640 opset=12 simplify=True`, then save as `assets/models/yolov13n.onnx`. Until the file exists, See uses the built-in COCO-SSD detector (downloaded on first use). AGPL obligations apply to the model you deploy. |
| [Mmeslay](https://github.com/G1ya777/Mmeslay) | GPL-3.0 | Kabyle speech-to-text (Python backend, Flutter app); not runnable in a static page. Set `asr.endpoint` in `js/config.js` to **your own server** running the backend; Tamazight **Speak now** then records 6 s and POSTs it. The request/response format is generic (`file` → JSON `text`) and **must be adapted to the backend's real API**. Covers Kabyle, not every Tamazight variant. |
| [arabic-sound-lab](https://github.com/real-shafe/arabic-sound-lab) | MIT (code) | Pre-rendered ElevenLabs clips for letters/words, not a speech engine, so it is **not wired in**. Possible later: letter-by-letter spelling in Arabic if you add the clips (check ElevenLabs terms). |
| Medicine-Recognizer | unknown | **Could not be read** (fetch service rate-limited), so nothing was taken from it. Medicine reading uses OCR plus a pharmacist warning. |

Libraries load from jsDelivr on first use, so first OCR/detector use needs internet; if anything fails to load, BASIRA says so and falls back to the sample. Banknote recognition is still a simulation (no model).

## Wiring real AI later
- **OCR / vision**: replace `showRead()` / `showScene()` in `js/modules.js` with a `fetch('/api/…')` to your own serverless function (Vercel `api/` folder) that holds the API key server-side. Never put keys in the frontend.
- **Dialogue**: replace `respond()` fallback (`unknown` intent) with an LLM call; keep the local commands (repeat, slower, stop, language, goodbye) so they work offline.
- **Better Darija/Tamazight speech**: swap `B.speech.speak/listenOnce` for a cloud or on-device TTS/STT engine; the rest of the app only calls those two functions.
- **Native app (Kotlin / Flutter)**: keep the state machine (`STANDBY → WAKE_DETECTED → LISTENING → UNDERSTANDING → PROCESSING → SPEAKING → CONTINUE/GOODBYE`), the i18n dictionaries and the content schema; replace the Web APIs with CameraX / `speech_to_text` / platform TTS and a real wake-word engine.

## Navigation model (blind-first, six rectangles)
The whole screen is exactly **6 big buttons** (2 columns × 3 rows) and nothing else. Language (4 choices) → Main menu: Read · See · Talk · Guide me · Identify · Settings. On sub-screens the last button is always **Back**. BASIRA says the screen name, then each button with its position (top/middle/bottom, left/right, mirrored in RTL), says "<option> selected" on tap and continues into the next screen. **Press and hold** any button to hear the options again; press and hold **Back** to return to the main menu. Keys: 1-6 choose, Backspace back, R repeat, H home, Esc stops speech. Results are spoken and also shown briefly as an on-screen caption. Darija is understood and answered in Talk (it has a hello button) but is not a language tile.

## Safety
Navigation is a simulation and always shows: *BASIRA guidance complements, and never replaces, a white cane or guide dog.* Medicine and money results always advise confirming with a trusted person.

## Keyboard
Tab / Shift+Tab move; Enter/Space activate; **Esc** stops speech. Focusing a button speaks its position and name.

## Backend (optional, Vercel serverless functions in `api/`)

The app works with no backend (on-device OCR, object detection and QR/barcode reading; anything unavailable is reported honestly). With the backend and **Cloud AI turned on by the user**
(Settings → Privacy → Cloud AI, off by default, consent spoken aloud), BASIRA gets real answers:

| Endpoint | Purpose | Needs |
|---|---|---|
| `GET /api/health` | tells the app what is available | – |
| `POST /api/vision` | `task`: read / describe / identify / ask on one JPEG | `ANTHROPIC_API_KEY` |
| `POST /api/chat` | open questions in Talk | `ANTHROPIC_API_KEY` |
| `POST /api/tts` | server voice when the phone has no voice for a language (not Tamazight) | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` |
| `POST /api/asr` | proxy to a Kabyle/Tamazight speech server | `ASR_UPSTREAM_URL` |

Set the variables in Vercel → Project → Settings → Environment Variables (see `.env.example`). **Never commit keys.**
Local run: `cp .env.example .env`, then `node dev-server.js` (no dependencies). `BASIRA_MOCK=1` gives canned replies with no key.

Safeguards: same-origin check, per-IP rate limit (best effort per instance; add Vercel Firewall or Upstash for real limits),
JPEG ≤ ~6 MB, text ≤ 2000 chars, nothing logged or stored. Costs and abuse are yours to monitor.
Tamazight questions are answered in French. TTS/ASR providers and the YOLO weights are **not tested against live services** here.

## Blind-user behaviour added

- Language remembered: returning users go straight to the main menu ("Welcome back").
- Photo quality check before use: too dark → phone light is tried, then spoken guidance; blurry → retry (max 3); poor result is flagged.
- Honest results: if a reader ran and found nothing, BASIRA says so instead of reading a sample. Cloud answers state certainty; medicines always carry a pharmacist warning.
- Screen reader mode (Settings → Speed): BASIRA stays silent, captions go to a live region for TalkBack/VoiceOver.
- Haptics on tap/back/hold/error, screen kept awake, spoken + vibrating error handler, voice "back", app shell cached by `sw.js` (never `/api/`).

## Algerian money (dinar-vision, MIT)

`assets/vendor/dinar-vision.min.js` is the prebuilt library from the supplied **dinar-vision** project (13 classes: coins 1–200 DA, notes 100–2000 DA;
names in Arabic, French, English, Kabyle). Identify → **Money** photographs the money (with the same dark/blur check), counts every coin and note,
speaks each group and the **total**, and always warns that it cannot detect fake notes.
Order of attempts: on-device dinar model → Cloud AI (if the user enabled it) → clearly-labelled sample.

**No trained model is included** (neither in dinar-vision nor here). Until you train one, the on-device step is skipped.
Train it with `tools/dinar-vision/training/` (see `tools/dinar-vision/README.md`: photos → `validate_dataset.py` → `train.py` → `export.py`),
then copy `dinar.onnx` and `model.json` into `assets/models/`. Measure accuracy on photos from a different session before trusting totals.
Kabyle wording is a draft needing native review (use `overrideNames`). The class list is for *denomination only*.
