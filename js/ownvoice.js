/* BASIRA — ownvoice.js
 * "BASIRA voice": a neural text-to-speech model that runs INSIDE the page (transformers.js + ONNX, Meta MMS-TTS models),
 * so the voice is the same on every browser and does not depend on the voices installed on the device.
 * Opt-in: the model (~40 MB per language) is downloaded once on the user's request and then cached by the browser.
 * Nothing you say is sent anywhere: only the model files are downloaded. Until it is ready the device voice is used.
 * Note: MMS-TTS models are licensed CC-BY-NC 4.0 (non-commercial use). See README.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state;
  var cfg = (window.BASIRA_CONFIG && window.BASIRA_CONFIG.ownVoice) || {};
  var lib = null, pipes = {}, loading = {}, failed = {};
  var ctx = null, src = null, token = 0, paused = false;

  function modelFor(lang) { return (cfg.models || {})[lang === 'arq' ? 'ar' : lang] || ''; }
  function key(lang) { return lang === 'arq' ? 'ar' : lang; }
  function supported(lang) { return !!(cfg.enabled && modelFor(lang) && window.WebAssembly && (window.AudioContext || window.webkitAudioContext)); }
  function ready(lang) { return !!pipes[key(lang)]; }

  async function load(lang, onProgress) {
    var k = key(lang);
    if (pipes[k]) return true;
    if (!supported(lang) || failed[k]) return false;
    if (loading[k]) return loading[k];
    loading[k] = (async function () {
      try {
        if (!lib) lib = await import(cfg.lib);
        lib.env.allowLocalModels = false;
        pipes[k] = await lib.pipeline('text-to-speech', modelFor(lang), {
          dtype: cfg.dtype || 'q8',
          progress_callback: function (p) { if (onProgress && p && p.status === 'progress') onProgress(Math.round(p.progress || 0)); }
        });
        return true;
      } catch (e) { console.warn('[BASIRA] own voice failed:', e && e.message); failed[k] = true; return false; }
      finally { delete loading[k]; }
    })();
    return loading[k];
  }

  function prep(text, lang) {
    var s = String(text).replace(/[\u064B-\u0652\u0670\u0640]/g, '');          // Arabic marks and tatweel: not in the model alphabet
    if (key(lang) !== 'ar') s = s.toLowerCase();
    return s.replace(/\s+/g, ' ').trim();
  }
  async function synth(text, lang) {
    var out = await pipes[key(lang)](prep(text, lang));
    return { data: out.audio, rate: out.sampling_rate || 16000 };
  }
  function playBuf(a, tok) {
    return new Promise(function (res) {
      if (tok !== token) return res();
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended' && !paused) ctx.resume();
      var buf = ctx.createBuffer(1, a.data.length, a.rate); buf.copyToChannel(a.data, 0);
      var s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = Math.min(1.6, Math.max(0.6, S.get('rate') || 1));
      s.connect(ctx.destination); s.onended = function () { if (src === s) src = null; res(); };
      src = s; s.start();
    });
  }

  /* Speak text sentence by sentence; the next sentence is generated while the current one plays. Resolves when done or cancelled. */
  async function play(text, lang, tok) {
    var list = B.speech.chunks(text), next = null;
    token = tok;
    for (var i = 0; i < list.length && tok === token; i++) {
      var a = next ? await next : await synth(list[i], lang);
      next = (i + 1 < list.length) ? synth(list[i + 1], lang).catch(function () { return null; }) : null;
      if (!a || tok !== token) break;
      await playBuf(a, tok);
    }
  }
  function cancel() { token = -1; paused = false; if (src) { try { src.onended = null; src.stop(); } catch (e) { /* ignore */ } src = null; } }
  function pause() { paused = true; if (ctx) ctx.suspend(); }
  function resume() { paused = false; if (ctx) ctx.resume(); }

  B.own = { supported: supported, ready: ready, load: load, play: play, cancel: cancel, pause: pause, resume: resume, ID: '__basira' };
})();
