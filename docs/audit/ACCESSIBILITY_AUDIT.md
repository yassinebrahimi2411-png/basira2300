# BASIRA — Accessibility audit (blind-first)

Baseline: WCAG 2.2 AA plus the stricter test "can a blind person finish the task alone?".
Method: code inspection and headless-browser checks. **No TalkBack / VoiceOver / NVDA session has been run**, so everything below marked "believed" is unverified.

## What exists

- Tiles are real `<button>`s with `aria-label` = position + label + state (e.g. "top left: Camera permission, ON").
- One `<h1 class="sr-only">` per screen; focus moves to it on each render (`render()` in `screens.js`).
- `#caption` is `role=status aria-live=polite`; `#alert` is `role=alert aria-live=assertive`.
- Own spoken layer: announces screen title, option count, each option with position; long-press repeats; long-press Back goes home.
- Keyboard: 1–6, Backspace/Esc, R, H. Focus ring present. High contrast, text scale, reduced-motion CSS.
- Haptics, wake lock, spoken error handler, optional Screen-reader mode (BASIRA silent).

## Findings

| # | Area | Finding | Why it matters | Severity |
|---|---|---|---|---|
| A1 | Speech | No audible output when a voice is missing; timer + caption only (`speech.js`). | Blind user waits for audio that never comes. | **Critical** |
| A2 | Double speech | BASIRA's own TTS and TalkBack both speak when TalkBack is on and SR mode is off (default). Two voices at once is unusable. | Most blind phone users run TalkBack. | **Critical** |
| A3 | First launch | First touch is swallowed to unlock audio, but nothing is spoken before it. A blind user does not know to touch. The only prompt is a visual caption. | Cannot start. | **Critical** |
| A4 | Simulated results | Sample content is spoken as results (see FEATURE_STATUS). | Misleading to someone who cannot check visually. | **Critical** |
| A5 | Camera flow | Auto-capture after a spoken countdown, no way to cancel; no spoken "camera is on / photo taken" cue except speech; no shutter earcon or haptic at capture. | Disorienting, no undo. | High |
| A6 | Focus + live regions | Focus is moved to the `<h1>` and `#caption` also announces the same text; with TalkBack both read the title/options. Needs a rule: one announcement path. | Repeated/conflicting speech. | High |
| A7 | Gesture dependency | Repeat = long-press (650 ms). TalkBack intercepts touch: long-press may need double-tap-and-hold; behaviour is untested. Explore-by-touch + double-tap activation is how TalkBack users operate. | Core repeat/home gestures may not work. | High |
| A8 | Accessible names | Names include position text, which TalkBack users also hear from layout. Duplicate meaning, verbose. Needs testing and likely a shorter name with position in `aria-description`. | Verbosity. | Medium |
| A9 | Loading states | "Please wait" is spoken once; no repeating tick for long OCR (up to 90 s) or model load; no timeout message. | Users think the app froze. | High |
| A10 | Confirmation / undo | No confirm for Cloud AI toggle off→on (consent spoken but no yes/no), no cancel while capturing or listening. | Accidental uploads. | High |
| A11 | Mic status | Mic active state is `B.rt.micActive` + earcons; there is no persistent, screen-reader-readable "microphone on" indicator in the page now that status chips were removed. | Privacy and awareness. | High |
| A12 | Language | Tamazight spoken with a French voice, without telling the user. Arabic/Darija voice quality unknown. | Silent substitution. | High |
| A13 | Voice commands | No "What can I say?" help; NLU uses loose keywords (C12). | Discoverability, mis-triggers. | Medium |
| A14 | Zoom/reflow | 2×3 grid fills the viewport; at 200% text and landscape, labels may clip. Not tested. | WCAG 1.4.4 / 1.4.10. | Medium |
| A15 | Colour | State shown with text (ON/OFF) and symbols in the old controls; tiles show state in text. Believed OK. | WCAG 1.4.1 | Low |
| A16 | Page metadata | Meta description says 4 options; `<html lang>` is set from the UI language (good) but `dir` of caption elements per utterance is handled. | Minor | Low |
| A17 | Desktop frame | Desktop shows a phone-shaped frame; irrelevant on phone, may confuse desktop screen-reader users. | Minor | Low |
| A18 | Diagnostics | No screen to test mic, camera, voices per language, network, screen reader. | Cannot self-diagnose silent failures. | High |

## Required acceptance test (from the roadmap)

Blind tester, no instructions: select a language → READ → capture a document → listen → pause → resume → home.
**Current expectation: fail** (A1, A2, A3, A5, A7 each can block it).

## Recommended fixes (summary, nothing implemented yet)

1. Spoken-first start: on load, if audio is not unlocked, expose one full-screen "Start" control with an accessible name in all languages, announced by the screen reader; speak after activation.
2. Detect TalkBack-like screen readers heuristically is unreliable; instead ask once at onboarding ("Do you use a screen reader? Yes / No") and default BASIRA speech OFF when Yes.
3. Replace silent simulation with: audible beep + "No voice for this language" via any available language, or switch automatically to server TTS, or tell the user to use their screen reader.
4. Single announcement path: either focus-driven (screen reader) or own TTS, never both.
5. Provide button alternatives to long-press (a visible/accessible "Repeat" and "Home" item in each screen's reading order, outside the six tiles if needed).
6. Camera: cancel control, shutter cue, spoken result of quality check, retake.
7. Diagnostics screen.
8. Test with TalkBack on the S20+ before further features.
