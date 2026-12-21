/* POST /api/asr (multipart: file, lang) → { text }.
 * Provider 1: OpenAI Whisper (set OPENAI_API_KEY) — good for Arabic, French, English. NOT Tamazight/Kabyle.
 * Provider 2: your own server (set ASR_UPSTREAM_URL, e.g. a Mmeslay-style Kabyle backend) — used for lang=tzm when set.
 * Audio is forwarded and never stored or logged. */
'use strict';
const L = require('./_lib');
const MAX = 4 * 1024 * 1024;
const WHISPER_LANG = { ar: 'ar', arq: 'ar', fr: 'fr', en: 'en' };
function langFromBody(raw, ct) {
  const m = /name="lang"\r\n\r\n([a-z]{2,3})\r\n/.exec(raw.toString('latin1')); return m ? m[1] : '';
}
/* Extract the audio file part of a multipart body → {type, data} */
function filePart(raw, ct) {
  const m = /boundary=(.+)$/i.exec(ct); if (!m) return null;
  const b = Buffer.from('--' + m[1].replace(/^"|"$/g, ''), 'latin1'); let pos = 0;
  while ((pos = raw.indexOf(b, pos)) >= 0) {
    const hEnd = raw.indexOf('\r\n\r\n', pos); if (hEnd < 0) return null;
    const head = raw.slice(pos, hEnd).toString('latin1'), next = raw.indexOf(b, hEnd);
    if (/name="file"/.test(head) && next > 0) {
      const t = /Content-Type:\s*([^\r\n;]+)/i.exec(head);
      const type = ((t && t[1]) || 'audio/webm').trim();
      return { type: type === 'application/octet-stream' ? 'audio/webm' : type, data: raw.slice(hEnd + 4, next - 2) };
    }
    pos = hEnd;
  }
  return null;
}
module.exports = async (req, res) => {
  if (!L.guard(req, res, 'POST')) return;
  try {
    const c = L.cfg();
    const ct = String(req.headers['content-type'] || '');
    if (!/^multipart\/form-data/i.test(ct)) return L.send(res, 400, { error: 'multipart_required' });
    const raw = await L.readRaw(req, MAX);
    const lang = langFromBody(raw, ct);
    if ((lang === 'tzm' || !c.openaiKey) && c.asrUpstream) {
      const r = await fetch(c.asrUpstream, { method: 'POST', headers: { 'content-type': ct }, body: raw });
      if (!r.ok) return L.send(res, 502, { error: 'upstream_' + r.status });
      const j = await r.json().catch(() => ({}));
      return L.send(res, 200, { text: String(j.text || j.transcript || j.transcription || '') });
    }
    if (!c.openaiKey && c.geminiKey) {
      if (lang === 'tzm') return L.send(res, 501, { error: 'language_not_supported' });
      const f = filePart(raw, ct);
      if (!f) return L.send(res, 400, { error: 'file_missing' });
      const name = { ar: 'Modern Standard Arabic or Algerian Arabic (Darija)', arq: 'Algerian Arabic (Darija)', fr: 'French', en: 'English' }[lang] || 'the spoken language';
      const text = await L.geminiCall({ system: 'You are a speech-to-text engine. Output only the exact words spoken, in the language spoken, with no comments. If there is no speech, output nothing.',
        parts: [{ inlineData: { mimeType: f.type, data: f.data.toString('base64') } }, { text: 'Transcribe this audio. Expected language: ' + name + '.' }], maxTokens: 300 });
      return L.send(res, 200, { text: text.replace(/^"|"$/g, '').trim() });
    }
    if (!c.openaiKey) return L.send(res, 503, { error: 'not_configured' });
    if (lang === 'tzm') return L.send(res, 501, { error: 'language_not_supported' });
    // Re-post the same multipart body to Whisper, adding the model field.
    const boundary = /boundary=(.+)$/i.exec(ct)[1].replace(/^"|"$/g, '');
    const extra = Buffer.from('--' + boundary + '\r\nContent-Disposition: form-data; name="model"\r\n\r\nwhisper-1\r\n' +
      (WHISPER_LANG[lang] ? '--' + boundary + '\r\nContent-Disposition: form-data; name="language"\r\n\r\n' + WHISPER_LANG[lang] + '\r\n' : ''), 'latin1');
    const body = Buffer.concat([extra, raw]);
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { authorization: 'Bearer ' + c.openaiKey, 'content-type': ct }, body });
    if (!r.ok) return L.send(res, 502, { error: 'upstream_' + r.status });
    const j = await r.json().catch(() => ({}));
    L.send(res, 200, { text: String(j.text || '') });
  } catch (e) { L.fail(res, e); }
};
