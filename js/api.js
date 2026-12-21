/* BASIRA — api.js
 * Thin client for the optional backend in /api (Vercel serverless functions).
 * Nothing is sent anywhere unless: the backend is reachable AND the user turned on "Cloud AI" in Settings → Privacy.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state;
  var feat = null;   // {ai, tts, asr} once /api/health answered

  function timeoutFetch(url, opts, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms) : null;
    return fetch(url, Object.assign({}, opts, ctl ? { signal: ctl.signal } : {})).finally(function () { clearTimeout(timer); });
  }
  async function init() {
    try {
      var r = await timeoutFetch('api/health', { cache: 'no-store' }, 3500);
      var j = r.ok ? await r.json() : null;
      feat = j && j.ok ? (j.features || {}) : null;
    } catch (e) { feat = null; }
    B.bus.emit('api', feat);
    return feat;
  }
  function toB64(canvas) {
    var max = 1280, w = canvas.width, h = canvas.height, k = Math.min(1, max / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1];
  }
  async function post(path, body, ms) {
    var r = await timeoutFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, ms || 30000);
    if (!r.ok) throw new Error('http ' + r.status);
    return r;
  }
  var api = {
    init: init,
    available: function () { return !!feat; },
    enabled: function () { return !!(feat && feat.ai && S.get('cloud') && !S.get('offline')); },
    ttsEnabled: function () { return !!(feat && feat.tts && S.get('cloud') && !S.get('offline')); },
    asrEnabled: function () { return !!(feat && feat.asr && S.get('cloud') && !S.get('offline')); },
    asr: async function (blob, lang) {   // audio → text via /api/asr (Cloud AI only)
      if (!api.asrEnabled()) return null;
      try {
        var fd = new FormData(); fd.append('file', blob, 'speech.webm'); fd.append('lang', lang || S.get('lang'));
        var r = await timeoutFetch('api/asr', { method: 'POST', body: fd }, 30000);
        if (!r.ok) return null; var j = await r.json(); return j && j.text ? String(j.text) : null;
      } catch (e) { return null; }
    },
    features: function () { return feat; },
    /* task: read | describe | identify | ask → resolves to the JSON the server returns (or null on any failure) */
    vision: async function (task, canvas, extra) {
      if (!api.enabled()) return null;
      try {
        var r = await post('api/vision', Object.assign({ task: task, lang: S.get('lang'), image: toB64(canvas) }, extra || {}));
        return await r.json();
      } catch (e) { return null; }
    },
    chat: async function (text, lang) {
      if (!api.enabled()) return null;
      try { var r = await post('api/chat', { text: text, lang: lang || S.get('lang') }, 20000); var j = await r.json(); return j && j.reply ? j.reply : null; }
      catch (e) { return null; }
    },
    tts: async function (text, lang) {
      if (!api.ttsEnabled()) return null;
      try { var r = await post('api/tts', { text: text, lang: lang || S.get('lang') }, 20000); return await r.blob(); }
      catch (e) { return null; }
    }
  };
  B.api = api;
})();
