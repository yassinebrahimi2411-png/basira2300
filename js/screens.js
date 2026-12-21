/* BASIRA — screens.js
 * Blind-first navigation: EVERY screen has exactly 4 big tiles (one per screen corner).
 * On each screen BASIRA speaks: the screen name, how many options, each option's POSITION and label.
 * Tapping a tile speaks "<option> selected", then continues into the next screen (or performs the action)
 * and announces what is now on screen. Three always-present buttons: Back · Repeat · Home.
 * Tree:  Language → Main menu → { Read | See | Talk | More → { Guide me | Identify | Settings | Language } }
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state, t = B.t, esc = B.esc;
  function $(s, r) { return (r || document).querySelector(s); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function C() { return B.pick(B.content); }

  /* ───────── pictograms (stroke icons, inherit colour) ───────── */
  var G = {
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>', pause: '<path d="M8 4v16M16 4v16" stroke-width="3.2"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    minus: '<path d="M5 12h14" stroke-width="3"/>', plus: '<path d="M12 5v14M5 12h14" stroke-width="3"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
    camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
    pin: '<path d="M12 22s7-7 7-13a7 7 0 0 0-14 0c0 6 7 13 7 13z"/><circle cx="12" cy="9" r="2.5"/>',
    warn: '<path d="M12 3L2 21h20z"/><path d="M12 10v5M12 18v.5"/>',
    doc: '<path d="M6 2h9l5 5v15H6z"/><path d="M9 12h8M9 16h8"/>',
    sign: '<path d="M12 22V9"/><path d="M4 3h13l3 3-3 3H4z"/>',
    letter: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 7l10 7 10-7"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M7 21v-3M17 21v-3"/>',
    pharmacy: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M7 12h10"/>',
    table: '<path d="M3 9h18M5 9v11M19 9v11M3 9l2-4h14l2 4"/>', street: '<path d="M8 3L5 21M16 3l3 18M12 4v3M12 11v3M12 18v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', chat: '<path d="M4 4h16v12H9l-5 4z"/>', ear: '<path d="M6 10a6 6 0 0 1 12 0c0 4-3 4-3 8a3 3 0 0 1-6 0"/>',
    shield: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>', contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>',
    volume: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>', pill: '<rect x="2" y="8" width="20" height="8" rx="4"/><path d="M12 8v8"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>', next: '<path d="M5 4l10 8-10 8zM19 4v16"/>', prev: '<path d="M19 4L9 12l10 8zM5 4v16"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    question: '<circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.5"/>',
    dots: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
    back: '<path d="M15 4L7 12l8 8"/>', home: '<path d="M3 11l9-8 9 8v10H4z"/>', textsize: '<path d="M3 20L9 4l6 16M5 15h8M17 20l2.5-7 2.5 7M18 18h3"/>',
    bye: '<path d="M7 11V5a2 2 0 0 1 4 0v5M11 10V4a2 2 0 0 1 4 0v6M15 10V6a2 2 0 0 1 4 0v8c0 5-3 8-7 8-3 0-5-2-6-4l-3-5a2 2 0 0 1 3-2l2 2"/>'
  };
  function gl(n) { return '<svg class="gl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (G[n] || G.dots) + '</svg>'; }
  function pk(n) { return '<img data-icon="' + n + '" src="' + B.icons.path(n) + '" alt="" loading="lazy">'; }
  function ic(x) { return x.pack ? pk(x.pack) : gl(x.svg); }

  /* ───────── state of each flow ───────── */
  var stack = ['lang'], token = 0, busy = false;
  var rd = { text: null, sent: [], i: 0, playing: false };
  var see = { shown: false, live: null, cloud: null, image: null };
  var go = { consent: false, here: null, dest: null, rt: null };
  var idv = { say: null };
  var cam = { stream: null, cancelled: false };

  function cur() { return stack[stack.length - 1]; }
  function rtl() { return B.langs[S.get('lang')].dir === 'rtl'; }
  function posKeys(r) { return r ? ['pos_tr', 'pos_tl', 'pos_mr', 'pos_ml', 'pos_br', 'pos_bl'] : ['pos_tl', 'pos_tr', 'pos_ml', 'pos_mr', 'pos_bl', 'pos_br']; }
  function onOff(v) { return v ? t('on') : t('off'); }

  /* ───────── content helpers ───────── */
  function describeParts() {
    if (see.cloud) return see.cloud.parts.map(function (p) { return typeof p === 'string' ? { text: p } : p; });
    if (see.live) return see.live.parts.map(function (p) { return typeof p === 'string' ? { text: p } : p; });
    return [{ text: t('no_result') }];
  }
  function setRead(text) { rd.text = text; rd.sent = B.speech.chunks(text); rd.i = 0; rd.playing = false; }

  /* ───────── camera: on demand, auto-capture after a spoken countdown (no aiming needed) ───────── */
  function camStop() {
    if (cam.stream) { cam.stream.getTracks().forEach(function (tr) { tr.stop(); }); cam.stream = null; }
    var box = $('#camBox'); if (box) box.hidden = true;
    var v = $('#camVideo'); if (v) v.srcObject = null;
    B.setRt('camActive', false);
  }
  function camCancel() {      // the Cancel button / Escape while the camera is open
    if (!cam.stream) return;
    cam.cancelled = true; token++; B.speech.cancel(); camStop(); B.haptic('back');
    speakSeq([t('cancelled'), optionsText(cur())]);
  }
  /* opts.live(video) → runs against the live preview (QR scanning); otherwise: spoken countdown, then one still frame */
  async function cameraFlow(opts) {
    opts = opts || {}; cam.cancelled = false;
    if (!S.get('camAllowed')) return { fallback: t('cam_off_msg') };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return { fallback: t('cam_unsup') };
    var pm = await B.perm.ensure('cam'); if (!pm.ok) return { fallback: pm.msg };
    try {
      cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      var v = $('#camVideo'); v.srcObject = cam.stream; $('#camBox').hidden = false; B.setRt('camActive', true);
      try { await v.play(); } catch (e) { /* autoplay */ }
      B.announce(t('cam_on_notice'));
      if (opts.live) {
        await B.speech.speak(t('scan_hint'), { remember: false });
        if (cam.cancelled) return { cancelled: true, fallback: t('cancelled') };
        var found = await opts.live(v); camStop();
        return { ok: true, live: found, cancelled: cam.cancelled };
      }
      var c = null, lowQuality = false, torch = false;
      for (var attempt = 0; attempt < 3; attempt++) {   // a blind user cannot see a bad photo, so check it and say what to fix
        await B.speech.speak(t('cam_count'), { remember: false });
        if (cam.cancelled) return { cancelled: true, fallback: t('cancelled') };
        await wait(400);
        if (cam.cancelled) return { cancelled: true, fallback: t('cancelled') };
        c = document.createElement('canvas'); c.width = v.videoWidth || 640; c.height = v.videoHeight || 480;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);   // kept in memory only
        B.speech.earcon('shutter'); B.haptic('success');
        var q = B.vision.quality ? B.vision.quality(c) : {};
        lowQuality = !!(q.dark || q.blurry);
        if (!lowQuality) break;
        B.haptic('error');
        if (attempt === 2) break;
        if (q.dark && !torch) {
          var tr = cam.stream && cam.stream.getVideoTracks()[0];
          try { await tr.applyConstraints({ advanced: [{ torch: true }] }); torch = true; await B.speech.speak(t('q_dark_torch'), { remember: false }); await wait(500); continue; } catch (e2) { /* no torch */ }
        }
        await B.speech.speak(q.dark ? t('q_dark') : t('q_blur'), { remember: false });
        await wait(1200);
      }
      camStop();
      return { ok: true, canvas: c, lowQuality: lowQuality };
    } catch (e) { camStop(); return { fallback: t('cam_denied') }; }
  }
  /* Photo from the phone (camera app, gallery or files). Must start directly from a tap. */
  async function photoFlow() {
    var c = await B.vision.pickPhoto();
    if (!c) return { fallback: t('no_photo') };
    var q = B.vision.quality(c);
    return { ok: true, canvas: c, lowQuality: !!(q.dark || q.blurry) };
  }
  function getImage(src) { return src === 'photo' ? photoFlow() : cameraFlow(); }

  /* ───────── READ ───────── */
  function readStart(pre) {
    return { go: 'readplayer', say: pre.concat([t('read_start', { n: rd.sent.length })]), noIntro: true, after: function () { return readLoop(0); } };
  }
  async function readFrom(src) {
    var r = await getImage(src), pre = [];
    if (!r.canvas) return { say: [r.fallback], options: true };
    if (r.lowQuality) pre.push(t('q_low'));
    await B.speech.speak(t('ocr_wait'), { remember: false });
    var text = null;
    if (B.api.enabled()) {
      var cj = await B.api.vision('read', r.canvas);
      if (cj && cj.text) { text = cj.text; pre.push(t('cloud_read')); } else pre.push(cj ? t('ocr_empty') : t('cloud_fail'));
    }
    if (!text) {
      var o = await B.vision.ocrBest(r.canvas);
      if (o && o.text && o.text.replace(/\s/g, '').length > 3) {
        text = o.text; if (o.rotated) pre.push(t('ocr_rotated')); if (o.confidence < 60) pre.push(t('ocr_low'));
      } else if (o) return { say: pre.concat([t('ocr_empty')]), options: true };
      else pre.push(t('ocr_unavail'));
    }
    if (!text) return { say: pre, options: true };
    setRead(text); return readStart(pre);
  }
  async function readClipboard() {
    try {
      var tx = await navigator.clipboard.readText();
      if (!tx || !tx.trim()) return { say: [t('clip_empty')], options: true };
      setRead(tx); return readStart([]);
    } catch (e) { return { say: [t('clip_fail')], options: true }; }
  }
  /* sentence-by-sentence reader: Pause keeps the place, Next/Previous/Repeat/From start jump */
  async function readLoop(from) {
    if (!rd.sent.length) return;
    var my = ++token; B.speech.cancel(); rd.playing = true;
    for (rd.i = Math.max(0, Math.min(from, rd.sent.length - 1)); rd.i < rd.sent.length; rd.i++) {
      if (my !== token) return;
      await B.speech.speak(rd.sent[rd.i], { remember: false, interrupt: false });
      if (my !== token) return;
    }
    rd.playing = false; rd.i = rd.sent.length - 1;
    await B.speech.speak(t('read_end'), { remember: false, interrupt: false });
  }
  function readPause() { token++; B.speech.cancel(); rd.playing = false; B.speech.earcon('done'); }

  /* ───────── SEE ───────── */
  async function seeFrom(src) {
    var r = await getImage(src), pre = [];
    if (!r.canvas) return { say: [r.fallback], options: true };
    see.live = null; see.cloud = null; see.image = r.canvas;
    if (r.lowQuality) pre.push(t('q_low'));
    await B.speech.speak(t('vis_wait'), { remember: false });
    if (B.api.enabled()) {
      var cj = await B.api.vision('describe', r.canvas);
      if (cj && cj.spoken) {
        see.shown = true; see.cloud = { j: cj, parts: [{ text: cj.spoken, keep: true }, t('vis_note_cloud')] };
        return { go: 'seeresult', say: pre.concat(see.cloud.parts) };
      }
      pre.push(t('cloud_fail'));
    }
    var d = await B.vision.detectAny(r.canvas);
    if (d) {
      see.shown = true;
      see.live = { dets: d.dets, parts: [{ text: B.vision.describe(d.dets).join(' '), keep: true }, t('vis_note')] };
      return { go: 'seeresult', say: pre.concat(see.live.parts) };
    }
    return { say: pre.concat([t('see_unavail')]), options: true };
  }
  function cloudTiles() {
    function ask() {
      return async function () {
        await B.speech.speak(t('ask_prompt'), { remember: false, force: true }); B.speech.earcon('wake');
        var res = await B.speech.listenOnce({});
        if (!res || !res.text) return { say: [t('r_nospeech')], options: true };
        var aj = await B.api.vision('ask', see.image, { question: res.text });
        return aj && aj.spoken ? { say: [{ text: aj.spoken, keep: true }, t('vis_note_cloud')] } : { say: [t('cloud_fail')], options: true };
      };
    }
    var j = see.cloud.j;
    return [T(t('rep_desc'), { svg: 'repeat' }, { run: function () { return { say: describeParts() }; } }),
            T(t('ask_voice'), { svg: 'mic' }, { run: ask() }),
            T(t('read_img_text'), { svg: 'doc' }, { run: async function () {
              var rj = await B.api.vision('read', see.image);
              if (rj && rj.text) { setRead(rj.text); return readStart([]); }
              return { say: [rj ? t('ocr_empty') : t('cloud_fail')], options: true };
            } }),
            T(t('unsure_l'), { svg: 'warn' }, { run: function () {
              var u = (j.uncertain || []).join(' ');
              return { say: [{ text: t('sp_unsure') + ' ' + (u || t('cert_medium')), keep: true }] };
            } }),
            T(t('new_photo'), { svg: 'camera' }, { run: function () { return { go: '__pop' }; } }), BACK()];
  }
  function liveTiles() {
    function side(s) { return function () { return { say: [{ text: B.vision.describe(see.live.dets, s).join(' '), keep: true }] }; }; }
    return [T(t('rep_desc'), { svg: 'repeat' }, { run: function () { return { say: describeParts() }; } }),
            T(t('vis_left_l'), { svg: 'prev' }, { run: side('left') }), T(t('vis_center_l'), { svg: 'eye' }, { run: side('center') }),
            T(t('vis_right_l'), { svg: 'next' }, { run: side('right') }),
            T(t('new_photo'), { svg: 'camera' }, { run: function () { return { go: '__pop' }; } }), BACK()];
  }
  async function seeStatus() {
    var yolo = await B.vision.modelAvailable(), parts = [];
    parts.push(B.api.enabled() ? t('st_cloud_on') : t('st_cloud_off'));
    parts.push(yolo ? t('st_yolo') : t('st_coco'));
    return { say: parts.concat([t('vis_note')]), options: true };
  }

  /* ───────── IDENTIFY ───────── */
  async function codeScan() {
    var r = await cameraFlow({ live: function (v) { return B.vision.scanLive(v, 15000); } });
    if (r.cancelled) return { silent: true };
    if (r.fallback) { idv.say = r.fallback; return { say: [r.fallback], options: true }; }
    if (r.live) { B.speech.earcon('wake'); B.haptic('success'); idv.say = t('scan_found', { v: r.live.value }) + ' ' + t('scan_nodb'); return { say: [{ text: idv.say, keep: true }], options: true }; }
    idv.say = t('scan_none'); return { say: [t('scan_none')], options: true };
  }
  async function moneyCamera() {   // coins + banknotes: on-device dinar model (counts and totals), else cloud AI, else an honest "not available"
    var haveModel = await B.vision.moneyAvailable();
    if (!haveModel && !B.api.enabled()) return { say: [t('money_unavail')], options: true };
    if (!haveModel) return cloudIdentify('money');
    var r = await cameraFlow(), pre = [];
    if (!r.canvas) return r.cancelled ? { silent: true } : { say: [r.fallback], options: true };
    if (r.lowQuality) pre.push(t('q_low'));
    await B.speech.speak(t('ocr_wait'), { remember: false });
    var m = await B.vision.moneyDetect(r.canvas);
    if (!m) return { say: pre.concat([t('cloud_fail')]), options: true };
    if (!m.count) { idv.say = t('money_none'); return { say: pre.concat([t('money_none')]), options: true }; }
    var parts = m.groups.map(function (g) { return g.n + ', ' + g.label + '.'; });
    parts.push(t('money_total', { x: m.totalText }));
    if (m.minScore < 0.6) parts.push(t('money_unsure'));
    parts.push(t('money_warn'));
    idv.say = parts.join(' ');
    return { say: pre.concat([{ text: idv.say, keep: true }]), options: true };
  }
  async function cloudIdentify(kind) {   // photo → AI (Cloud AI on) with honest certainty
    var r = await cameraFlow(), pre = [];
    if (!r.canvas) return r.cancelled ? { silent: true } : { say: [r.fallback], options: true };
    if (r.lowQuality) pre.push(t('q_low'));
    await B.speech.speak(t('ocr_wait'), { remember: false });
    var j = await B.api.vision('identify', r.canvas, { kind: kind });
    if (!j || !j.spoken) return { say: pre.concat([t('cloud_fail')]), options: true };
    var msg = [j.spoken, t('cert_' + (['high', 'medium', 'low'].indexOf(j.certainty) >= 0 ? j.certainty : 'low'))];
    if (kind === 'med') msg.push(t('med_safety'));
    msg.push(t('id_verify')); idv.say = msg.join(' ');
    return { say: pre.concat([{ text: idv.say, keep: true }]), options: true };
  }
  async function stillIdentify(kind) {      // medicine / product: read the label (cloud AI or on-device OCR + barcode); never invent
    if (B.api.enabled()) return cloudIdentify(kind);
    var r = await cameraFlow(), pre = [];
    if (!r.canvas) return r.cancelled ? { silent: true } : { say: [r.fallback], options: true };
    if (r.lowQuality) pre.push(t('q_low'));
    await B.speech.speak(t('ocr_wait'), { remember: false });
    var code = await B.vision.scanFrame(r.canvas);
    var o = await B.vision.ocrBest(r.canvas), msg = [];
    if (code) msg.push(t('scan_found', { v: code.value }));
    if (o && o.text && o.text.replace(/\s/g, '').length > 3) msg.push(t('ocr_done', { c: o.confidence }), o.text);
    if (msg.length) { if (kind === 'med') msg.push(t('med_safety')); msg.push(t('id_verify')); idv.say = msg.join(' '); return { say: pre.concat([{ text: idv.say, keep: true }]), options: true }; }
    return { say: pre.concat([o ? t('ocr_empty') : t('ocr_unavail')]), options: true };
  }

  /* ───────── GUIDE ME (real location + OpenStreetMap walking routes) ───────── */
  function fmtDist(m) { return m >= 1000 ? (Math.round(m / 100) / 10) + ' ' + t('km') : m + ' ' + t('metres'); }
  function typeBox(prompt) {
    return new Promise(function (resolve) {
      var box = $('#askBox'), inp = $('#askIn'); $('#askLbl').textContent = prompt; $('#askOk').textContent = t('ok'); $('#askNo').textContent = t('btn_cancel');
      inp.value = ''; box.hidden = false; inp.focus();
      function done(v) { box.hidden = true; $('#askOk').onclick = $('#askNo').onclick = inp.onkeydown = null; resolve(v); }
      $('#askOk').onclick = function () { done(inp.value.trim()); }; $('#askNo').onclick = function () { done(''); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') done(inp.value.trim()); if (e.key === 'Escape') done(''); };
    });
  }
  /* voice first (when the browser or server can recognise speech), typing otherwise */
  async function askText(prompt) {
    await B.speech.speak(prompt, { remember: false, force: true });
    var canVoice = (B.speech.supportedSTT || B.api.asrEnabled()) && S.get('micAllowed');
    if (canVoice) {
      B.speech.earcon('listen');
      var r = await B.speech.listenOnce({});
      if (r && r.text) { await B.speech.speak(t('you_said', { x: r.text }), { remember: false, force: true }); return r.text; }
      await B.speech.speak(t('r_nospeech'), { remember: false, force: true });
    }
    B.speech.speak(t('type_hint'), { remember: false, force: true });
    return typeBox(prompt);
  }
  async function geoNotice() { if (go.consent) return; go.consent = true; await B.speech.speak(t('g_consent'), { remember: false, force: true }); }
  async function locate() {
    await B.speech.speak(t('g_locating'), { remember: false });
    var p = await B.geo.position();
    if (p.error) return { error: t('g_err_' + p.error) };
    go.here = p; return { p: p };
  }
  async function whereAmI() {
    await geoNotice();
    var l = await locate(); if (l.error) return { say: [l.error], options: true };
    var addr = S.get('offline') ? '' : await B.geo.reverse(l.p.lat, l.p.lon), parts = [addr ? t('g_you_are', { x: addr }) : t('g_no_addr')];
    parts.push(t('g_acc', { n: l.p.acc })); if (l.p.acc > 50) parts.push(t('g_acc_poor'));
    return { say: parts, options: true };
  }
  async function goToPlace() {
    if (S.get('offline')) return { say: [t('g_offline')], options: true };
    await geoNotice();
    var q = await askText(t('g_ask_dest')); if (!q) return { say: [t('g_no_dest')], options: true };
    var l = await locate(); if (l.error) return { say: [l.error], options: true };
    var list = await B.geo.search(q, l.p);
    if (!list) return { say: [t('g_net_fail')], options: true };
    if (!list.length) return { say: [t('g_not_found', { x: q })], options: true };
    var d = list[0], name = d.name.split(',').slice(0, 2).join(','), m = Math.round(B.geo.dist(l.p, d));
    await B.speech.speak(t('g_found', { x: name, d: fmtDist(m) }), { remember: true, force: true });
    var rt = await B.geo.route(l.p, d);
    if (!rt || rt.steps.length < 2) return { say: [t('g_route_fail')], options: true };
    go.dest = d; go.rt = rt;
    B.geo.startGuidance(rt, d, function (txt) { B.haptic('tap'); B.speech.speak(txt, { remember: true, force: true }); });
    var first = rt.steps[0];
    return { say: [t('g_start', { d: fmtDist(rt.distance), n: Math.max(1, Math.round(rt.duration / 60)) }), t('g_safety'), { text: B.geo.phrase(first) + ' ' + B.geo.phrase(rt.steps[1], first.dist), keep: true }], options: true, force: true };
  }
  function repeatStep() {
    var c = B.geo.current(); if (!c) return { say: [t('g_none')], options: true };
    var rem = c.me ? Math.round(B.geo.dist(c.me, c.step.at)) : 0;
    return { say: [{ text: B.geo.phrase(c.step, rem || undefined), keep: true }], noOptions: true };
  }
  function stopGuide() { var was = B.geo.active(); B.geo.stopGuidance(); return { say: [was ? t('g_stopped') : t('g_none')], options: true }; }

  /* ───────── SYSTEM CHECK ───────── */
  function langName(c) { return B.langs[c].name; }
  async function checkVoices() {
    await B.speech.whenReady();
    var parts = [B.speech.supportedTTS ? '' : t('chk_no_tts')];
    ['ar', 'fr', 'en', 'tzm'].forEach(function (c) {
      var v = B.speech.pickVoice(c), native = B.speech.hasVoice(c);
      parts.push(native ? t('chk_voice_ok', { l: langName(c), v: v.name }) : (c === 'tzm' ? t('chk_voice_tzm') : t('chk_voice_none', { l: langName(c) })));
    });
    parts.push(t('chk_voice_tip'));
    return { say: parts.filter(Boolean), options: true };
  }
  async function checkMic() {
    var parts = [B.speech.supportedSTT ? t('chk_stt_ok') : t('chk_stt_none'), B.api.asrEnabled() ? t('chk_asr_on') : t('chk_asr_off')];
    return { say: parts.concat(await permReport()), options: true };
  }
  /* Ask for every permission BASIRA may need (explained by voice first), then report each state */
  async function permReport() {
    var out = [];
    for (var k of ['mic', 'cam', 'geo']) { var r = await B.perm.ensure(k); if (!r.ok) out.push(r.msg); }
    var st = await B.perm.states();
    out.push(['mic', 'cam', 'geo'].map(function (k) { return t('perm_report', { x: t('perm_n_' + k), s: t('perm_s_' + st[k]) }); }).join(' '));
    return out;
  }
  async function checkCamera() {
    var parts = [];
    try { var st = await navigator.mediaDevices.getUserMedia({ video: true }); st.getTracks().forEach(function (x) { x.stop(); }); parts.push(t('chk_cam_ok')); }
    catch (e) { parts.push(t('chk_cam_fail')); }
    parts.push(location.protocol === 'https:' || location.hostname === 'localhost' ? t('chk_https_ok') : t('chk_https_bad'));
    return { say: parts, options: true };
  }
  async function checkNet() {
    var parts = [navigator.onLine ? t('chk_online') : t('chk_offline')], cfg = window.BASIRA_CONFIG || {};
    parts.push(B.api.available() ? (B.api.features().ai ? t('chk_api_ai') : t('chk_api_noai')) : t('chk_api_none'));
    function reach(url) { return fetch(url, { method: 'HEAD', mode: 'no-cors' }).then(function () { return true; }, function () { return false; }); }
    var ocrOk = await reach(cfg.ocr.url), cocoOk = await reach(cfg.coco.libUrl);
    parts.push(ocrOk ? t('chk_ocr_ok') : t('chk_ocr_bad'), cocoOk ? t('chk_coco_ok') : t('chk_coco_bad'));
    parts.push((await B.vision.modelAvailable()) ? t('chk_yolo_ok') : t('chk_yolo_no'), (await B.vision.moneyAvailable()) ? t('chk_money_ok') : t('chk_money_no'));
    return { say: parts, options: true };
  }

  /* ───────── tile / screen definitions: EVERY screen = exactly 6 tiles (2 columns × 3 rows) ───────── */
  function T(label, ic_, extra) { return Object.assign({ label: label, ic: ic_ }, extra); }
  function BACK(labelKey, say) { return T(t(labelKey || 'back'), { svg: 'back' }, { back: true, backSay: say }); }
  function toggle(key, labelKey, iconName) {
    return T(t(labelKey), { svg: iconName }, {
      sub: onOff(S.get(key)),
      run: async function () {
        var next = !S.get(key);
        if (key === 'voice' && !next) await B.speech.speak(t('changed', { x: t(labelKey), v: t('off') }) + ' ' + t('voice_off_warn'), { force: true, remember: false });
        S.set(key, next);
        return { say: key === 'voice' && !next ? null : t('changed', { x: t(labelKey), v: onOff(next) }), options: true };
      }
    });
  }
  function sayAll(msgKey) {   // one utterance per language
    return B.langOrder.map(function (c) { return { text: t(msgKey, null, c), lang: c }; });
  }

  var SC = {};
  SC.lang = {
    title: function () { return 'اللغة · Langue · ⵜⵓⵜⵍⴰⵢⵜ · Language'; }, forceLtr: true,
    tiles: function () {
      var ts = B.langOrder.map(function (code) {
        return T(B.langs[code].name, { svg: 'globe' }, { lang: code, run: function () { return { lang: code }; } });
      });
      ts.push(T('إعادة · Répéter · Repeat', { svg: 'repeat' }, { self: function () { return speakSeq(langIntro()); } }));
      ts.push(T('BASIRA ؟', { svg: 'question' }, { self: function () { return speakSeq(sayAll('about_text')); } }));
      return ts;
    }
  };
  SC.home = {
    title: function () { return t('menu_main'); },
    tiles: function () {
      return [T(t('read'), { pack: 'read' }, { go: 'read' }), T(t('see'), { pack: 'see' }, { go: 'see' }),
              T(t('talk'), { pack: 'talk' }, { go: 'talk' }), T(t('go'), { pack: 'go' }, { go: 'go' }),
              T(t('identify'), { pack: 'identify' }, { go: 'identify' }), T(t('settings'), { pack: 'settings' }, { go: 'settings' })];
    }
  };

  /* READ */
  SC.read = {
    title: function () { return t('read'); },
    tiles: function () {
      return [T(t('btn_capture'), { svg: 'camera' }, { run: function () { return readFrom('camera'); } }),
              T(t('photo_phone'), { svg: 'doc' }, { run: function () { return readFrom('photo'); } }),
              T(t('last_result'), { svg: 'repeat' }, { run: function () {
                if (!rd.text) return { say: [t('no_result')], options: true };
                return { go: 'readplayer', say: [t('read_start', { n: rd.sent.length })], noIntro: true, after: function () { return readLoop(0); } };
              } }),
              T(t('read_clip'), { svg: 'letter' }, { run: readClipboard }),
              T(t('read_tips_l'), { svg: 'question' }, { run: function () { return { say: [t('read_tips')], options: true }; } }),
              BACK()];
    }
  };
  SC.readplayer = {
    title: function () { return t('read'); },
    tiles: function () {
      var last = function () { return Math.max(0, rd.sent.length - 1); };
      return [T(t('play_pause'), { svg: 'play' }, { run: function () { if (rd.playing) readPause(); else readLoop(rd.i); return { silent: true }; } }),
              T(t('next_sentence'), { svg: 'next' }, { run: function () { readLoop(Math.min(rd.i + 1, last())); return { silent: true }; } }),
              T(t('prev_sentence'), { svg: 'prev' }, { run: function () { readLoop(Math.max(rd.i - 1, 0)); return { silent: true }; } }),
              T(t('repeat_sentence'), { svg: 'repeat' }, { run: function () { readLoop(rd.i); return { silent: true }; } }),
              T(t('from_start'), { svg: 'doc' }, { run: function () { readLoop(0); return { silent: true }; } }),
              BACK()];
    }
  };

  /* SEE */
  SC.see = {
    title: function () { return t('see'); },
    tiles: function () {
      return [T(t('btn_capture'), { svg: 'camera' }, { run: function () { return seeFrom('camera'); } }),
              T(t('photo_phone'), { svg: 'doc' }, { run: function () { return seeFrom('photo'); } }),
              T(t('last_result'), { svg: 'eye' }, { run: function () {
                if (!see.shown) return { say: [t('no_result')], options: true };
                return { go: 'seeresult', say: describeParts() };
              } }),
              T(t('see_status_l'), { svg: 'question' }, { run: seeStatus }),
              T(t('safety_l'), { svg: 'shield' }, { run: function () { return { say: [t('see_safety')], options: true }; } }),
              BACK()];
    }
  };
  SC.seeresult = {
    title: function () { return t('see'); },
    tiles: function () { return see.cloud ? cloudTiles() : liveTiles(); }
  };

  /* TALK */
  SC.talk = {
    title: function () { return t('talk'); },
    tiles: function () {
      var q = C().quick;
      return [T(t('btn_mic'), { svg: 'mic' }, { self: function () { return B.dialog.micTurn(); } }),
              T(t('hf_tile'), { svg: 'ear' }, { sub: onOff(S.get('handsfree')), run: function () {
                var on = !S.get('handsfree'); S.set('handsfree', on); return { say: on ? t('hf_on_say') : t('hf_off_say'), options: true }; } }),
              T(q[0], { svg: 'repeat' }, { self: function () { return B.dialog.handle(q[0]); } }),
              T(t('cmds_title'), { svg: 'chat' }, { go: 'talkcmds' }), T(t('now_l'), { svg: 'clock' }, { go: 'now' }), BACK()];
    }
  };
  SC.talkcmds = {
    title: function () { return t('cmds_title'); },
    tiles: function () {
      var q = C().quick;
      var ts = [[0, 'repeat'], [1, 'minus'], [2, 'plus'], [3, 'globe'], [5, 'bye']].map(function (p) {
        return T(q[p[0]], { svg: p[1] }, { self: function () { return B.dialog.handle(q[p[0]]); } });
      });
      ts.push(BACK()); return ts;
    }
  };
  /* RIGHT NOW: everyday facts from free no-key services (js/info.js) */
  function infoRun(fn) { return async function () { var txt = await fn(); return { say: [txt], options: true, force: true }; }; }
  SC.now = {
    title: function () { return t('now_l'); },
    tiles: function () {
      return [T(t('timeinfo_l'), { svg: 'clock' }, { run: infoRun(B.info.time) }), T(t('wx_l'), { svg: 'globe' }, { run: infoRun(B.info.weather) }),
              T(t('pr_l'), { svg: 'ear' }, { run: infoRun(B.info.prayer) }), T(t('near_l'), { svg: 'pin' }, { go: 'nearby' }),
              T(t('sos_l'), { svg: 'shield' }, { run: infoRun(B.info.emergency) }), BACK()];
    }
  };
  SC.nearby = {
    title: function () { return t('near_l'); },
    tiles: function () {
      return [['pharmacy', 'n_pharm', 'pill'], ['mosque', 'n_mosque', 'pin'], ['bakery', 'n_bakery', 'box'], ['bus', 'n_bus', 'street'], ['hospital', 'n_hosp', 'shield']].map(function (k) {
        return T(t(k[1]).charAt(0).toUpperCase() + t(k[1]).slice(1), { svg: k[2] }, { run: infoRun(function () { return B.info.nearby(k[0]); }) });
      }).concat([BACK()]);
    }
  };
  SC.talkhello = {
    title: function () { return t('say_hello'); },
    tiles: function () {
      var ts = B.HELLOS.map(function (h) { return T(h.text, { svg: 'globe' }, { lang: h.lang, self: function () { return B.dialog.handle(h.text); } }); });
      ts.push(BACK()); return ts;
    }
  };

  /* GUIDE ME */
  SC.go = {
    title: function () { return t('go'); }, extra: function () { return t('go_disc'); },
    tiles: function () {
      return [T(t('g_where'), { svg: 'pin' }, { run: whereAmI }), T(t('g_goto'), { svg: 'street' }, { run: goToPlace }),
              T(t('g_repeat'), { svg: 'repeat' }, { run: repeatStep }), T(t('g_stop'), { svg: 'stop' }, { run: stopGuide }),
              T(t('safety_l'), { svg: 'shield' }, { run: function () { return { say: [t('go_disc'), t('g_safety')], options: true }; } }), BACK()];
    }
  };

  /* IDENTIFY */
  SC.identify = {
    title: function () { return t('identify'); },
    tiles: function () {
      return [T(t('scan_code'), { svg: 'camera' }, { run: codeScan }), T(t('id_med'), { svg: 'pill' }, { run: function () { return stillIdentify('med'); } }),
              T(t('id_product'), { svg: 'box' }, { run: function () { return stillIdentify('product'); } }), T(t('id_money'), { svg: 'money' }, { run: moneyCamera }),
              T(t('rep_result'), { svg: 'repeat' }, { run: function () { return idv.say ? { say: [{ text: idv.say, keep: true }], options: true } : { say: [t('no_result')], options: true }; } }),
              BACK()];
    }
  };

  /* SETTINGS */
  SC.settings = {
    title: function () { return t('settings'); },
    tiles: function () {
      return [T(t('voice_speed'), { pack: 'voice' }, { go: 'speed' }), T(t('display_l'), { pack: 'large' }, { go: 'display' }),
              T(t('priv_title'), { pack: 'settings' }, { go: 'privacy' }), T(t('language'), { svg: 'globe' }, { go: 'lang' }),
              T(t('check_l'), { svg: 'ear' }, { go: 'check' }), BACK()];
    }
  };
  function rateRun(v) { return function () { var r = typeof v === 'function' ? v(S.get('rate')) : v; S.set('rate', Math.round(r * 10) / 10); return { say: [t('rate_now', { n: S.get('rate').toFixed(1) })], options: true, force: true }; }; }
  SC.speed = {
    title: function () { return t('voice_speed'); },
    tiles: function () {
      return [T(t('slower_l'), { svg: 'minus' }, { run: rateRun(function (r) { return Math.max(0.5, r - 0.2); }) }), T(t('faster_l'), { svg: 'plus' }, { run: rateRun(function (r) { return Math.min(1.6, r + 0.2); }) }),
              T(t('voice_pick'), { svg: 'volume' }, { sub: B.speech.voiceName() || t('none'), run: function () {
                var nx = B.speech.cycleVoice(); if (!nx) return { say: [t('voice_only_one')], options: true, force: true };
                if (nx.own && !B.own.ready(S.get('lang'))) {          // first use: download BASIRA's own voice (opt-in), device voice speaks meanwhile
                  var lg = S.get('lang');
                  B.own.load(lg).then(function (ok) {
                    if (ok) B.speech.speak(t('own_ready'), { remember: false, force: true }).then(function () { B.speech.speak(t('test_phrase'), { remember: false, force: true }); });
                    else { var m = Object.assign({}, S.get('voiceByLang') || {}); delete m[lg]; S.set('voiceByLang', m); B.speech.speak(t('own_fail'), { remember: false, force: true }); }
                  });
                  return { say: [t('own_loading')], options: false, force: true };
                }
                return { say: [t('test_phrase')], options: false, force: true };
              } }),
              T(t('sr_mode'), { svg: 'ear' }, { sub: onOff(S.get('sr')), run: function () {
                var next = !S.get('sr'); S.set('sr', next);
                var msg = next ? t('sr_on_say') : t('sr_off_say');
                if (next) { B.announce(msg); return { silent: true }; }   // SR mode: the user's own screen reader reads the live region
                return { say: [msg], force: true, options: true };
              } }),
              T(t('test_voice'), { svg: 'volume' }, { run: function () { return { say: [t('test_phrase')], force: true }; } }), BACK()];
    }
  };
  function sizeRun(v) { return function () { var s = typeof v === 'function' ? v(S.get('scale')) : v; S.set('scale', Math.round(s * 10) / 10); return { say: [t('size_now', { n: Math.round(S.get('scale') * 100) })], options: true }; }; }
  SC.display = {
    title: function () { return t('display_l'); },
    tiles: function () {
      return [toggle('contrast', 'contrast', 'contrast'),
              T(t('smaller_l'), { svg: 'minus' }, { run: sizeRun(function (s) { return Math.max(0.9, s - 0.1); }) }), T(t('larger_l'), { svg: 'plus' }, { run: sizeRun(function (s) { return Math.min(1.8, s + 0.1); }) }),
              T(t('normal_l'), { svg: 'textsize' }, { run: sizeRun(1) }), T(t('xl_l'), { svg: 'textsize' }, { run: sizeRun(1.4) }), BACK()];
    }
  };
  SC.check = {
    title: function () { return t('check_l'); },
    tiles: function () {
      return [T(t('chk_voices_l'), { svg: 'volume' }, { run: checkVoices }), T(t('chk_perm_l'), { svg: 'mic' }, { run: checkMic }),
              T(t('chk_cam_l'), { svg: 'camera' }, { run: checkCamera }), T(t('chk_net_l'), { svg: 'wifi' }, { run: checkNet }),
              T(t('chk_all_l'), { svg: 'shield' }, { run: async function () {
                var out = [], rs = [checkVoices, checkMic, checkCamera, checkNet];
                for (var i = 0; i < rs.length; i++) { var r = await rs[i](); out = out.concat(r.say || []); }
                return { say: out, options: true, force: true };
              } }), BACK()];
    }
  };
  function cloudToggle() {
    return T(t('cloud_l'), { svg: 'shield' }, {
      sub: B.api.available() ? onOff(S.get('cloud')) : t('cloud_na'),
      run: function () {
        if (!B.api.available()) return { say: [t('cloud_unavail')], options: true };
        var next = !S.get('cloud'); S.set('cloud', next);
        return { say: [next ? t('cloud_on_say') : t('cloud_off_say')], options: true, force: true };
      }
    });
  }
  SC.privacy = {
    title: function () { return t('priv_title'); },
    tiles: function () {
      return [toggle('camAllowed', 'camp', 'camera'), toggle('micAllowed', 'micp', 'mic'), toggle('offline', 'offline_mode', 'wifi'), cloudToggle(),
              T(t('priv_sum'), { svg: 'doc' }, { run: function () { return { say: ['priv_1', 'priv_2', 'priv_3', 'priv_4', 'priv_5'].map(function (k) { return t(k); }), options: true }; } }), BACK()];
    }
  };

  /* ───────── announcements ───────── */
  function spoken(x) { return x.label + (x.sub ? ', ' + x.sub : ''); }
  function optionsText(id) {
    var ts = SC[id].tiles(), ks = posKeys(SC[id].forceLtr ? false : rtl());
    return t('opts_fmt', { n: ts.length }) + ' ' + ts.map(function (x, i) { return t(ks[i]) + ': ' + spoken(x) + '.'; }).join(' ');
  }
  function introText(id, withHint) {
    var s = SC[id];
    return s.title() + '. ' + (s.extra ? s.extra() + ' ' : '') + optionsText(id) + (withHint ? ' ' + t('hint') : '');
  }
  async function speakSeq(parts) {
    var my = ++token; B.speech.cancel();
    for (var i = 0; i < parts.length; i++) {
      if (my !== token) return false;
      var p = parts[i]; if (!p) continue;
      if (typeof p === 'string') p = { text: p };
      await B.speech.speak(p.text, { lang: p.lang, remember: !!p.keep, interrupt: false, force: !!p.force });
    }
    return my === token;
  }
  /* Language screen: each language introduces itself (own voice, own word for its position) */
  function langIntro() {
    var ks = posKeys(false);
    return B.langOrder.map(function (c, i) {
      return { text: t('choose_lang', null, c) + '. ' + t(ks[i], null, c) + ': ' + B.langs[c].name + '.', lang: c };
    });
  }

  /* ───────── rendering ───────── */
  function posLabel(i, lt, lang) { return t(posKeys(lt ? false : rtl())[i], null, lang); }
  function tileHtml(x, i, scr) {
    var lang = x.lang ? B.langs[x.lang] : null;
    var aria = posLabel(i, scr.forceLtr, x.lang) + ': ' + spoken(x);
    return '<button type="button" class="qtile" data-i="' + i + '" data-say="' + esc(aria) + '"' + (x.lang ? ' data-lang="' + x.lang + '" lang="' + lang.html + '" dir="' + lang.dir + '"' : '') + ' aria-label="' + esc(aria) + '">' +
      '<span class="qn" aria-hidden="true">' + (i + 1) + '</span><span class="qic">' + ic(x.ic) + '</span><span class="ql">' + esc(x.label) + '</span>' +
      '<span class="qs">' + esc(x.sub || '') + '</span></button>';
  }
  function render() {
    var id = cur(), scr = SC[id], tiles = scr.tiles();
    $('#main').innerHTML = '<section class="screen" data-screen="' + id + '"><h1 id="viewTitle" class="sr-only" tabindex="-1">' + esc(scr.title()) + '</h1>' +
      '<div class="quad" role="group" aria-label="' + esc(scr.title()) + '"' + (scr.forceLtr ? ' dir="ltr"' : '') + '>' + tiles.map(function (x, i) { return tileHtml(x, i, scr); }).join('') + '</div></section>';
    B.applyLang();
    document.title = scr.title() + ' · BASIRA';
    var h = $('#viewTitle'); if (h) h.focus({ preventScroll: true });
  }
  /* In-place update (keeps focus): tile sub-labels + panel */
  function refresh() {
    var id = cur(), scr = SC[id]; if (!scr || !$('.quad')) return;
    var tiles = scr.tiles();
    document.querySelectorAll('.qtile').forEach(function (b, i) {
      var x = tiles[i]; if (!x) return;
      var aria = posLabel(i, scr.forceLtr, x.lang) + ': ' + spoken(x);
      b.setAttribute('aria-label', aria); b.dataset.say = aria;
      b.querySelector('.ql').textContent = x.label; b.querySelector('.qs').textContent = x.sub || '';
    });
  }

  /* ───────── navigation ───────── */
  var PATH = { home: ['home'], read: ['home', 'read'], see: ['home', 'see'], talk: ['home', 'talk'], more: ['home'], go: ['home', 'go'],
               identify: ['home', 'identify'], settings: ['home', 'settings'], access: ['home', 'settings'], language: ['lang'] };
  async function choose(i) {
    var id = cur(), x = SC[id].tiles()[i]; if (!x || busy) return;
    if (x.back) { if (x.backSay) { token++; B.speech.cancel(); stack.pop(); render(); return speakSeq([x.backSay, introText(cur())]); } return back(); }
    token++; B.speech.cancel(); B.haptic('tap');
    var sel = { text: t('sel_fmt', { x: x.label }, x.lang), lang: x.lang };
    if (x.go) { stack.push(x.go); render(); return speakSeq([sel, introText(cur(), cur() === 'home')]); }
    busy = true;
    try {
      if (x.self) { await speakSeq([sel]); render(); refresh(); busy = false; await x.self(); return; }
      var my = token;
      var res = (await x.run()) || {};
      busy = false;   // never block taps while speech is playing
      if (my !== token) return;
      if (res.lang) {            // language chosen
        S.set('lang', res.lang); S.set('langChosen', true); stack = ['lang', 'home']; render(); B.haptic('success');
        var hint = (B.api.available() && !S.get('cloud') && !S.get('cloudHinted')) ? (S.set('cloudHinted', true), t('cloud_hint')) : null;
        return speakSeq([{ text: t('sel_fmt', { x: B.langs[res.lang].name }, res.lang), lang: res.lang }, introText('home', true), hint]);
      }
      var changedScreen = false;
      if (res.go === '__pop') { stack.pop(); changedScreen = true; } else if (res.go) { stack.push(res.go); changedScreen = true; }
      if (changedScreen) render(); else refresh();
      if (res.silent) return;
      var parts = res.silentSel ? [] : [x.silentSel ? null : sel];
      [].concat(res.say || []).forEach(function (p) { if (p) parts.push(typeof p === 'string' ? { text: p, force: res.force } : Object.assign({ force: res.force }, p)); });
      if (changedScreen) { if (!res.noIntro) parts.push(introText(cur())); } else if (res.options !== false && !res.noOptions) parts.push(optionsText(cur()));
      var ok = await speakSeq(parts);
      if (ok && res.after) res.after();
    } finally { busy = false; }
  }
  function back(quiet) {
    if (stack.length <= 1) return;
    token++; B.speech.cancel(); camStop(); stack.pop(); render(); B.haptic('back');
    speakSeq([quiet === true ? null : t('going_back'), introText(cur())]);
  }
  function home() {
    token++; B.speech.cancel(); camStop();
    stack = stack[0] === 'lang' && stack.indexOf('home') < 0 && stack.length === 1 ? ['lang'] : ['lang', 'home'];
    render(); speakSeq([introText(cur(), cur() === 'home')]);
  }
  function repeat() { speakSeq([introText(cur(), true)]); }
  function jump(name) {
    var p = PATH[name] || PATH.home; stack = ['lang'].concat(p.filter(function (x) { return x !== 'lang'; }));
    if (name === 'language') stack = ['lang'];
    render(); speakSeq([introText(cur(), true)]);
  }
  function start(unlocked) {
    if (S.get('langChosen')) {   // returning user: straight to the main menu in their language
      stack = ['lang', 'home']; render();
      if (unlocked) speakSeq([t('welcome_back'), introText('home', true)]);
      return;
    }
    stack = ['lang']; render();
    if (unlocked) speakSeq(langIntro());
  }

  function wire() {
    var m = $('#main'), lp = null, fired = false;
    m.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.qtile'); if (!b) return;
      fired = false; clearTimeout(lp);
      lp = setTimeout(function () {
        fired = true; var x = SC[cur()].tiles()[+b.dataset.i];
        B.haptic('hold');
        if (x && x.back) home(); else repeat();
      }, 650);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, function () { clearTimeout(lp); }); });
    m.addEventListener('contextmenu', function (e) { if (e.target.closest('.qtile')) e.preventDefault(); });
    m.addEventListener('click', function (e) {
      var b = e.target.closest('.qtile'); if (!b) return;
      if (fired) { fired = false; return; }
      choose(+b.dataset.i);
    });
  }

  B.nav = { stack: function () { return stack.slice(); }, jump: jump, back: back, home: home, repeat: repeat, choose: choose };
  B.screens = { all: function () { return Object.keys(SC).map(function (k) { return [k, SC[k].tiles().length]; }); }, start: start, render: render, refresh: refresh, langIntro: langIntro, camStop: camStop, camCancel: camCancel, current: cur, gl: gl, wire: wire };
})();
