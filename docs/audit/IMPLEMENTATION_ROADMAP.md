# BASIRA — Implementation roadmap (proposal, awaiting approval)

Nothing here has been implemented. Order follows the phases in the directive; each phase ends with a stated test.

## The ten most important improvements, in priority order

1. **Honest speech layer** (A1, C1). Remove silent timer simulation. If no voice: tell the user audibly in a language that has a voice, offer server voice (if consented) or "use your screen reader", and show it in diagnostics.
2. **Screen-reader coexistence** (A2, A6, A7). Onboarding question "Do you use TalkBack/VoiceOver?"; one announcement path only; button alternatives to long-press; test focus order.
3. **Accessible first launch** (A3). A single, screen-reader-announced Start control, then spoken onboarding (language, how it works, how to go back) without needing to see.
4. **Strict mode vs Demo Mode** (C2, C3, A4). Production never returns samples; unavailable features say so. Demo Mode is a separate, loudly labelled setting.
5. **READ done properly** (Phase 3). Camera cancel/retake and shutter cue, orientation check, paragraph/sentence navigation (next/previous/repeat sentence, from the start), unreadable-page message, Arabic RTL and mixed-language handling, progress and timeout speech for OCR.
6. **Diagnostics screen** (A18). Mic, camera, voices per language, speech recognition, network, backend, model files present, screen-reader hint — all spoken.
7. **Remove unsupported safety/distance claims** (C4, C14, S5, S6). No distances unless measured; "no object detected" never means "clear"; validate and cap model output; keep hazard-first wording.
8. **Voice session instead of wake-word claims** (C5, C12). "Start voice session" / "Goodbye BASIRA" / "Stop"; spoken mic and permission errors; visible, readable mic status; tighter command matching and "What can I say?".
9. **Tamazight honesty** (C6, A12). Declare which capabilities exist (UI partial, TTS none, STT none, OCR untested); ask the user which fallback to use instead of using French silently; do not advertise Tifinagh OCR until validated.
10. **Backend hardening and privacy** (S1–S4, S9, S12). Persistent distributed rate limit, platform IP header, consent text covering server TTS and browser speech recognition, SRI/CSP, privacy policy.

Then: README/metadata corrections (C9, C10), repo tests, SEE with a real model, IDENTIFY (QR, labels, trained money model), GUIDE ME with real GPS and routing, MY SCREEN, VOLUNTEER.

## Phases and completion tests

| Phase | Work | Completion condition | Needs from you |
|---|---|---|---|
| 1 | Items 1–4, 6 | Tester with TalkBack on the Galaxy S20+ navigates every menu alone | Test on the phone and report what is heard |
| 2 | Voice system (items 8, 9, STT/TTS validation per language) | Speech in/out reliable in ar, fr, en; known gaps declared for Darija/Tamazight | List of voices installed on the phone |
| 3 | READ (item 5) | The acceptance test: language → READ → capture → listen → pause → resume → home, unaided | Printed Arabic/French/English samples; ideally a blind tester |
| 4 | SEE | Real model installed; detections announced without repetition; no safety claims | Exported YOLO model (AGPL decision), Anthropic key |
| 5 | TALK | Continuous voice session with stop/repeat | Anthropic key |
| 6 | IDENTIFY | QR/barcodes, labels, trained money model validated on independent photos | Money photo dataset and training time |
| 7 | GUIDE ME | Real position and a real routing service; GPS accuracy spoken | Routing provider choice and key |
| 8 | MY SCREEN, VOLUNTEER | Consent-based flows | Product and legal decisions |
| 9 | Language validation | Each capability tested per language by native speakers | Native testers |
| 10 | Production readiness | Security, privacy, accessibility, usability review with blind participants | Approval to deploy publicly |

## Decisions needed from you before work starts

1. Should Phase 1 default to "BASIRA speaks" or "screen reader speaks"? (Recommendation: ask once at onboarding.)
2. Is server TTS (ElevenLabs) acceptable as the Arabic/Darija voice, given it sends spoken text to a third party?
3. Demo Mode: keep it (hidden behind a clearly labelled setting) or remove all samples?
4. Which routing provider is acceptable for GUIDE ME?
5. Do you have, or can you obtain, blind testers and Algerian money photos?
