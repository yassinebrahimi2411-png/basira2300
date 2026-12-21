/* BASIRA — app.js
 * Shell: settings → CSS, status chips, Back/Repeat/Home bar, keyboard shortcuts, spoken labels on focus,
 * caption bar, first-touch audio unlock. No network calls.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state, t = B.t;
  var focusTimer = null, capTimer = null;
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function applySettings() {
    document.body.classList.toggle('hc', !!S.get('contrast'));
    document.body.classList.toggle('frame', !!S.get('frame'));
    document.documentElement.style.setProperty('--scale', S.get('scale'));
  }

  function init() {
    applySettings();
    B.applyLang();
    B.screens.wire();
    if (S.get('handsfree')) S.set('handsfree', false);   // never auto-start the microphone on load

    ['contrast', 'scale', 'frame'].forEach(function (k) { B.bus.on('state:' + k, applySettings); });
    B.bus.on('state', function () { B.screens.refresh(); });
    B.bus.on('state:lang', function () { B.applyLang(); B.screens.render(); });
    B.bus.on('caption', function (c) {
      var el = $('#caption'); el.textContent = c.text;
      var m = B.langs[c.lang] || B.langs[S.get('lang')]; el.lang = m.html; el.dir = m.dir;
      el.classList.add('show'); clearTimeout(capTimer);
      capTimer = setTimeout(function () { el.classList.remove('show'); }, Math.max(4000, Math.min(14000, c.text.length * 70)));
    });

    // Spoken position + label when a tile gets keyboard focus; cancelled when it is activated
    document.addEventListener('focusin', function (e) {
      var el = e.target.closest && e.target.closest('[data-say]');
      if (!el || !S.get('voice') || S.get('sr')) return;
      clearTimeout(focusTimer);
      focusTimer = setTimeout(function () { B.speech.speak(el.dataset.say, { remember: false, lang: el.dataset.lang }); }, 260);
    });
    document.addEventListener('click', function () { clearTimeout(focusTimer); }, true);

    // Keyboard: 1-6 choose a tile · Esc/Backspace back · R repeat · H home · Space stops speech
    document.addEventListener('keydown', function (e) {
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''));
      if (e.key === 'Escape') { if (B.rt.camActive) { B.screens.camCancel(); return; } B.speech.cancel(); if (!typing) B.nav.back(); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-6]$/.test(e.key)) { B.nav.choose(+e.key - 1); }
      else if (e.key === 'Backspace') { e.preventDefault(); B.nav.back(); }
      else if (e.key === 'r' || e.key === 'R') B.nav.repeat();
      else if (e.key === 'h' || e.key === 'H') B.nav.home();
    });

    // Start. Browsers only allow speech after a touch. If there was none yet, show ONE full-screen "Start" button:
    // it is the first thing a screen reader focuses and announces; activating it unlocks audio and begins the spoken intro.
    var active = navigator.userActivation && navigator.userActivation.hasBeenActive;
    var ready = B.api.init().catch(function () { /* no backend: fine */ });   // max ~3.5 s, so the first announcement already knows about Cloud AI
    if (active) ready.then(function () { B.screens.start(true); });
    else {
      B.screens.start(false);
      var sb = $('#startBtn'); sb.hidden = false; try { sb.focus(); } catch (e) { /* ignore */ }
      sb.addEventListener('click', function () {
        sb.hidden = true; B.speech.earcon('wake'); B.haptic('success');
        ready.then(function () { B.screens.start(true); });
      });
    }

    // Camera: a big Cancel button while the camera is open (also Escape)
    B.bus.on('rt', function (e) { if (e.key === 'camActive') $('#camCancel').hidden = !e.value; });
    $('#camCancel').addEventListener('click', function () { B.screens.camCancel(); });
    clearTimeout(window.__bootT);
  }
  // Keep the screen awake while BASIRA is open (a blind user cannot touch the screen to stop it dimming)
  var wl = null;
  function wake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (l) { wl = l; }).catch(function () { /* ignore */ }); } catch (e) { /* ignore */ } }
  document.addEventListener('visibilitychange', wake); wake();

  // Never fail silently: tell the user and vibrate (throttled)
  var lastErr = 0;
  window.addEventListener('error', function () {
    if (Date.now() - lastErr < 8000) return; lastErr = Date.now();
    B.haptic('error'); try { B.speech.speak(t('err_generic'), { remember: false, force: true }); } catch (e) { /* ignore */ }
  });

  // Offline-capable shell (https / localhost only)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { try { navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ }); } catch (e) { /* ignore */ } });
  }
  init();
})();
