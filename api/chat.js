/* POST /api/chat { text, lang, history?: [{role, text}] } → { reply }.  Used for open questions in the Talk screen. */
'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.guard(req, res, 'POST')) return;
  try {
    const c = L.cfg(), body = await L.readJson(req), text = L.cleanText(body.text), lang = L.langOf(body.lang);
    if (!text) return L.send(res, 400, { error: 'text_missing' });
    if (!L.hasAI()) return L.send(res, 503, { error: 'not_configured' });
    const hist = Array.isArray(body.history) ? body.history.slice(-6).map(h => (h.role === 'user' ? 'Person: ' : 'BASIRA: ') + L.cleanText(h.text)).join('\n') : '';
    const out = await L.llm({
      system: 'You are BASIRA, a voice companion for blind and low-vision people. Your reply is read aloud: answer in at most 60 words, plainly, in ' + L.LANG_NAMES[lang] + '. No markdown or emoji. You cannot see the person\'s surroundings unless they take a photo, and you cannot give medical, legal or safety guarantees: say so when relevant and suggest a trusted person or professional.',
      content: [{ type: 'text', text: (hist ? hist + '\n' : '') + 'Person: ' + text }], maxTokens: 300
    });
    L.send(res, 200, { reply: out });
  } catch (e) { L.fail(res, e); }
};
