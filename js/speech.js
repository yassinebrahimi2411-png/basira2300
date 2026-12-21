/* BASIRA — speech.js
 * Honest speech layer.
 *  - speak(): browser SpeechSynthesis with the BEST available voice for the language (scored), long text split into sentences.
 *             Optional server voice (Cloud AI + /api/tts). There is NO simulated speech: when no voice exists the user is told
 *             (once per language) with a voice that does exist, and the text stays on screen.
 *  - listenOnce(): browser SpeechRecognition; where it does not exist (Firefox) or for Tamazight, records audio and sends it to /api/asr
 *             (only when Cloud AI is on).
 *  - earcon(): short WebAudio cues.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state;
  var synth = window.speechSynthesis || null;
  var voices = [];
  var currentResolve = null, speakToken = 0;
  var warnedMissing = {};
  var rec = null, cloudAudio = null, cloudSeq = 0, keepAlive = null;
  var readyP = null;

  function loadVoices() { if (synth) voices = synth.getVoices() || []; }
  if (synth) { loadVoices(); try { synth.addEventListener('voiceschanged', loadVoices); } catch (e) { synth.onvoiceschanged = loadVoices; } }
  /* Firefox/Chrome fill the voice list asynchronously: wait (max 1.5 s) before the first utterance. */
  function whenReady() {
    if (!synth || voices.length) return Promise.resolve();
    if (!readyP) readyP = new Promise(function (res) {
      var n = 0, iv = setInterval(function () { loadVoices(); if (voices.length || ++n > 15) { clearInterval(iv); res(); } }, 100);
    });
    return readyP;
  }

  function norm(l) { return String(l || '').toLowerCase().replace('_', '-'); }
  function caption(text, lang) { B.bus.emit('caption', { text: text, lang: lang }); }
  function finish() {
    var r = currentResolve; currentResolve = null;
    clearInterval(keepAlive); keepAlive = null;
    B.setRt('speaking', false); B.setRt('paused', false);
    if (r) r();
  }

  /* Voice quality: exact locale first, then language; neural/online/natural voices beat basic ones; installed (local) voices are reliable offline. */
  function scoreVoice(v, prefs) {
    var l = norm(v.lang), best = -1;
    for (var i = 0; i < prefs.length; i++) {
      var p = norm(prefs[i]);
      if (l === p) { best = 100 - i * 10; break; }
      if (l.indexOf(p) === 0 || (p.length === 2 && l.slice(0, 2) === p)) { best = Math.max(best, 90 - i * 10); }
    }
    if (best < 0) return -1;
    var n = String(v.name || '').toLowerCase();
    if (/natural|neural|online|premium|enhanced|siri|google|multilingual/.test(n)) best += 15;
    if (v.localService) best += 2;
    return best;
  }
  function voicesFor(lang) {
    var prefs = B.langs[lang].tts;
    return voices.map(function (v) { return { v: v, s: scoreVoice(v, prefs) }; })
      .filter(function (x) { return x.s >= 0; }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.v; });
  }
  function pickVoice(lang) {
    var list = voicesFor(lang), chosen = (S.get('voiceByLang') || {})[lang];
    if (chosen) for (var i = 0; i < list.length; i++) if (list[i].name === chosen) return list[i];
    return list[0] || null;
  }
  /* true only when the chosen voice really speaks the language (not the French stand-in for Tamazight) */
  function nativeVoice(lang) {
    var v = pickVoice(lang); if (!v) return false;
    var want = lang === 'tzm' ? 'tzm' : B.langs[lang].html.slice(0, 2);
    return norm(v.lang).indexOf(want) === 0;
  }

  /* Split long text into sentences (≤ 200 chars) so engines do not cut off and Pause/Skip work. */
  function chunks(text) {
    var out = [], parts = String(text).replace(/\s+/g, ' ').match(/[^.!?؟۔…\n]+[.!?؟۔…]*\s*/g) || [text];
    parts.forEach(function (p) {
      p = p.trim(); if (!p) return;
      while (p.length > 200) { var cut = p.lastIndexOf(' ', 200); if (cut < 60) cut = 200; out.push(p.slice(0, cut).trim()); p = p.slice(cut).trim(); }
      if (p) out.push(p);
    });
    return out.length ? out : [String(text)];
  }

  function speakRaw(text, voice, lang, tok) {   // one utterance, resolves on end
    return new Promise(function (res) {
      if (tok !== speakToken) return res();
      var u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = S.get('rate') || 1;
      u.onend = res; u.onerror = res;
      try { synth.speak(u); } catch (e) { res(); }
    });
  }

  /* No voice for this language: say so ONCE using a voice that exists, never pretend. */
  async function noVoice(lang, text, tok) {
    B.bus.emit('novoice', lang);
    caption(text, lang);
    if (warnedMissing[lang]) return;
    warnedMissing[lang] = true;
    speech.earcon('err');
    var order = ['en', 'fr', 'ar'], vl = null;
    for (var i = 0; i < order.length; i++) if (nativeVoice(order[i])) { vl = order[i]; break; }
    var msg = B.t('no_voice', { l: B.langs[lang].name }, vl || 'en');
    caption(msg, vl || 'en');
    B.announce(msg);
    if (vl) await speakRaw(msg, pickVoice(vl), vl, tok);
  }

  var speech = {
    supportedTTS: !!synth,
    supportedSTT: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    pickVoice: pickVoice, voicesFor: voicesFor, whenReady: whenReady, chunks: chunks,
    hasVoice: function (lang) { return nativeVoice(lang || S.get('lang')); },
    useOwn: function (lang) { return (S.get('voiceByLang') || {})[lang || S.get('lang')] === B.own.ID; },
    voiceName: function (lang) {
      lang = lang || S.get('lang');
      if (speech.useOwn(lang)) return B.t('own_name');
      var v = pickVoice(lang); return v ? v.name : '';
    },
    cycleVoice: function (lang) {
      lang = lang || S.get('lang');
      var list = voicesFor(lang).slice();
      if (B.own.supported(lang)) list.unshift({ name: B.own.ID, own: true });
      if (list.length < 2) return null;
      var cur = speech.useOwn(lang) ? list[0] : pickVoice(lang), i = Math.max(0, list.indexOf(cur)), nx = list[(i + 1) % list.length];
      var m = Object.assign({}, S.get('voiceByLang') || {}); m[lang] = nx.name; S.set('voiceByLang', m);
      return nx;
    },

    /* speak(text, {lang, force, interrupt, remember}) → Promise resolved when speech ends / is cancelled */
    speak: function (text, opts) {
      opts = opts || {};
      var lang = opts.lang || S.get('lang');
      text = String(text == null ? '' : text); if (!text.trim()) return Promise.resolve();
      if (opts.remember !== false) { B.rt.lastSpoken = text; B.rt.lastSpokenLang = lang; }
      caption(text, lang);
      if (S.get('sr') && !opts.force) return Promise.resolve();     // screen-reader mode: the user's own screen reader speaks
      if (!S.get('voice') && !opts.force) return Promise.resolve();
      if (opts.interrupt !== false) speech.cancel();
      var tok = ++speakToken;
      return new Promise(function (resolve) {
        currentResolve = resolve;
        B.setRt('speaking', true); B.setRt('paused', false);
        (async function () {
          await whenReady();
          if (tok !== speakToken) return;
          if (speech.useOwn(lang) && B.own.ready(lang)) {             // BASIRA's own voice
            try { await B.own.play(text, lang, tok); } catch (e) { /* fall through to finish */ }
            if (tok === speakToken) finish();
            return;
          }
          var v = synth ? pickVoice(lang) : null;
          if (!v && lang !== 'tzm' && B.api && B.api.ttsEnabled()) {      // server voice (Cloud AI only)
            var my = ++cloudSeq, blob = await B.api.tts(text, lang);
            if (my === cloudSeq && tok === speakToken && blob) {
              var url = URL.createObjectURL(blob); cloudAudio = new Audio(url);
              cloudAudio.playbackRate = Math.min(1.5, Math.max(0.7, S.get('rate') || 1));
              await new Promise(function (r) { cloudAudio.onended = cloudAudio.onerror = r; cloudAudio.play().catch(r); });
              URL.revokeObjectURL(url); cloudAudio = null;
              if (tok === speakToken) finish();
              return;
            }
            if (tok !== speakToken) return;
          }
          if (!v) { await noVoice(lang, text, tok); if (tok === speakToken) finish(); return; }
          if (lang === 'tzm' && !nativeVoice('tzm') && !warnedMissing.tzm_note) {   // never silently use French for Tamazight
            warnedMissing.tzm_note = true;
            await speakRaw(B.t('tzm_voice_note', null, 'fr'), pickVoice('fr') || v, 'fr', tok);
          }
          var list = chunks(text);
          keepAlive = setInterval(function () { if (synth && synth.speaking && !synth.paused) { try { synth.pause(); synth.resume(); } catch (e) { /* ignore */ } } }, 10000);
          for (var i = 0; i < list.length && tok === speakToken; i++) await speakRaw(list[i], v, lang, tok);
          if (tok === speakToken) finish();
        })().catch(function () { if (tok === speakToken) finish(); });
      });
    },

    pause: function () {
      if (!B.rt.speaking || B.rt.paused) return;
      if (speech.useOwn() && B.own.ready(S.get('lang'))) B.own.pause(); else
      if (cloudAudio) cloudAudio.pause(); else if (synth) synth.pause();
      B.setRt('paused', true);
    },
    resume: function () {
      if (!B.rt.paused) return;
      if (speech.useOwn() && B.own.ready(S.get('lang'))) B.own.resume(); else
      if (cloudAudio) cloudAudio.play(); else if (synth) synth.resume();
      B.setRt('paused', false);
    },
    cancel: function () {
      speakToken++; cloudSeq++; B.own.cancel();
      if (cloudAudio) { try { cloudAudio.pause(); } catch (e) { /* ignore */ } cloudAudio = null; }
      if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
      if (currentResolve) finish();
    },

    /* listenOnce({lang, timeout}) → Promise<{text}|{error}>  error: unsupported | denied | nospeech | busy */
    listenOnce: function (opts) {
      if (!S.get('micAllowed')) return Promise.resolve({ error: 'denied' });
      return B.perm.ensure('mic').then(function (p) {
        if (!p.ok) { if (!p.quiet) speech.speak(p.msg, { remember: false, force: true }); return { error: 'denied' }; }
        return speech._listen(opts);
      });
    },
    _listen: function (opts) {
      opts = opts || {};
      var lang = opts.lang || S.get('lang');
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      var cfgAsr = window.BASIRA_CONFIG && window.BASIRA_CONFIG.asr && window.BASIRA_CONFIG.asr.endpoint;
      if (!S.get('micAllowed')) return Promise.resolve({ error: 'denied' });
      if (lang === 'tzm' && cfgAsr && B.vision) return B.vision.transcribe(opts);          // your own Kabyle/Tamazight server
      if ((!SR || lang === 'tzm') && B.api && B.api.asrEnabled()) return B.vision.recordAndSend(opts);   // Firefox etc.: server speech-to-text
      if (!SR) return Promise.resolve({ error: 'unsupported' });
      if (rec) return Promise.resolve({ error: 'busy' });
      return new Promise(function (resolve) {
        var done = false, text = '', timer;
        function end(res) {
          if (done) return; done = true; clearTimeout(timer);
          rec = null; B.setRt('micActive', false); resolve(res);
        }
        try {
          rec = new SR();
          rec.lang = B.langs[lang].rec; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
          rec.onresult = function (e) { text = (e.results[0] && e.results[0][0] && e.results[0][0].transcript) || ''; };
          rec.onerror = function (e) { end({ error: (e.error === 'not-allowed' || e.error === 'service-not-allowed') ? 'denied' : 'nospeech' }); };
          rec.onend = function () { end(text ? { text: text } : { error: 'nospeech' }); };
          B.setRt('micActive', true);
          rec.start();
          timer = setTimeout(function () { try { rec && rec.stop(); } catch (e) { /* ignore */ } }, opts.timeout || 9000);
        } catch (err) { end({ error: 'unsupported' }); }
      });
    },
    stopListening: function () { if (rec) { try { rec.abort(); } catch (e) { /* ignore */ } } },

    /* Earcons: short non-speech cues */
    _ctx: null,
    earcon: function (kind) {
      var map = { wake: [880, 0.12], listen: [660, 0.1], done: [440, 0.12], bye: [330, 0.25], err: [220, 0.25], shutter: [1200, 0.07] };
      var m = map[kind]; if (!m) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        speech._ctx = speech._ctx || new AC();
        var c = speech._ctx, o = c.createOscillator(), g = c.createGain();
        o.frequency.value = m[0]; g.gain.value = 0.08;
        o.connect(g); g.connect(c.destination);
        o.start(); o.stop(c.currentTime + m[1]);
      } catch (e) { /* audio blocked */ }
    }
  };

  B.speech = speech;
})();
