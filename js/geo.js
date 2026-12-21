/* BASIRA — geo.js
 * Real location and walking directions. No API key.
 *   position  : browser Geolocation (asks permission when first used)
 *   address   : OpenStreetMap Nominatim (reverse + search)
 *   route     : FOSSGIS OSRM foot profile (routing.openstreetmap.de), turn-by-turn steps
 * Privacy: your coordinates / the place you name are sent to those OpenStreetMap services. BASIRA says so before first use.
 * Safety: map data cannot know about obstacles, works, crossings or traffic. This is NOT a replacement for a cane, guide dog or O&M training.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state;
  var NOM = 'https://nominatim.openstreetmap.org', OSRM = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/';

  function getJSON(url, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = ctl ? setTimeout(function () { ctl.abort(); }, ms || 15000) : null;
    return fetch(url, ctl ? { signal: ctl.signal, headers: { Accept: 'application/json' } } : { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).finally(function () { clearTimeout(tm); });
  }
  function dl(lang) { return lang === 'arq' ? 'ar' : lang === 'tzm' ? 'fr' : lang; }

  /* → {lat, lon, acc} or {error: 'denied'|'unavailable'|'timeout'|'unsupported'} */
  async function position() {
    var pm = await B.perm.ensure('geo');
    if (!pm.ok) { if (pm.msg && !pm.quiet) await B.speech.speak(pm.msg, { remember: false, force: true }); return { error: pm.why === 'denied' ? 'denied' : 'unsupported' }; }
    return new Promise(function (res) {
      if (!navigator.geolocation) return res({ error: 'unsupported' });
      navigator.geolocation.getCurrentPosition(
        function (p) { res({ lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); },
        function (e) { res({ error: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }); },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
    });
  }
  async function reverse(lat, lon) {
    try {
      var j = await getJSON(NOM + '/reverse?format=jsonv2&zoom=18&lat=' + lat + '&lon=' + lon + '&accept-language=' + dl(S.get('lang')));
      var a = j.address || {}, parts = [a.road || a.pedestrian || a.footway || a.neighbourhood, a.suburb || a.quarter, a.city || a.town || a.village || a.municipality].filter(Boolean);
      return parts.length ? parts.join(', ') : (j.display_name || '');
    } catch (e) { return ''; }
  }
  /* → [{name, lat, lon}] nearest first when `near` is given */
  async function search(q, near) {
    try {
      var url = NOM + '/search?format=jsonv2&limit=4&accept-language=' + dl(S.get('lang')) + '&q=' + encodeURIComponent(q);
      if (near) url += '&viewbox=' + [near.lon - 0.4, near.lat + 0.4, near.lon + 0.4, near.lat - 0.4].join(',');
      var list = (await getJSON(url)).map(function (r) { return { name: r.display_name, lat: +r.lat, lon: +r.lon }; });
      if (near) list.sort(function (a, b) { return dist(near, a) - dist(near, b); });
      return list;
    } catch (e) { return null; }
  }
  function dist(a, b) {   // metres (haversine)
    var R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  async function route(from, to) {
    try {
      var j = await getJSON(OSRM + from.lon + ',' + from.lat + ';' + to.lon + ',' + to.lat + '?overview=false&steps=true', 20000);
      var r = j.routes && j.routes[0]; if (!r) return null;
      var steps = [];
      r.legs.forEach(function (l) { l.steps.forEach(function (s) {
        steps.push({ type: s.maneuver.type, mod: s.maneuver.modifier || '', name: s.name || '', dist: Math.round(s.distance), at: { lat: s.maneuver.location[1], lon: s.maneuver.location[0] }, exit: s.maneuver.exit });
      }); });
      return { distance: Math.round(r.distance), duration: Math.round(r.duration), steps: steps };
    } catch (e) { return null; }
  }

  /* Own phrases (OSRM text is English only). */
  var P = {
    en: { left: 'turn left', right: 'turn right', 'slight left': 'bear left', 'slight right': 'bear right', 'sharp left': 'turn sharply left', 'sharp right': 'turn sharply right', straight: 'continue straight', uturn: 'make a U-turn',
          depart: 'Start walking', arrive: 'You have arrived at your destination', onto: ' onto ', on: ' on ', roundabout: 'At the roundabout, take exit {n}', then: 'then', in: 'In {d} metres, ', m: 'metres', head: 'Head' },
    fr: { left: 'tournez à gauche', right: 'tournez à droite', 'slight left': 'serrez légèrement à gauche', 'slight right': 'serrez légèrement à droite', 'sharp left': 'tournez franchement à gauche', 'sharp right': 'tournez franchement à droite', straight: 'continuez tout droit', uturn: 'faites demi-tour',
          depart: 'Commencez à marcher', arrive: 'Vous êtes arrivé à destination', onto: ' sur ', on: ' sur ', roundabout: 'Au rond-point, prenez la sortie {n}', then: 'puis', in: 'Dans {d} mètres, ', m: 'mètres', head: 'Dirigez-vous' },
    ar: { left: 'انعطف يساراً', right: 'انعطف يميناً', 'slight left': 'مل قليلاً إلى اليسار', 'slight right': 'مل قليلاً إلى اليمين', 'sharp left': 'انعطف بحدة إلى اليسار', 'sharp right': 'انعطف بحدة إلى اليمين', straight: 'تابع مستقيماً', uturn: 'استدر للخلف',
          depart: 'ابدأ المشي', arrive: 'لقد وصلت إلى وجهتك', onto: ' إلى ', on: ' في ', roundabout: 'عند الدوار، خذ المخرج {n}', then: 'ثم', in: 'بعد {d} متراً، ', m: 'متراً', head: 'توجه' }
  };
  /* phrase(step[, metres]) → "In 120 metres, turn left onto X." (metres = distance until that manoeuvre) */
  function phrase(step, d) {
    var L = P[dl(S.get('lang'))] || P.en, nm = step.name ? (L.onto + step.name) : '', txt;
    if (step.type === 'arrive') txt = L.arrive;
    else if (step.type === 'depart') txt = L.depart + (step.name ? L.on + step.name : '');
    else if (/roundabout|rotary/.test(step.type)) txt = L.roundabout.replace('{n}', step.exit || '');
    else txt = (L[step.mod] || L.straight) + nm;
    if (d) return L.in.replace('{d}', d) + txt.charAt(0).toLowerCase() + txt.slice(1) + '.';
    return txt.charAt(0).toUpperCase() + txt.slice(1) + '.';
  }

  /* Guidance session: speaks the next instruction when you get within ~25 m of the manoeuvre; re-routes if you drift away. */
  var g = null;
  function stopGuidance() { if (g && g.watch != null) navigator.geolocation.clearWatch(g.watch); g = null; B.setRt('guiding', false); }
  function startGuidance(rt, dest, say) {
    stopGuidance();
    g = { rt: rt, dest: dest, i: 0, min: 1e9, say: say, watch: null, off: 0, lastAcc: 0, rerouting: false };
    B.setRt('guiding', true);
    g.watch = navigator.geolocation.watchPosition(function (p) { onFix(p.coords); }, function () { /* keep last */ }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    return g;
  }
  async function onFix(c) {
    if (!g) return;
    var me = { lat: c.latitude, lon: c.longitude }, acc = Math.round(c.accuracy); g.me = me;
    if (acc > 60 && Date.now() - g.lastAcc > 30000) { g.lastAcc = Date.now(); g.say(B.t('gps_poor', { n: acc })); }
    var step = g.rt.steps[Math.min(g.i + 1, g.rt.steps.length - 1)], d = dist(me, step.at);
    if (d < 25 || (step.type === 'arrive' && d < 20)) {      // reached the next manoeuvre
      g.i = Math.min(g.i + 1, g.rt.steps.length - 1); g.min = 1e9; g.off = 0;
      var cur = g.rt.steps[g.i], nxt = g.rt.steps[g.i + 1];
      if (cur.type === 'arrive') { g.say(phrase(cur)); stopGuidance(); return; }
      g.say(phrase(cur) + (nxt ? ' ' + phrase(nxt, cur.dist) : ''));
      return;
    }
    if (d < g.min) { g.min = d; g.off = 0; } else if (d > g.min + 60) { g.off++; }
    if (g.off >= 3 && !g.rerouting) {      // walking away from the manoeuvre: recalculate from here
      g.rerouting = true; g.say(B.t('g_reroute'));
      var nr = await route(me, g.dest);
      if (g) { if (nr) { g.rt = nr; g.i = 0; g.min = 1e9; g.off = 0; g.say(phrase(nr.steps[1] ? nr.steps[1] : nr.steps[0], nr.steps[0].dist)); } else g.say(B.t('g_route_fail')); g.rerouting = false; }
    }
  }
  function current() { return g ? { me: g.me, step: g.rt.steps[Math.min(g.i + 1, g.rt.steps.length - 1)], rt: g.rt, i: g.i } : null; }

  B.geo = { position: position, reverse: reverse, search: search, route: route, dist: dist, phrase: phrase, startGuidance: startGuidance, stopGuidance: stopGuidance, current: current, active: function () { return !!g; } };
})();
