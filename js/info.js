/* BASIRA — info.js
 * Everyday facts for a blind user, from free public services that need NO API key:
 *   time / date / battery (device) · weather (Open-Meteo) · prayer times (Aladhan, Algerian ministry method) ·
 *   what is nearby (OpenStreetMap via Overpass) · emergency numbers (static text).
 * Position is only requested when the user asks, and the user is told once per service where it goes.
 * Every function resolves to a string to be spoken (never throws).
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state, t = B.t;
  var told = {};

  function loc() { var l = S.get('lang'); return l === 'ar' || l === 'arq' ? 'ar-DZ-u-nu-latn' : l === 'en' ? 'en-GB' : 'fr-FR'; }
  function fx(url, opt, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = ctl ? setTimeout(function () { ctl.abort(); }, ms || 15000) : null;
    return fetch(url, Object.assign({}, opt || {}, ctl ? { signal: ctl.signal } : {})).then(function (r) { clearTimeout(to); if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  async function consent(svc) {
    if (told[svc]) return; told[svc] = true;
    await B.speech.speak(t('i_consent', { s: svc }), { remember: false, force: true });
  }
  async function where() {
    if (S.get('offline')) return { error: t('g_offline') };
    var p = await B.geo.position();
    return p.error ? { error: t('g_err_' + p.error) } : { p: p };
  }
  function dur(min) {
    min = Math.max(0, Math.round(min)); var h = Math.floor(min / 60), m = min % 60;
    var one = h === 1 ? '1' : '';
    return h ? (m ? t('i_dur_hm' + one, { h: h, m: m }) : t('i_dur_h' + one, { h: h })) : t(m === 1 ? 'i_dur_m1' : 'i_dur_m', { m: m });
  }

  /* ── time, date, battery ── */
  async function timeInfo() {
    var d = new Date(), o = { hour: '2-digit', minute: '2-digit' }, da = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    var out = t('i_time', { t: d.toLocaleTimeString(loc(), o), d: d.toLocaleDateString(loc(), da) });
    try {
      if (navigator.getBattery) { var b = await navigator.getBattery(); out += ' ' + t('i_batt', { n: Math.round(b.level * 100), c: b.charging ? t('i_charging') : '' }); }
    } catch (e) { /* battery API unavailable */ }
    return out;
  }
  async function battery() {
    try { if (navigator.getBattery) { var b = await navigator.getBattery(); return t('i_batt', { n: Math.round(b.level * 100), c: b.charging ? t('i_charging') : '' }); } } catch (e) { /* ignore */ }
    return t('i_batt_na');
  }

  /* ── weather (Open-Meteo, no key) ── */
  function wxWord(c) {
    return t(c === 0 ? 'wx_clear' : c <= 3 ? 'wx_part' : c <= 48 ? 'wx_fog' : c <= 57 ? 'wx_driz' : c <= 67 ? 'wx_rain' : c <= 77 ? 'wx_snow' : c <= 82 ? 'wx_show' : c <= 86 ? 'wx_snow' : 'wx_storm');
  }
  async function weather() {
    var w = await where(); if (w.error) return w.error;
    await consent('Open-Meteo');
    try {
      var j = await fx('https://api.open-meteo.com/v1/forecast?latitude=' + w.p.lat.toFixed(3) + '&longitude=' + w.p.lon.toFixed(3) +
        '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1');
      var c = j.current, dd = j.daily, r = Math.round, p = dd.precipitation_probability_max && dd.precipitation_probability_max[0];
      var out = t('i_wx_now', { w: wxWord(c.weather_code), t: r(c.temperature_2m), f: r(c.apparent_temperature), k: r(c.wind_speed_10m), lo: r(dd.temperature_2m_min[0]), hi: r(dd.temperature_2m_max[0]) });
      if (p != null) out += ' ' + t('i_wx_rain', { p: p }) + (p >= 50 ? ' ' + t('i_wx_umb') : '');
      return out;
    } catch (e) { return t('i_net_fail'); }
  }

  /* ── prayer times (Aladhan, method 19 = Algerian Ministry of Religious Affairs) ── */
  var PR = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  async function prayer() {
    var w = await where(); if (w.error) return w.error;
    await consent('Aladhan');
    try {
      var j = await fx('https://api.aladhan.com/v1/timings?latitude=' + w.p.lat.toFixed(3) + '&longitude=' + w.p.lon.toFixed(3) + '&method=19');
      var tm = j.data.timings, now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), list = [], next = null;
      PR.forEach(function (n) {
        var hm = String(tm[n]).slice(0, 5).split(':'), m = (+hm[0]) * 60 + (+hm[1]);
        list.push({ n: n, hm: hm.join(':'), m: m });
        if (!next && m > nowM && n !== 'Sunrise') next = list[list.length - 1];
      });
      var out = next ? t('i_pr_next', { n: t('p_' + next.n.toLowerCase()), t: next.hm, m: dur(next.m - nowM) }) : t('i_pr_done');
      return out + ' ' + t('i_pr_all', { l: list.map(function (x) { return t('p_' + x.n.toLowerCase()) + ' ' + x.hm; }).join('. ') });
    } catch (e) { return t('i_net_fail'); }
  }

  /* ── what is nearby (OpenStreetMap / Overpass) ── */
  var KINDS = {
    pharmacy: { q: '[amenity=pharmacy]', r: 1000, k: 'n_pharm' },
    mosque: { q: '[amenity=place_of_worship][religion=muslim]', r: 1000, k: 'n_mosque' },
    bakery: { q: '[shop=bakery]', r: 800, k: 'n_bakery' },
    bus: { q: '[highway=bus_stop]', r: 600, k: 'n_bus' },
    hospital: { q: '[amenity~"^(hospital|clinic|doctors)$"]', r: 2000, k: 'n_hosp' }
  };
  var COMP = ['c_n', 'c_ne', 'c_e', 'c_se', 'c_s', 'c_sw', 'c_w', 'c_nw'];
  function bearing(a, b) {
    var r = Math.PI / 180, y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r),
        x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r);
    return (Math.atan2(y, x) / r + 360) % 360;
  }
  async function nearby(kind) {
    var K = KINDS[kind]; if (!K) return t('i_near_ask');
    var w = await where(); if (w.error) return w.error;
    await consent('OpenStreetMap');
    try {
      var q = '[out:json][timeout:15];nwr(around:' + K.r + ',' + w.p.lat + ',' + w.p.lon + ')' + K.q + ';out center 20;';
      var j = await fx('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }, 20000);
      var items = (j.elements || []).map(function (e) {
        var p = { lat: e.lat || (e.center && e.center.lat), lon: e.lon || (e.center && e.center.lon) };
        if (p.lat == null) return null;
        var tg = e.tags || {};
        return { name: tg['name:' + (S.get('lang') === 'ar' || S.get('lang') === 'arq' ? 'ar' : S.get('lang') === 'en' ? 'en' : 'fr')] || tg.name || '', d: B.geo.dist(w.p, p), br: bearing(w.p, p) };
      }).filter(Boolean).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
      if (!items.length) return t('i_near_none', { k: t(K.k), r: K.r }) + ' ' + t('i_near_note');
      var parts = items.map(function (it) {
        return t('i_near_item', { n: it.name || t('i_unnamed'), d: Math.max(10, Math.round(it.d / 10) * 10), c: t(COMP[Math.round(it.br / 45) % 8]) });
      });
      return t('i_near_head', { k: t(K.k) }) + ' ' + parts.join(' ') + ' ' + t('i_near_note');
    } catch (e) { return t('i_net_fail'); }
  }

  /* ── emergency ── */
  async function emergency() {
    var out = t('i_sos');
    if (!S.get('offline')) {
      try { var p = await B.geo.position(); if (!p.error) { var a = await B.geo.reverse(p.lat, p.lon); if (a) out += ' ' + t('i_sos_pos', { x: a }); } } catch (e) { /* ignore */ }
    }
    return out;
  }

  B.info = { time: timeInfo, battery: battery, weather: weather, prayer: prayer, nearby: nearby, emergency: emergency, kinds: Object.keys(KINDS) };
})();
