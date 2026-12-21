/* POST /api/vision  { task: read|describe|identify|ask, lang, image: <base64 JPEG>, kind?, question? }
 * Returns { spoken, ...structured }. The reply is written to be SPOKEN to a blind user: short, honest, hazards first. */
'use strict';
const L = require('./_lib');

const COMMON = [
  'You are BASIRA, an assistive companion for blind and low-vision people. Your answer will be read aloud by a speech engine.',
  'Be concise, concrete and honest. Say what you can see, and clearly separate what you are sure of from what you are guessing.',
  'Never claim something is safe (crossing a street, stairs, hot, medicine dose, fraud-free money). If unsure, say you are unsure.',
  'Mention hazards first (steps, vehicles, obstacles, wet floor, sharp objects). Use left / ahead / right and approximate distance in steps or metres.',
  'No markdown, no lists with symbols, no emoji.'
].join(' ');

function prompt(task, lang, kind, question) {
  const reply = `Write every spoken sentence in ${L.LANG_NAMES[lang]}.`;
  if (task === 'read') return {
    system: COMMON + ' Task: transcribe ALL readable text in the image exactly, in reading order, in its original language and script. Do not translate or summarise. If there is no readable text, output exactly NO_TEXT. If some words are unclear, write [unclear] in their place.',
    text: 'Transcribe the text in this image.', max: 900
  };
  if (task === 'describe') return {
    system: COMMON + ' ' + reply + ' Task: describe the scene for navigation and awareness. Reply with ONLY a JSON object: {"spoken": string (max 90 words, hazards first), "detected": [{"name": string, "position": "left|ahead|right", "distance": "close|near|far"}], "inferred": [string], "uncertain": [string]}. "detected" = clearly visible things; "inferred" = reasonable guesses from context; "uncertain" = what you cannot tell.',
    text: 'Describe this scene.', max: 700
  };
  if (task === 'identify' && kind === 'money') return {
    system: COMMON + ' Task: count the Algerian dinar (DZD) banknotes and coins visible in the image. Valid banknotes: 200, 500, 1000, 2000 DA (a 100 DA note is old). Valid coins: 1, 2, 5, 10, 20, 50, 100 DA. Read the printed number or the coin face; do not guess from colour alone. Reply with ONLY a JSON object: {"items": [{"value": number, "type": "note|coin", "count": number, "sure": boolean}], "unclear": number}. "unclear" = how many notes or coins you see but cannot identify. If there is no money, return {"items": [], "unclear": 0}. Do not add a total and do not write sentences.',
    text: 'Count the money in this image.', max: 400
  };
  if (task === 'identify') {
    const what = kind === 'money' ? 'an Algerian dinar banknote or coin: give the denomination if you can read it, otherwise say you cannot tell. Never guess an amount.'
      : kind === 'med' ? 'a medicine box or blister: give the name, strength and expiry date ONLY if clearly readable. Always add that the person must confirm the medicine and dose with a pharmacist.'
      : 'a product: give its name, brand and any clearly readable expiry date or key info.';
    return {
      system: COMMON + ' ' + reply + ' Task: identify ' + what + ' Reply with ONLY a JSON object: {"spoken": string (max 60 words), "certainty": "high|medium|low", "name": string}.',
      text: 'Identify the item in this image.', max: 400
    };
  }
  return {
    system: COMMON + ' ' + reply + ' Task: answer the person\'s question about this image in at most 60 words. If the image does not show the answer, say you cannot tell from this photo and suggest taking another photo or asking someone they trust.',
    text: 'Question: ' + question, max: 400
  };
}

/* The total is computed HERE from the items the model read, never by the model, and only valid dinar values are accepted. */
const VALID = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
const W = {
  en: { none: 'I cannot see any banknote or coin in this photo.', see: 'I can see', note: ['banknote', 'banknotes'], coin: ['coin', 'coins'], of: 'of', dinars: 'dinars', total: 'Total', unclear: n => `I could not make out ${n} more ${n === 1 ? 'item' : 'items'}, so the total may be higher.`, and: 'and' },
  fr: { none: 'Je ne vois aucun billet ni aucune pièce sur cette photo.', see: 'Je vois', note: ['billet', 'billets'], coin: ['pièce', 'pièces'], of: 'de', dinars: 'dinars', total: 'Total', unclear: n => `Je n’ai pas pu identifier ${n} ${n === 1 ? 'élément' : 'éléments'} de plus, le total peut donc être plus élevé.`, and: 'et' },
  ar: { none: 'لا أرى أي ورقة نقدية أو قطعة معدنية في هذه الصورة.', see: 'أرى', note: ['ورقة نقدية', 'أوراق نقدية'], coin: ['قطعة معدنية', 'قطع معدنية'], of: 'من فئة', dinars: 'دينار', total: 'المجموع', unclear: n => `لم أستطع تمييز ${n} إضافية، لذلك قد يكون المجموع أكبر.`, and: 'و' }
};
function moneyReply(j, lang) {
  const w = W[lang === 'arq' ? 'ar' : lang === 'tzm' ? 'fr' : lang] || W.en;
  let unclear = Math.max(0, parseInt(j && j.unclear, 10) || 0), allSure = true, total = 0;
  const parts = [];
  for (const it of (j && Array.isArray(j.items) ? j.items : []).slice(0, 30)) {
    const v = Number(it.value), n = Math.min(50, Math.max(0, parseInt(it.count, 10) || 0));
    if (!VALID.includes(v) || !n) { unclear += n || 1; continue; }
    if (it.sure === false) allSure = false;
    total += v * n;
    const kind = it.type === 'coin' ? w.coin : w.note;
    parts.push(`${n} ${n === 1 ? kind[0] : kind[1]} ${w.of} ${v} ${w.dinars}`);
  }
  if (!parts.length) return { spoken: unclear ? w.unclear(unclear) : w.none, certainty: 'low', total: 0 };
  const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' ' + w.and + ' ' + parts[parts.length - 1] : parts[0];
  let spoken = `${w.see} ${list}. ${w.total}: ${total} ${w.dinars}.`;
  if (unclear) spoken += ' ' + w.unclear(unclear);
  return { spoken, certainty: unclear ? 'low' : allSure ? 'medium' : 'low', total, items: parts.length };
}

module.exports = async (req, res) => {
  if (!L.guard(req, res, 'POST')) return;
  try {
    const c = L.cfg(), body = await L.readJson(req);
    const task = ['read', 'describe', 'identify', 'ask'].includes(body.task) ? body.task : null;
    if (!task) return L.send(res, 400, { error: 'bad_task' });
    const lang = L.langOf(body.lang), bad = L.checkImage(body.image);
    if (bad) return L.send(res, 400, { error: bad });
    if (task === 'ask' && !L.cleanText(body.question)) return L.send(res, 400, { error: 'question_missing' });
    if (!L.hasAI()) return L.send(res, 503, { error: 'not_configured' });
    const p = prompt(task, lang, body.kind, L.cleanText(body.question));
    const out = await L.llm({
      system: p.system, maxTokens: p.max,
      content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: body.image } }, { type: 'text', text: p.text }]
    });
    if (task === 'read') return L.send(res, 200, out.trim() === 'NO_TEXT' ? { text: '', spoken: '' } : { text: out, spoken: out });
    if (task === 'ask') return L.send(res, 200, { spoken: out });
    const j = L.extractJson(out);
    if (task === 'identify' && body.kind === 'money') return L.send(res, 200, moneyReply(j, lang));
    return L.send(res, 200, j && j.spoken ? j : { spoken: out });
  } catch (e) { L.fail(res, e); }
};
