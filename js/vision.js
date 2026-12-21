/* BASIRA — vision.js
 * Real on-device vision with graceful fallback (every function resolves; none throws to the UI):
 *   ocr(canvas)        tesseract.js  (Tesseract 5, same engine family as android-ocr)
 *   scanLive(video)    BarcodeDetector → jsQR fallback  (QR / barcodes; replaces the Angular-only ngx-scanner-qrcode)
 *   detect(canvas)     YOLOv13 ONNX via onnxruntime-web  (needs assets/models/yolov13n.onnx, see README)
 *   transcribe()       POST recorded audio to your own ASR server (Mmeslay-style Kabyle STT)
 * Libraries are fetched from jsDelivr only when first needed, so the first use needs internet.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state, t = B.t;
  var cfg = window.BASIRA_CONFIG || {};
  var scripts = {}, state = { model: undefined, session: null, ocrBusy: false };

  function loadScript(url) {
    if (scripts[url]) return scripts[url];
    scripts[url] = new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = url; s.async = true;
      s.onload = resolve; s.onerror = function () { delete scripts[url]; reject(new Error('load failed: ' + url)); };
      document.head.appendChild(s);
    });
    return scripts[url];
  }
  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var to = setTimeout(function () { reject(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(to); resolve(v); }, function (e) { clearTimeout(to); reject(e); });
    });
  }

  /* ───────────── OCR ───────────── */
  async function ocr(canvas) {
    if (!cfg.ocr || !cfg.ocr.enabled || S.get('offline')) return null;   // offline mode simulates "no internet"
    try {
      await withTimeout(loadScript(cfg.ocr.url), 20000);
      var langs = cfg.ocr.langs[S.get('lang')] || 'eng';
      var res = await withTimeout(window.Tesseract.recognize(canvas, langs), 90000);
      var text = (res.data.text || '').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '¶').replace(/\n/g, ' ').replace(/¶/g, '\n\n').replace(/ {2,}/g, ' ').trim();
      return { text: text, confidence: Math.round(res.data.confidence || 0) };
    } catch (e) { console.warn('[BASIRA] OCR unavailable:', e.message); return null; }
  }

  /* ───────────── QR / barcodes ───────────── */
  var detector = null;
  async function getBarcodeDetector() {
    if (detector !== null) return detector;
    detector = false;
    try {
      if ('BarcodeDetector' in window) {
        var want = ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'data_matrix', 'itf'];
        var have = await window.BarcodeDetector.getSupportedFormats();
        var use = want.filter(function (f) { return have.indexOf(f) >= 0; });
        if (use.length) detector = new window.BarcodeDetector({ formats: use });
      }
    } catch (e) { detector = false; }
    return detector;
  }
  async function scanFrame(source, canvas) {
    var d = await getBarcodeDetector();
    if (d) { try { var r = await d.detect(source); if (r && r[0] && r[0].rawValue) return { value: r[0].rawValue, format: r[0].format }; } catch (e) { /* try jsQR */ } }
    try {
      if (!window.jsQR) await withTimeout(loadScript(cfg.codes.jsqrUrl), 15000);
      var c = canvas || document.createElement('canvas');
      var w = source.videoWidth || source.width, h = source.videoHeight || source.height;
      if (!w || !h) return null;
      c.width = w; c.height = h; var ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(source, 0, 0, w, h);
      var q = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
      if (q && q.data) return { value: q.data, format: 'qr_code' };
    } catch (e) { /* no code */ }
    return null;
  }
  /* Scan the live camera for up to `ms` milliseconds. Resolves {value, format} or null. */
  async function scanLive(video, ms) {
    var end = Date.now() + (ms || 15000), tmp = document.createElement('canvas');
    while (Date.now() < end) {
      var r = await scanFrame(video, tmp);
      if (r) return r;
      await new Promise(function (res) { setTimeout(res, 250); });
    }
    return null;
  }

  /* ───────────── YOLO (ONNX) ───────────── */
  var COCO = ['person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee', 'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket', 'bottle', 'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch', 'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush'];
  // French / Arabic names for the classes that matter most to a blind user (others are spoken in English)
  var NAMES = {
    fr: { person: 'une personne', bicycle: 'un vélo', car: 'une voiture', motorcycle: 'une moto', bus: 'un bus', truck: 'un camion', 'traffic light': 'un feu tricolore', 'stop sign': 'un panneau stop', bench: 'un banc', cat: 'un chat', dog: 'un chien', backpack: 'un sac à dos', umbrella: 'un parapluie', handbag: 'un sac à main', bottle: 'une bouteille', cup: 'une tasse', 'wine glass': 'un verre', fork: 'une fourchette', knife: 'un couteau', spoon: 'une cuillère', bowl: 'un bol', chair: 'une chaise', couch: 'un canapé', 'potted plant': 'une plante', bed: 'un lit', 'dining table': 'une table', toilet: 'des toilettes', tv: 'une télévision', laptop: 'un ordinateur portable', 'cell phone': 'un téléphone', microwave: 'un micro-ondes', oven: 'un four', sink: 'un évier', refrigerator: 'un réfrigérateur', book: 'un livre', clock: 'une horloge', scissors: 'des ciseaux' },
    ar: { person: 'شخص', bicycle: 'دراجة', car: 'سيارة', motorcycle: 'دراجة نارية', bus: 'حافلة', truck: 'شاحنة', 'traffic light': 'إشارة مرور', 'stop sign': 'علامة قف', bench: 'مقعد', cat: 'قطة', dog: 'كلب', backpack: 'حقيبة ظهر', umbrella: 'مظلة', handbag: 'حقيبة يد', bottle: 'قارورة', cup: 'فنجان', 'wine glass': 'كأس', fork: 'شوكة', knife: 'سكين', spoon: 'ملعقة', bowl: 'وعاء', chair: 'كرسي', couch: 'أريكة', 'potted plant': 'نبتة', bed: 'سرير', 'dining table': 'طاولة', toilet: 'مرحاض', tv: 'تلفاز', laptop: 'حاسوب محمول', 'cell phone': 'هاتف', microwave: 'ميكروويف', oven: 'فرن', sink: 'مغسلة', refrigerator: 'ثلاجة', book: 'كتاب', clock: 'ساعة', scissors: 'مقص' }
  };
  function labelFor(cls, lang) {
    var base = lang === 'arq' ? 'ar' : lang === 'tzm' ? 'fr' : lang;
    return (NAMES[base] && NAMES[base][cls]) || cls;
  }

  /* Pure functions (unit-testable): decode Ultralytics-style output [1, 4+nc, N] → boxes in original-image pixels */
  function iou(a, b) {
    var x1 = Math.max(a.x1, b.x1), y1 = Math.max(a.y1, b.y1), x2 = Math.min(a.x2, b.x2), y2 = Math.min(a.y2, b.y2);
    var inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1), u = (a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - inter;
    return u > 0 ? inter / u : 0;
  }
  function decodeYolo(data, dims, meta, opt) {
    var nc = dims[1] - 4, N = dims[2], minScore = opt.minScore, out = [];
    for (var i = 0; i < N; i++) {
      var best = -1, bs = 0;
      for (var c = 0; c < nc; c++) { var sc = data[(4 + c) * N + i]; if (sc > bs) { bs = sc; best = c; } }
      if (bs < minScore) continue;
      var cx = data[i], cy = data[N + i], w = data[2 * N + i], h = data[3 * N + i];
      var x1 = (cx - w / 2 - meta.padX) / meta.scale, y1 = (cy - h / 2 - meta.padY) / meta.scale, x2 = (cx + w / 2 - meta.padX) / meta.scale, y2 = (cy + h / 2 - meta.padY) / meta.scale;
      out.push({ cls: best, score: bs, x1: Math.max(0, x1), y1: Math.max(0, y1), x2: Math.min(meta.srcW, x2), y2: Math.min(meta.srcH, y2) });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    var keep = [];
    out.forEach(function (d) { if (!keep.some(function (k) { return k.cls === d.cls && iou(k, d) > opt.iou; })) keep.push(d); });
    return keep.slice(0, 30);
  }

  async function modelAvailable() {
    if (state.model !== undefined) return state.model;
    try { var r = await fetch(cfg.detector.modelUrl, { method: 'HEAD' }); state.model = r.ok && !/text\/html/.test(r.headers.get('content-type') || ''); }
    catch (e) { state.model = false; }
    return state.model;
  }
  async function detect(canvas) {
    if (S.get('offline') && !/^(\.|assets)/.test(cfg.detector.modelUrl)) return null;
    try {
      if (!(await modelAvailable())) return null;
      await withTimeout(loadScript(cfg.detector.ortUrl), 20000);
      window.ort.env.wasm.wasmPaths = cfg.detector.ortWasmPath;
      if (!state.session) state.session = await withTimeout(window.ort.InferenceSession.create(cfg.detector.modelUrl, { executionProviders: ['wasm'] }), 60000);
      var size = cfg.detector.inputSize, sw = canvas.width, sh = canvas.height, scale = Math.min(size / sw, size / sh);
      var nw = Math.round(sw * scale), nh = Math.round(sh * scale), padX = (size - nw) / 2, padY = (size - nh) / 2;
      var c = document.createElement('canvas'); c.width = size; c.height = size;
      var ctx = c.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = 'rgb(114,114,114)'; ctx.fillRect(0, 0, size, size); ctx.drawImage(canvas, padX, padY, nw, nh);
      var px = ctx.getImageData(0, 0, size, size).data, f = new Float32Array(3 * size * size), plane = size * size;
      for (var i = 0; i < plane; i++) { f[i] = px[i * 4] / 255; f[plane + i] = px[i * 4 + 1] / 255; f[2 * plane + i] = px[i * 4 + 2] / 255; }
      var feeds = {}; feeds[state.session.inputNames[0]] = new window.ort.Tensor('float32', f, [1, 3, size, size]);
      var res = await state.session.run(feeds), o = res[state.session.outputNames[0]];
      var boxes = decodeYolo(o.data, o.dims, { scale: scale, padX: padX, padY: padY, srcW: sw, srcH: sh }, cfg.detector);
      return boxes.map(function (b) {
        var cx = (b.x1 + b.x2) / 2 / sw, area = ((b.x2 - b.x1) * (b.y2 - b.y1)) / (sw * sh);
        return { cls: COCO[b.cls] || String(b.cls), score: b.score, side: cx < 0.34 ? 'left' : cx > 0.66 ? 'right' : 'center', dist: area > 0.22 ? 'close' : area > 0.05 ? 'mid' : 'far' };
      });
    } catch (e) { console.warn('[BASIRA] detector unavailable:', e.message); return null; }
  }

  /* ───────────── helpers: rotation, OCR with orientation retry, photo picker ───────────── */
  function rotate(canvas, deg) {
    var c = document.createElement('canvas'), q = deg % 180 !== 0;
    c.width = q ? canvas.height : canvas.width; c.height = q ? canvas.width : canvas.height;
    var x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    return c;
  }
  /* A page held sideways or upside-down reads as garbage: retry rotated and keep the best. null = engine unavailable. */
  async function ocrBest(canvas) {
    var best = await ocr(canvas); if (!best) return null;
    function sc(r) { return r ? r.confidence * Math.min(1, r.text.length / 40) : 0; }
    if (sc(best) >= 40) return best;
    var degs = [90, 270, 180];
    for (var i = 0; i < degs.length; i++) {
      var r = await ocr(rotate(canvas, degs[i]));
      if (sc(r) > sc(best)) { best = r; best.rotated = degs[i]; }
      if (sc(best) >= 40) break;
    }
    return best;
  }
  function fileToCanvas(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c);   // browsers apply EXIF rotation to <img>
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }
  /* Opens the phone's own picker (camera app / gallery / files). MUST be called directly from a tap. */
  function pickPhoto() {
    return new Promise(function (resolve) {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
      var done = false;
      function fin(v) { if (done) return; done = true; window.removeEventListener('focus', onFocus); inp.remove(); resolve(v); }
      function onFocus() { setTimeout(function () { if (!inp.files || !inp.files.length) fin(null); }, 1200); }
      inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; if (!f) return fin(null); fileToCanvas(f).then(fin); });
      inp.addEventListener('cancel', function () { fin(null); });
      document.body.appendChild(inp); inp.click();
      setTimeout(function () { window.addEventListener('focus', onFocus); }, 500);
    });
  }

  /* ───────────── object detection: YOLO file if present, else COCO-SSD (downloaded on first use) ───────────── */
  async function cocoDetect(canvas) {
    var c = cfg.coco; if (!c || !c.enabled || S.get('offline')) return null;
    try {
      if (!state.coco) {
        await withTimeout(loadScript(c.tfUrl), 40000); await withTimeout(loadScript(c.libUrl), 30000);
        state.coco = await withTimeout(window.cocoSsd.load({ base: 'lite_mobilenet_v2' }), 90000);
      }
      var res = await state.coco.detect(canvas, 20, c.minScore || 0.45), sw = canvas.width, sh = canvas.height;
      return res.map(function (r) {
        var cx = (r.bbox[0] + r.bbox[2] / 2) / sw, area = (r.bbox[2] * r.bbox[3]) / (sw * sh);
        return { cls: r.class, score: r.score, side: cx < 0.34 ? 'left' : cx > 0.66 ? 'right' : 'center', dist: area > 0.22 ? 'close' : area > 0.05 ? 'mid' : 'far' };
      });
    } catch (e) { console.warn('[BASIRA] coco-ssd unavailable:', e.message); return null; }
  }
  async function detectAny(canvas) {
    var d = await detect(canvas); if (d) return { engine: 'yolo', dets: d };
    d = await cocoDetect(canvas); if (d) return { engine: 'coco', dets: d };
    return null;
  }
  var HAZ = ['car', 'bus', 'truck', 'motorcycle', 'bicycle', 'train', 'traffic light', 'stop sign', 'dog', 'fire hydrant'];
  /* Turn detections into spoken sentences, grouped by side. side: 'left' | 'center' | 'right' | undefined (all) */
  function describe(dets, side) {
    var lang = S.get('lang'), sides = side ? [side] : ['center', 'left', 'right'], parts = [];
    if (!side) {   // possible hazards first, with where they are
      var hz = dets.filter(function (d) { return HAZ.indexOf(d.cls) >= 0; }).slice(0, 4);
      if (hz.length) parts.push(t('vis_hazard', { x: hz.map(function (d) { return labelFor(d.cls, lang) + ' (' + t('vis_' + d.side).toLowerCase() + ')'; }).join(', ') }));
    }
    sides.forEach(function (s) {
      var items = dets.filter(function (d) { return d.side === s; }).slice(0, 5);
      if (!items.length) return;
      var names = items.map(function (d) { return labelFor(d.cls, lang) + ' (' + t('vis_' + d.dist) + ')'; });
      parts.push(t('vis_' + s) + ': ' + names.join(', ') + '.');
    });
    return parts.length ? parts : [t('vis_none')];
  }

  /* ───────────── Kabyle / Tamazight ASR via your own server ───────────── */
  async function transcribe(opts) {
    var a = cfg.asr || {};
    if (!a.endpoint) return null;
    if (!S.get('micAllowed')) return { error: 'denied' };
    if (!navigator.mediaDevices || !window.MediaRecorder) return { error: 'unsupported' };
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return { error: 'denied' }; }
    B.setRt('micActive', true);
    var chunks = [], rec = new MediaRecorder(stream);
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    await new Promise(function (res) { rec.onstop = res; rec.start(); setTimeout(function () { if (rec.state !== 'inactive') rec.stop(); }, ((opts && opts.seconds) || a.seconds || 6) * 1000); });
    stream.getTracks().forEach(function (tr) { tr.stop(); }); B.setRt('micActive', false);
    try {
      var fd = new FormData(); fd.append(a.fileField || 'file', new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), 'speech.webm');
      var r = await fetch(a.endpoint, { method: 'POST', body: fd });
      var j = await r.json(), text = j && j[a.textField || 'text'];
      return text ? { text: String(text) } : { error: 'nospeech' };
    } catch (e) { return { error: 'nospeech' }; }
  }

  /* Photo quality check so a blind user is told "too dark / blurry" instead of silently getting garbage */
  function quality(canvas) {
    try {
      var w = 160, h = Math.max(1, Math.round(160 * canvas.height / canvas.width));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.drawImage(canvas, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h), sum = 0, i, j;
      for (i = 0, j = 0; i < d.length; i += 4, j++) { g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += g[j]; }
      var mean = sum / g.length, lv = 0, n = 0;
      for (var yy = 1; yy < h - 1; yy++) for (var xx = 1; xx < w - 1; xx++) {
        var k = yy * w + xx, l = 4 * g[k] - g[k - 1] - g[k + 1] - g[k - w] - g[k + w]; lv += l * l; n++;
      }
      lv = n ? lv / n : 0;
      return { dark: mean < 40, blurry: lv < 40, mean: Math.round(mean), sharp: Math.round(lv) };
    } catch (e) { return { dark: false, blurry: false }; }
  }

  /* ───────────── Algerian dinar coins & notes (dinar-vision) ───────────── */
  var money = { lib: null, vision: undefined };
  async function moneyAvailable() {
    var m = cfg.money; if (!m) return false;
    if (money.vision !== undefined) return !!money.vision;
    money.vision = false;
    try {
      var r = await fetch(m.modelUrl, { method: 'HEAD' });
      if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) return false;
      await withTimeout(loadScript(cfg.detector.ortUrl), 20000);
      window.ort.env.wasm.wasmPaths = cfg.detector.ortWasmPath;
      money.lib = await import(new URL(m.libUrl, document.baseURI).href);
      var meta; try { var mr = await fetch(m.metaUrl); if (mr.ok) meta = await mr.json(); } catch (e) { /* optional */ }
      money.vision = await withTimeout(money.lib.DinarVision.create({ ort: window.ort, model: m.modelUrl, meta: meta, confThreshold: m.minScore, ortOptions: { executionProviders: ['wasm'] } }), 60000);
    } catch (e) { console.warn('[BASIRA] dinar model unavailable:', e.message); money.vision = false; }
    return !!money.vision;
  }
  /* → null when the model is unavailable, else {count, total, groups:[{n,label,value}], lowest} (all names in the UI language) */
  async function moneyDetect(canvas) {
    try {
      if (!(await moneyAvailable())) return null;
      var lang = S.get('lang'), dl = lang === 'tzm' ? 'kab' : (lang === 'arq' ? 'ar' : lang);
      var dets = await money.vision.detectImage(canvas);
      var sum = money.vision.describe(dets.map(function (d) { return d.classId; }), dl);
      return { count: dets.length, total: sum.total, totalText: sum.totalText, minScore: dets.length ? Math.min.apply(null, dets.map(function (d) { return d.score; })) : 0,
               groups: sum.groups.map(function (g) { return { n: g.count, label: g.label, value: g.value }; }) };
    } catch (e) { console.warn('[BASIRA] money detection failed:', e.message); return null; }
  }

  /* Record a few seconds of audio and send it to /api/asr (Firefox has no SpeechRecognition). Only when Cloud AI is on. */
  async function recordAndSend(opts) {
    if (!S.get('micAllowed')) return { error: 'denied' };
    if (!navigator.mediaDevices || !window.MediaRecorder) return { error: 'unsupported' };
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return { error: 'denied' }; }
    B.setRt('micActive', true);
    var chunks = [], r = new MediaRecorder(stream), secs = (opts && opts.seconds) || 6;
    r.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    B.speech.earcon('listen');
    await new Promise(function (res) { r.onstop = res; r.start(); setTimeout(function () { if (r.state !== 'inactive') r.stop(); }, secs * 1000); });
    stream.getTracks().forEach(function (tr) { tr.stop(); }); B.setRt('micActive', false); B.speech.earcon('done');
    var text = await B.api.asr(new Blob(chunks, { type: r.mimeType || 'audio/webm' }), (opts && opts.lang) || S.get('lang'));
    return text ? { text: text } : { error: 'nospeech' };
  }

  B.vision = { ocrBest: ocrBest, pickPhoto: pickPhoto, fileToCanvas: fileToCanvas, detectAny: detectAny, quality: quality, recordAndSend: recordAndSend, moneyDetect: moneyDetect, moneyAvailable: moneyAvailable, ocr: ocr, scanLive: scanLive, scanFrame: scanFrame, detect: detect, describe: describe, transcribe: transcribe,
               modelAvailable: modelAvailable, _decodeYolo: decodeYolo, _labelFor: labelFor, _COCO: COCO };
})();
