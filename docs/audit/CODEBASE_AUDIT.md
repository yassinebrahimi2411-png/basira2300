# BASIRA — Codebase audit

Scope: every file in the project as delivered (HTML, CSS, `js/`, `api/`, config, assets, `tools/dinar-vision`).
Method: read the code and grep for fallbacks; run syntax checks; headless-browser walk-through (Chromium, fake camera). **No real-device, screen-reader or live-API testing has been done.**

## Architecture (as built)

- Static site, vanilla JS, plain `<script>` files sharing `window.BASIRA`. No build step. Deploy target: Vercel.
- `js/state.js` settings + event bus · `i18n.js` strings (en/fr/ar full; arq overrides; tzm partial) · `speech.js` TTS/STT wrapper · `vision.js` OCR/QR/YOLO/dinar/quality · `api.js` backend client · `modules.js` simulated content + NLU + dialogue + hands-free loop · `screens.js` six-tile navigation engine · `app.js` shell.
- `api/*.js` Vercel functions: `vision`, `chat`, `tts`, `asr`, `health`; `_lib.js` shared guard/Anthropic client. `dev-server.js` local only.
- `sw.js` stale-while-revalidate cache of the shell (excludes `/api/`).

Size: about 2,600 lines of JS/CSS/HTML excluding assets. Architecture is small and understandable; no framework to remove.

## Verified

| Check | Result |
|---|---|
| `node --check` on every JS file | pass |
| Every screen has exactly 6 tiles (every screen reached in the walk-through, Arabic RTL too) | pass (headless) |
| Cloud Read / See / Identify, Privacy toggle, SR toggle, voice "back", returning-user start | pass against **mock** backend only |
| Backend input validation (bad task, non-JPEG, oversize, origin, rate limit) | pass (mock mode, curl) |
| Dinar library decode + totals with a fake model | pass (4 languages) |
| Live Anthropic / ElevenLabs / ASR upstream | **not tested** |
| Real Tesseract, YOLO, jsQR, dinar model | **not tested** (no network here; models absent) |
| Real phone, TalkBack, real voices, real microphone | **not tested** |

## Findings (code level)

| # | File | Finding | Severity |
|---|---|---|---|
| C1 | `js/speech.js` | When no voice exists, `simulate()` waits a timer and shows a caption. A blind user hears nothing and is told nothing audible. | Critical |
| C2 | `js/screens.js` L67, 123, 142, 241, 284, 315-340, 382-406, 413 | Sample content (scenes, reading text, money, products, medicine, routes, hazard alert) is returned as if it were results. It is announced with a spoken "simulation" notice, but the content still looks real and the notice is easy to miss. | Critical |
| C3 | `js/screens.js` `startRoute`, `route_done` | Routes are canned. The app can say a route is finished. There is no geolocation code at all. | Critical |
| C4 | `js/vision.js` `describe`, `api/vision.js` prompt | Distance words ("close / mid / far") come from bounding-box area, and the cloud prompt asks for distance "in steps or metres". Neither is a measurement. | High |
| C5 | `js/modules.js` `hfLoop` | Hands-free repeats browser SpeechRecognition to catch the wake phrase. Not a wake-word engine; stops when the tab sleeps or screen locks. UI wording does not state this. | High |
| C6 | `js/i18n.js` / `config.js` | Tamazight: partial strings, TTS list falls through to French, speech-recognition `rec:'fr-FR'`, OCR `fra+eng`. French is used silently. | High |
| C7 | `js/app.js` | First touch is swallowed to unlock audio. A blind user's first tap does nothing audible except an earcon (no spoken instruction before that). | High |
| C8 | `api/_lib.js` | Rate limit is an in-memory `Map`: per-instance, resets on cold start, trusts `x-forwarded-for`. Origin check passes when no `Origin` header is sent. | Medium |
| C9 | `index.html` | Meta description says "4 big options per screen"; app uses 6. Page `<title>` is not per-screen on first load. | Low |
| C10 | `README.md` | Line 4 says "no backend, no API keys"; "What is real and what is simulated" table predates the backend, OCR, YOLO and money code. | Medium |
| C11 | `css/styles.css` | Large block of obsolete rules (tabbar, ctrlbar, tiles) left from earlier designs. | Low |
| C12 | `js/modules.js` | `K.read` includes very short keywords ("lis", "read") that can fire inside normal sentences ("I read a book"); a stop word anywhere triggers stop. | Medium |
| C13 | `js/config.js` | YOLO and dinar model URLs point to files that are not shipped; features silently degrade. | Medium |
| C14 | `api/vision.js` | JSON output from the model is parsed with `extractJson` but fields are not validated (types, length) before being spoken. | Medium |
| C15 | project | No automated tests in the repo for the app (only ad-hoc scripts in a scratch folder). | Medium |

## Corrections to claims made earlier by me

- The earlier hand-off described the preview as showing "samples"; it also silently let a few paths speak samples after camera failure. See C2.
- "Offline support: partial" is accurate: shell is cached, but OCR/YOLO libraries load from a CDN at first use and are not cached by the worker (`sw.js` ignores cross-origin).
