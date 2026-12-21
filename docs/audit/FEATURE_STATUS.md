# BASIRA — Feature status

Legend: **Works** = verified in a browser test · **Partial** · **Simulated** (returns made-up/sample content) · **Missing** · **Untested** (code exists, never run for real).
"Blind-ready" asks: can a blind person do it alone, today, with trustworthy output? Currently **no feature is blind-ready**.

| Feature | Status | What works | Simulated / missing | Needs externally | Needs testing | To become blind-ready |
|---|---|---|---|---|---|---|
| Six-tile navigation, voice announce of positions | Works (headless) | 6 tiles on every screen, spoken position + label, long-press repeat/home, keys 1-6 | Position phrases rely on TTS actually speaking (C1) | – | TalkBack, VoiceOver, real voices | Honest speech layer; first-launch onboarding; tested focus order |
| Language choice + memory | Works | 4 tiles, remembered | Tamazight partial | native translator | all languages by native speakers | Per-language capability report |
| Speech output | Partial | Browser TTS when voice exists; optional server TTS | Falls to timer + caption (C1) | ElevenLabs key + voice; Arabic/Darija voices on device | every language on S20+ Chrome | Replace simulation with audible error/alternative; diagnostics screen |
| Speech input | Partial | SpeechRecognition (Chrome sends audio to Google) | Tamazight uses French recogniser; ASR proxy untested | ASR server for Kabyle | S20+ mic + permission flows | Spoken permission/error messages; session control |
| Wake word "Hey BASIRA" | Partial | Re-listening loop while tab is open | Not a real wake-word; dies with screen lock | – | battery, restarts, noise | Rename to **Start voice session**; no background claims |
| READ (camera) | Partial | Capture + quality check + Tesseract (ar/fr/en) + cloud read | Falls to sample medicine text when engine unavailable (C2); no orientation, no paragraph reading order, no skip/sentence controls | tesseract.js CDN (cached?), traineddata | real documents, Arabic RTL | Strict mode; sentence/paragraph navigation; orientation check |
| READ (samples) | Simulated | – | 3 sample texts | – | – | Move to Demo Mode only |
| SEE (cloud) | Untested live | Describe, ask by voice, read text, uncertainty | Prompt asks for distances (C4) | Anthropic key | accuracy, safety wording | Remove distance claims; hazard-first wording validation |
| SEE (YOLO) | Missing model | Decode/NMS verified on synthetic tensor | No `yolov13n.onnx` (AGPL) | model export | accuracy, speed on phone | Install model, tracker, de-duplication |
| SEE (scenes) | Simulated | – | kitchen/street/room samples | – | – | Demo Mode only |
| TALK | Partial | Local NLU commands; cloud chat if enabled | NLU keyword collisions (C12) | Anthropic key | Darija understanding | Voice-session control; "what can I say?" |
| GUIDE ME | Simulated | – | Canned routes, simulated hazard alert, no GPS | geolocation + routing API (e.g. OSRM/Valhalla/Google) | GPS accuracy | Real location + routing, safety boundary text |
| IDENTIFY: QR/barcode | Untested | BarcodeDetector + jsQR | – | jsQR CDN | real codes, S20+ camera | Spoken framing guidance |
| IDENTIFY: product/medicine | Partial | OCR text or cloud answer + pharmacist warning | Sample fallback (C2); no product database | optional database | real labels | Strict mode; never state dose safety |
| IDENTIFY: money | Partial | dinar-vision integrated (counts, totals, warnings) | **No trained model**; fallback to cloud or sample | training dataset + training | independent test photos | Train/validate; ask for new photo when unsure |
| Cloud AI toggle + consent | Works (mock) | Off by default; spoken consent | – | – | wording review by blind users | – |
| Screen-reader mode | Partial | Silences BASIRA; caption live region | Untested with TalkBack | – | TalkBack/VoiceOver | Make automatic; remove need for a setting |
| Settings (speed, contrast, text size, privacy) | Works | all toggles | – | – | – | – |
| Backend (`api/`) | Works (mock) | validation, origin, rate limit | persistent limiter, live providers | keys, Upstash/Vercel firewall | load, cost | See SECURITY_AUDIT |
| PWA / offline shell | Partial | cached shell | CDN libs and models not cached | – | airplane-mode test | Cache libraries/models deliberately |
| MY SCREEN | Missing | – | – | – | – | Scope to BASIRA pages only |
| VOLUNTEER | Missing | – | – | server, consent flow, moderation | legal review | Consent-based request design |
| Money helper (manual totals, receipts) | Missing | – | – | – | – | Later phase |
| Diagnostics screen | Missing | – | – | – | – | Phase 1 |


---
## Update after the "real features" pass (not yet tested on a real phone, screen reader or Firefox)

Done in code and headless-tested with stubs: honest speech layer (no simulated speech, voice scoring, voice picker, sentence chunks, spoken no-voice notice), accessible Start button, strict mode with Demo mode, camera Cancel + shutter cue + photo-from-phone, sentence reader, COCO-SSD fallback detector with hazards first and no distances, real GPS + OpenStreetMap walking guidance, honest Identify, System check screen, server speech-to-text route for Firefox, tighter voice-command matching.
Still open: real-device and TalkBack testing, Firefox testing, trained money model, Tamazight voice/recognition/OCR, rate limiting (SECURITY_AUDIT S1–S4), Volunteer, My Screen.
