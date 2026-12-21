'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.guard(req, res, 'GET')) return;
  const c = L.cfg();
  L.send(res, 200, { ok: true, features: { ai: !!(c.anthropicKey || c.geminiKey), tts: !!(c.elevenKey && c.elevenVoice), asr: !!(c.asrUpstream || c.openaiKey || c.geminiKey) } });
};
