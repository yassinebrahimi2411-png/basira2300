# BASIRA — Security and privacy audit

Method: code reading and curl tests on the mock server. No penetration test; no live providers.

## Strengths

- API keys only read from environment variables on the server (`api/_lib.js`); none in the client or repo (`.env.example` only).
- `dev-server.js` refuses to serve `.env` and `api/` as static files.
- Inputs validated: task whitelist, JPEG magic bytes, ~6 MB cap, text ≤ 2000 chars, JSON parse errors handled.
- Cross-origin browser calls rejected (403) unless listed in `ALLOWED_ORIGINS`.
- Bodies are not logged or stored. Camera frames are kept in memory only.
- Cloud AI is opt-in and off by default; consent is spoken; offline mode blocks uploads.
- Security headers in `vercel.json` (nosniff, no-referrer, Permissions-Policy).

## Findings

| # | Finding | Impact | Severity | Fix |
|---|---|---|---|---|
| S1 | Rate limit is an in-memory Map per serverless instance (`hits`), reset on cold start, cleared when >5000 IPs. | Easy to bypass; one abuser can run up Anthropic/ElevenLabs cost. | High | Vercel Firewall rate rule or Upstash Redis counter; per-day budget cap; provider spend limits. |
| S2 | Origin check only applies when an `Origin` header exists. A script (curl) without it passes. | Anyone can call `/api/*` directly if they find the URL. | High | Same fix as S1; optionally a signed short-lived token issued to the page; Vercel Bot Protection. |
| S3 | IP taken from `x-forwarded-for` first value. | Spoofable if not behind a trusted proxy. On Vercel use `x-real-ip`/`x-vercel-forwarded-for`. | Medium | Use platform header. |
| S4 | `/api/tts` and `/api/chat` send user text to third parties (Anthropic, ElevenLabs). Consent text mentions images and questions; TTS of every spoken line is also sent when server TTS is used. | Privacy surprise: everything BASIRA says, including OCR'd document text, goes to ElevenLabs. | High | Say so in the consent message or make server TTS a separate consent; do not send read text unless the user agreed. |
| S5 | Prompt injection: text inside a photographed document can instruct the model (read/describe/identify). Output is spoken to a blind user who cannot verify. | Misleading or harmful spoken content. | Medium | System prompt guard, output length caps and validation (C14), never execute tool actions from model output. |
| S6 | Model JSON not schema-validated before being spoken. | Odd or very long output. | Medium | Validate types and length. |
| S7 | `/api/asr` proxies arbitrary audio to `ASR_UPSTREAM_URL`; size limits and content-type check should be reviewed. | Cost/abuse. | Medium | Enforce audio type and max bytes. |
| S8 | Service worker caches same-origin GETs including `js/` files with stale-while-revalidate. A bad deploy can stay for one visit. | Low. | Low | Versioned cache name (exists: `basira-v3`), bump per release. |
| S9 | Third-party scripts loaded at runtime from jsDelivr (tesseract.js, ort, jsQR) without Subresource Integrity or a CSP. | Supply-chain risk on a site handling camera access. | Medium | Pin versions (done), add SRI hashes, add CSP header, or self-host. |
| S10 | `localStorage` holds settings only. No tokens. | OK. | – | – |
| S11 | AGPL/GPL licence boundaries: yolov13 (AGPL-3.0), Mmeslay (GPL-3.0) code is not copied; only an HTTP hook and a model path exist. Dinar-vision MIT. | Compliance when shipping weights/server. | Medium | Keep separation; document in README (done) and re-check before release. |
| S12 | No privacy policy / data-processing notice page. | Required before public use with images/voice. | Medium | Write one; mention providers and retention. |
| S13 | No abuse handling for the future VOLUNTEER feature. | N/A today. | – | Design with moderation and consent. |

## Privacy statements that must stay true

- "By default nothing leaves the phone" — true now, **except** Chrome's SpeechRecognition (audio goes to Google) and CDN script requests (IP visible to jsDelivr). The consent and privacy texts do not mention these. Add them.
