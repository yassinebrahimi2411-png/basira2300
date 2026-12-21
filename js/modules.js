/* BASIRA — modules.js
 * 1) Phrases for the Talk shortcut tiles.
 * 2) Local command understanding (NLU) + dialogue state machine + wake-word loop.
 * 3) Views: home, read, see, talk, access, go, identify.
 * No network calls anywhere in this file.
 */
(function () {
  'use strict';
  var B = window.BASIRA, S = B.state, t = B.t;

  /* ─────────────────────────── helpers ─────────────────────────── */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function main() { return document.getElementById('main'); }
  function say(text, opts) { return B.speech.speak(text, opts); }
  function C() { return B.pick(CONTENT); }
  function title(key) { return '<h1 id="viewTitle" tabindex="-1">' + esc(t(key)) + '</h1>'; }
  function icon(name, cls) {
    return '<img class="ic ' + (cls || '') + '" data-icon="' + name + '" src="' + B.icons.path(name) + '" alt="" width="512" height="360" loading="lazy">';
  }
  function sw(key, labelKey, descKey, iconName) {
    var on = key === 'large' ? S.get('scale') >= 1.3 : !!S.get(key);
    return '<div class="row">' + (iconName ? icon(iconName, 'ic-sm') : '') +
      '<div class="row-text"><div class="row-t" id="lbl-' + key + '">' + esc(t(labelKey)) + '</div><div class="row-d">' + esc(t(descKey)) + '</div></div>' +
      '<button type="button" class="switch" role="switch" aria-checked="' + on + '" aria-labelledby="lbl-' + key + '" data-act="toggle" data-key="' + key + '">' +
      '<span class="knob" aria-hidden="true"></span><span class="sw-text">' + esc(on ? t('on') : t('off')) + '</span></button></div>';
  }
  function syncSwitches() {
    document.querySelectorAll('.switch[data-key]').forEach(function (b) {
      var k = b.dataset.key, on = k === 'large' ? S.get('scale') >= 1.3 : !!S.get(k);
      b.setAttribute('aria-checked', on);
      b.querySelector('.sw-text').textContent = on ? t('on') : t('off');
    });
  }

  /* ─────────────────────────── phrases for the Talk shortcut tiles (BASIRA contains no sample or simulated data) ─────────────────────────── */
  var CONTENT = {
    en: { quick: ['Repeat that', 'Speak slower', 'Speak faster', 'Change language', 'Describe my surroundings', 'Goodbye BASIRA'] },
    fr: { quick: ['Répète', 'Plus lentement', 'Plus vite', 'Changer de langue', 'Décris ce qui m’entoure', 'Au revoir BASIRA'] },
    ar: { quick: ['أعد ما قلت', 'تكلم أبطأ', 'تكلم أسرع', 'غيّر اللغة', 'صف لي ما حولي', 'مع السلامة يا بصيرة'] },
    arq: { quick: ['عاود', 'بشوية', 'أسرع', 'بدّل اللغة', 'وصف لي واش حوالي', 'بسلامة يا بصيرة'] }
  };
  CONTENT.tzm = Object.assign({}, CONTENT.fr);

  var HELLOS = [
    { lang: 'ar', text: 'مرحباً يا بصيرة' }, { lang: 'arq', text: 'السلام يا بصيرة، واش راك؟' }, { lang: 'tzm', text: 'ⴰⵣⵓⵍ ⴱⴰⵙⵉⵔⴰ' },
    { lang: 'fr', text: 'Salut BASIRA' }, { lang: 'en', text: 'Hey BASIRA' }
  ];

  /* ─────────────────────────── NLU (local rules) ─────────────────────────── */
  function norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[ً-ٰٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  function compile(list) { return list.map(norm); }
  function hit(text, kws) {
    for (var i = 0; i < kws.length; i++) {
      var k = kws[i];
      if (/^[a-z ]+$/.test(k) && k.length <= 5) { if (new RegExp('(^| )' + k + '( |$)').test(text)) return true; }
      else if (text.indexOf(k) >= 0) return true;
    }
    return false;
  }
  var K = {
    goodbye: compile(['goodbye', 'bye bye', 'au revoir', 'a bientot', 'مع السلامة', 'بالسلامة', 'بسلامة', 'وداعا']),
    repeat: compile(['repeat', 'say that again', 'repete', 'repeter', 'encore une fois', 'اعد', 'أعد', 'عاود', 'كرر', 'اعادة']),
    slower: compile(['slower', 'slow down', 'more slowly', 'plus lentement', 'moins vite', 'doucement', 'ابطا', 'أبطأ', 'ببطء', 'بشوية', 'اقل سرعة']),
    faster: compile(['faster', 'speed up', 'plus vite', 'accelere', 'اسرع', 'أسرع', 'بسرعة']),
    lang: compile(['change language', 'switch language', 'changer de langue', 'changer la langue', 'غير اللغة', 'غيّر اللغة', 'تغيير اللغة', 'بدل اللغة', 'بدّل اللغة']),
    back: compile(['go back', 'back', 'retour', 'revenir', 'رجوع', 'ارجع', 'ارجعني', 'عود']),
    stop: compile(['stop', 'arrete', 'silence', 'توقف', 'اسكت', 'وقف', 'كفى']),
    read: compile(['read', 'lis', 'lire', 'اقرا', 'اقرأ', 'قرا']),
    see: compile(['describe', 'surroundings', 'decris', 'autour', 'صف', 'وصف', 'حولي', 'حوالي']),
    go: compile(['guide', 'navigate', 'direction', 'guide moi', 'دلني', 'دلّني', 'طريق']),
    identify: compile(['banknote', 'money', 'billet', 'identify', 'identifier', 'تعرف', 'فلوس', 'ورقة نقدية']),
    access: compile(['settings', 'contrast', 'parametres', 'reglages', 'اعدادات', 'سهل', 'تباين']),
    talk: compile(['talk', 'chat', 'parle', 'تحدث', 'هدر']),
    home: compile(['home', 'accueil', 'الرئيسية', 'الصفحة الرئيسية']),
    time: compile(['what time', 'time is it', 'the time', 'what day', 'what date', 'quelle heure', 'quel jour', 'quelle date', 'كم الساعة', 'الساعة كم', 'شحال الساعة', 'ما التاريخ', 'اي يوم', 'أي يوم', 'التاريخ']),
    battery: compile(['battery', 'batterie', 'بطارية', 'البطارية']),
    weather: compile(['weather', 'meteo', 'forecast', 'الطقس', 'طقس', 'الجو', 'كيفاش الجو']),
    prayer: compile(['prayer', 'prayers', 'adhan', 'azan', 'priere', 'prieres', 'salat', 'الصلاة', 'مواقيت', 'الاذان', 'الأذان', 'اذان']),
    emergency: compile(['emergency', 'urgence', 'au secours', 'help me', 'طوارئ', 'الطوارئ', 'نجدة', 'اسعاف', 'إسعاف', 'ساعدوني']),
    nearby: compile(['near me', 'nearby', 'nearest', 'closest', 'pres de moi', 'plus proche', 'le plus proche', 'قريب مني', 'القريب', 'اقرب', 'أقرب', 'بالقرب']),
    hello: compile(['hello', 'hey', 'hi', 'salut', 'bonjour', 'bonsoir', 'مرحبا', 'سلام', 'اهلا', 'ازول', 'ⴰⵣⵓⵍ', 'واش راك'])
  };
  var LANGNAMES = [
    ['fr', compile(['francais', 'french', 'فرنسية', 'فرنسيه', 'فرانسي'])], ['en', compile(['english', 'anglais', 'انجليزية', 'انجليزيه', 'انقليزية'])],
    ['arq', compile(['darija', 'algerian', 'دارجة', 'الدارجه', 'جزائرية', 'جزايرية'])], ['tzm', compile(['tamazight', 'amazigh', 'berbere', 'ⵜⴰⵎⴰⵣⵉⵖⵜ', 'امازيغية', 'امازيغيه', 'تمازيغت'])],
    ['ar', compile(['arabic', 'arabe', 'عربية', 'العربيه', 'فصحى'])]
  ];
  var WAKE_RE = /(basira|bassira|basera|basiraa|بصيره|ⴱⴰⵙⵉⵔⴰ)/;

  function isWake(text) { return WAKE_RE.test(norm(text)); }
  function stripWake(text) {
    var n = norm(text), m = n.match(WAKE_RE);
    return m ? n.slice(m.index + m[0].length).trim() : text;
  }
  function detectLang(text) {
    var n = norm(text), ui = S.get('lang');
    if (/[ⴰ-⵿]/.test(text)) return 'tzm';
    if (/[؀-ۿ]/.test(text)) {
      if (/(واش|راك|راني|كاش|بزاف|علاش|نبغي|دير|عاود|بشويه|وقف|هدر|حوالي|دروك)/.test(n)) return 'arq';
      return ui === 'arq' ? 'arq' : 'ar';
    }
    if (/(^| )(salut|bonjour|bonsoir|lis|lire|decris|repete|plus|vite|lentement|arrete|langue|billet|au revoir|merci|parle|moi)( |$)/.test(n)) return 'fr';
    if (/(^| )(hey|hello|hi|read|describe|repeat|slower|faster|stop|language|goodbye|banknote|thanks|talk|surroundings)( |$)/.test(n)) return 'en';
    return (ui === 'fr' || ui === 'en') ? ui : 'en';
  }
  var NK = [['pharmacy', ['pharmacy', 'pharmacie', 'صيدلية', 'صيدليه']], ['mosque', ['mosque', 'mosquee', 'مسجد', 'جامع']], ['bakery', ['bakery', 'boulangerie', 'مخبزة', 'مخبز', 'فرن']],
            ['bus', ['bus stop', 'arret de bus', 'arret', 'موقف حافلة', 'موقف']], ['hospital', ['hospital', 'hopital', 'clinic', 'clinique', 'مستشفى', 'عيادة', 'طبيب'] ]];
  function NEARKIND(n) { for (var i = 0; i < NK.length; i++) if (hit(n, compile(NK[i][1]))) return NK[i][0]; return null; }
  function parse(text) {
    var n = norm(text);
    if (hit(n, K.goodbye)) return { type: 'goodbye' };
    if (hit(n, K.repeat)) return { type: 'repeat' };
    if (hit(n, K.slower)) return { type: 'slower' };
    if (hit(n, K.faster)) return { type: 'faster' };
    if (hit(n, K.lang)) return { type: 'lang', n: n };
    if (n.split(' ').length <= 4 && hit(n, K.stop)) return { type: 'stop' };
    if (hit(n, K.back)) return { type: 'back' };
    if (hit(n, K.emergency)) return { type: 'info', what: 'emergency' };
    if (hit(n, K.time)) return { type: 'info', what: 'time' };
    if (hit(n, K.battery)) return { type: 'info', what: 'battery' };
    if (hit(n, K.weather)) return { type: 'info', what: 'weather' };
    if (hit(n, K.prayer)) return { type: 'info', what: 'prayer' };
    if (hit(n, K.nearby) || (n.split(' ').length <= 4 && NEARKIND(n))) return { type: 'info', what: 'nearby', kind: NEARKIND(n) };
    var navs = ['read', 'see', 'go', 'identify', 'access', 'talk', 'home'];
    if (n.split(' ').length <= 6) for (var i = 0; i < navs.length; i++) if (hit(n, K[navs[i]])) return { type: 'nav', target: navs[i] };   // short commands only: a long sentence is a question, not a menu command
    if (hit(n, K.hello) || isWake(text)) return { type: 'greet' };
    return { type: 'unknown' };
  }
  function respond(intent, lang) {
    var T = function (k, v) { return t(k, v, lang); };
    switch (intent.type) {
      case 'greet': return { text: T('r_greet'), lang: lang };
      case 'repeat': return B.rt.lastSpoken ? { text: B.rt.lastSpoken, lang: B.rt.lastSpokenLang || lang } : { text: T('r_none_repeat'), lang: lang };
      case 'slower': { var r1 = S.get('rate'); if (r1 <= 0.5) return { text: T('r_slower_min'), lang: lang }; S.set('rate', Math.round((r1 - 0.2) * 10) / 10); return { text: T('r_slower'), lang: lang }; }
      case 'faster': { var r2 = S.get('rate'); if (r2 >= 1.6) return { text: T('r_faster_max'), lang: lang }; S.set('rate', Math.round((r2 + 0.2) * 10) / 10); return { text: T('r_faster'), lang: lang }; }
      case 'stop': B.speech.cancel(); return { text: T('r_stop'), lang: lang };
      case 'goodbye': return { text: T('r_goodbye'), lang: lang };
      case 'lang': {
        var target = null;
        LANGNAMES.forEach(function (p) { if (!target && hit(intent.n, p[1])) target = p[0]; });
        if (!target) { var order = B.langOrder; target = order[(order.indexOf(S.get('lang')) + 1) % order.length]; }
        S.set('lang', target);
        return { text: t('r_lang', null, target), lang: target };
      }
      case 'info': return { text: '', lang: lang, compute: function () { return intent.what === 'nearby' ? B.info.nearby(intent.kind) : B.info[intent.what](); } };
      case 'back': return { text: T('going_back'), lang: lang, after: function () { B.nav.back(true); } };
      case 'nav': return { text: T('r_nav', { x: T(intent.target) }), lang: lang, after: function () { B.nav.jump(intent.target); } };
      default: return { text: S.get('offline') ? T('r_unknown_off') : T('r_unknown'), lang: lang };
    }
  }

  /* ─────────────────────────── dialogue state machine ─────────────────────────── */
  var EARS = { WAKE_DETECTED: 'wake', LISTENING: 'listen', CONTINUE: 'done', GOODBYE: 'bye' };
  var chat = [];          // {who:'you'|'bot', text, lang}
  var idleTimer = null, hfToken = 0;

  function setDialog(s) { B.setRt('dialog', s); if (EARS[s]) B.speech.earcon(EARS[s]); }
  function armIdle() { clearTimeout(idleTimer); idleTimer = setTimeout(function () { if (B.rt.dialog === 'CONTINUE') setDialog('STANDBY'); }, 12000); }
  function addMsg(who, text, lang) {
    chat.push({ who: who, text: text, lang: lang });
    var ol = $('#chat'); if (ol) { ol.insertAdjacentHTML('beforeend', msgHtml(chat[chat.length - 1])); ol.lastElementChild.scrollIntoView({ block: 'nearest' }); }
  }
  function msgHtml(m) {
    var meta = B.langs[m.lang] || B.langs.en;
    return '<li class="msg ' + m.who + '"><span class="who">' + esc(m.who === 'you' ? t('you') : t('basira_who')) + '</span>' +
      '<span class="bubble" lang="' + meta.html + '" dir="' + meta.dir + '">' + esc(m.text) + '</span></li>';
  }

  var dialog = {
    /* Process one utterance (typed or recognised). Returns true if the user said goodbye. */
    handle: async function (text) {
      text = (text || '').trim(); if (!text) return false;
      clearTimeout(idleTimer);
      var lang = detectLang(text);
      addMsg('you', text, lang);
      setDialog('UNDERSTANDING'); await wait(300);
      var intent = parse(text);
      setDialog('PROCESSING'); await wait(400);
      var res = respond(intent, lang);
      if (intent.type === 'unknown' && B.api && B.api.enabled()) {   // open question → cloud AI (only when the user turned Cloud AI on)
        var reply = await B.api.chat(text, lang);
        if (reply) res = { text: reply, lang: lang };
      }
      if (res.compute) { try { res = { text: await res.compute(), lang: lang }; } catch (e) { res = { text: t('i_net_fail', null, lang), lang: lang }; } }
      addMsg('bot', res.text, res.lang);
      setDialog('SPEAKING');
      await say(res.text, { lang: res.lang });
      if (res.after) res.after();
      if (intent.type === 'goodbye') { setDialog('GOODBYE'); await wait(1200); setDialog('STANDBY'); return true; }
      setDialog('CONTINUE'); armIdle();
      return false;
    },
    /* Listen for one utterance by voice; falls back to typing. */
    micTurn: async function () {
      clearTimeout(idleTimer);
      B.speech.cancel();
      setDialog('LISTENING');
      var r = await B.speech.listenOnce();
      if (r.text) return dialog.handle(r.text);
      if (r.error === 'unsupported' || r.error === 'denied') {
        B.speech.earcon('err');
        var msg = t('r_nomic'); addMsg('bot', msg, S.get('lang')); await say(msg);
        var inp = $('#chatIn'); if (inp) inp.focus();
        setDialog('CONTINUE'); armIdle(); return false;
      }
      var m2 = t('r_nospeech'); addMsg('bot', m2, S.get('lang')); await say(m2);
      setDialog('CONTINUE'); armIdle(); return false;
    },
    /* "Hey BASIRA" detected (really or simulated). rest = any command spoken right after the wake word. */
    wake: async function (rest) {
      B.speech.cancel();
      setDialog('WAKE_DETECTED');
      if (rest && norm(rest)) return dialog.handle(rest);
      var y = t('r_yes'); addMsg('bot', y, S.get('lang')); await say(y);
      return dialog.micTurn();
    }
  };
  B.dialog = dialog;

  /* Hands-free loop: listens only while the toggle is ON, for the wake word. */
  async function hfLoop(tok) {
    setDialog('STANDBY');
    while (tok === hfToken && S.get('handsfree')) {
      if (B.rt.dialog !== 'STANDBY' || B.rt.speaking) { await wait(500); continue; }
      var r = await B.speech.listenOnce();
      if (tok !== hfToken) return;
      if (r.error === 'unsupported' || r.error === 'denied') {
        B.bus.emit('hf-unavailable', r.error);
        var m = t('r_nomic'); addMsg('bot', m, S.get('lang')); say(m);
        return;   // use the "Simulate Hey BASIRA" button instead
      }
      if (r.text && isWake(r.text)) { await dialog.wake(stripWake(r.text)); while (tok === hfToken && S.get('handsfree') && B.rt.dialog === 'CONTINUE') { var f = await B.speech.listenOnce(); if (f.text) { var bye = await dialog.handle(f.text); if (bye) break; } else { setDialog('STANDBY'); break; } } }
      else await wait(250);
    }
  }
  B.bus.on('state:handsfree', function (on) {
    hfToken++;
    B.speech.stopListening();
    if (on) { hfLoop(hfToken); } else { setDialog('STANDBY'); }
  });
  B.hf = { start: function () { hfToken++; hfLoop(hfToken); } };

  /* ─────────────────────────── exports for screens.js ─────────────────────────── */

  B.content = CONTENT;
  B.HELLOS = HELLOS;
  B.chatApi = {
    html: function () {
      if (!chat.length) chat.push({ who: 'bot', text: t('r_greet'), lang: S.get('lang') });
      return chat.map(msgHtml).join('');
    }
  };
  B.esc = esc;
})();
