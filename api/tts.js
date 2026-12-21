/* POST /api/tts { text, lang } → audio/mpeg.  Fallback for devices with no voice for the language (ElevenLabs, multilingual).
 * Tamazight is not supported by this provider; the app falls back to captions for it. */
'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.guard(req, res, 'POST')) return;
  try {
    const c = L.cfg(), body = await L.readJson(req), text = L.cleanText(body.text);
    if (!text) return L.send(res, 400, { error: 'text_missing' });
    if (text.length > 800) return L.send(res, 400, { error: 'text_too_long' });
    if (!c.elevenKey || !c.elevenVoice) return L.send(res, 503, { error: 'not_configured' });
    const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(c.elevenVoice), {
      method: 'POST', headers: { 'xi-api-key': c.elevenKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' })
    });
    if (!r.ok) return L.send(res, 502, { error: 'upstream_' + r.status });
    L.send(res, 200, Buffer.from(await r.arrayBuffer()), { 'Content-Type': 'audio/mpeg' });
  } catch (e) { L.fail(res, e); }
};
