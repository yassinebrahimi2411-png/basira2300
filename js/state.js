/* BASIRA — state.js
 * Persisted user settings (localStorage, optional) + volatile runtime state + tiny event bus.
 * Global namespace: window.BASIRA (plain scripts, no build step, works on Vercel static hosting).
 */
(function () {
  'use strict';
  var B = (window.BASIRA = window.BASIRA || {});
  var KEY = 'basira.prototype.v1';

  var defaults = {
    lang: 'ar',          // ar | arq | tzm | fr | en
    contrast: false,     // high-contrast theme
    scale: 1,            // typography / magnification multiplier
    rate: 1,             // speech rate
    voice: true,         // spoken feedback
    offline: false,      // offline mode: nothing is sent over the network
    camAllowed: true,    // in-app camera permission (browser still asks at use time)
    micAllowed: true,    // in-app microphone permission
    handsfree: false,    // "Hey BASIRA" wake-word mode
    frame: true,         // desktop preview frame
    cloud: false,        // Cloud AI (photos/questions sent to the BASIRA backend) — explicit opt-in
    sr: false,           // screen-reader mode: BASIRA stays silent, the user's own screen reader speaks
    langChosen: false,   // skip the language screen on later launches
    cloudHinted: false,  // one-time hint about Cloud AI already given
    voiceByLang: {}      // chosen voice name per language
  };
  var data = Object.assign({}, defaults);
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) Object.assign(data, JSON.parse(raw));
  } catch (e) { /* storage blocked: run with defaults */ }
  if (['ar', 'arq', 'tzm', 'fr', 'en'].indexOf(data.lang) < 0) data.lang = 'ar';

  var handlers = {};
  B.bus = {
    on: function (evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); },
    emit: function (evt, payload) {
      (handlers[evt] || []).forEach(function (fn) {
        try { fn(payload); } catch (err) { console.error('[BASIRA bus]', evt, err); }
      });
    }
  };

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }

  B.state = {
    get: function (k) { return data[k]; },
    set: function (k, v) {
      if (data[k] === v) return;
      data[k] = v; save();
      B.bus.emit('state', { key: k, value: v });
      B.bus.emit('state:' + k, v);
    },
    reset: function () {
      var keepLang = data.lang;
      Object.keys(defaults).forEach(function (k) { if (k !== 'lang') B.state.set(k, defaults[k]); });
      data.lang = keepLang;
    }
  };

  var PAT = { tap: [20], back: [10, 40, 10], error: [80, 60, 80, 80], success: [30, 50, 30], hold: [40] };
  B.haptic = function (kind) { if (navigator.vibrate) { try { navigator.vibrate(PAT[kind] || PAT.tap); } catch (e) { /* ignore */ } } };

  // Volatile runtime flags (never persisted)
  B.rt = {
    dialog: 'STANDBY',   // STANDBY → WAKE_DETECTED → LISTENING → UNDERSTANDING → PROCESSING → SPEAKING → CONTINUE → GOODBYE
    micActive: false,
    camActive: false,
    speaking: false,
    paused: false,
    lastSpoken: '',
    lastSpokenLang: null
  };
  B.setRt = function (k, v) {
    if (B.rt[k] === v) return;
    B.rt[k] = v;
    B.bus.emit('rt', { key: k, value: v });
  };

  B.announce = function (text) {            // assertive live region (hazards, errors)
    var el = document.getElementById('alert');
    if (!el) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = text; }, 30);
  };
})();
