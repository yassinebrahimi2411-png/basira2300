/* BASIRA — perm.js
 * Asks the browser for camera / microphone / location permission at the moment a feature needs it, and explains it by voice FIRST,
 * because a blind user cannot see the browser's permission box. If the permission is blocked, says how to unblock it.
 *   B.perm.ensure('cam'|'mic'|'geo') → Promise<{ok:true}> | {ok:false, why:'denied'|'insecure'|'unsupported', msg, quiet}
 *   B.perm.states() → Promise<{cam, mic, geo}> each 'granted'|'prompt'|'denied'|'unknown'
 * Nothing is requested until a feature is used; the browser's own permission box always has the final word.
 */
(function () {
  'use strict';
  var B = window.BASIRA, t = B.t;
  var NAME = { cam: 'camera', mic: 'microphone', geo: 'geolocation' }, last = {};

  function secure() { return window.isSecureContext !== false; }
  async function state(kind) {
    try {
      if (!navigator.permissions || !navigator.permissions.query) return 'unknown';
      var s = await navigator.permissions.query({ name: NAME[kind] });
      return s.state;
    } catch (e) { return 'unknown'; }     // Firefox does not know "camera"/"microphone": we ask and see
  }
  function supported(kind) {
    if (kind === 'geo') return !!navigator.geolocation;
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }
  function request(kind) {
    return new Promise(function (res) {
      if (kind === 'geo') { navigator.geolocation.getCurrentPosition(function () { res('granted'); }, function (e) { res(e.code === 1 ? 'denied' : 'granted'); }, { timeout: 25000, maximumAge: 600000 }); return; }
      navigator.mediaDevices.getUserMedia(kind === 'cam' ? { video: true } : { audio: true })
        .then(function (s) { s.getTracks().forEach(function (x) { x.stop(); }); res('granted'); })
        .catch(function (e) { res(/NotAllowed|Permission|Security/i.test(e && e.name) ? 'denied' : 'error'); });
    });
  }
  function fail(kind, why, text) {
    var now = Date.now(), quiet = !!(last[kind] && now - last[kind] < 60000);   // do not nag in a loop (hands-free mode)
    last[kind] = now;
    return { ok: false, why: why, msg: text, quiet: quiet };
  }

  async function ensure(kind) {
    var n = t('perm_n_' + kind);
    if (!secure()) return fail(kind, 'insecure', t('perm_insecure'));
    if (!supported(kind)) return fail(kind, 'unsupported', t('perm_unsupported', { x: n }));
    var st = await state(kind);
    if (st === 'granted') return { ok: true };
    if (st === 'denied') return fail(kind, 'denied', t('perm_denied', { x: n }));
    await B.speech.speak(t('perm_ask_' + kind), { remember: false, force: true });     // explain BEFORE the browser box appears
    var r = await request(kind);
    if (r === 'granted') return { ok: true };
    if (r === 'denied') return fail(kind, 'denied', t('perm_now_denied', { x: n }));
    return fail(kind, 'unsupported', t('perm_unsupported', { x: n }));
  }
  async function states() { return { cam: await state('cam'), mic: await state('mic'), geo: await state('geo') }; }

  B.perm = { ensure: ensure, states: states };
})();
