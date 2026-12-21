/* BASIRA backend — shared helpers (no dependencies, Node >= 18 global fetch).
 * Privacy: request bodies (photos, speech, text) are never logged or stored.
 * Secrets come only from environment variables (see .env.example). */
'use strict';

const LANG_NAMES = {
  ar: 'Modern Standard Arabic', arq: 'Algerian Arabic (Darija) written in Arabic script',
  fr: 'French', en: 'English', tzm: 'French'   // no reliable Tamazight generation yet: answer in French
};
const MAX_IMAGE_B64 = 6 * 1024 * 1024;       // ~4.5 MB of JPEG
const MAX_TEXT = 2000;
const hits = new Map();                      // best-effort per-instance rate limit

function cfg() {
  return {
    anthropicKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    elevenKey: process.env.ELEVENLABS_API_KEY || '',
    elevenVoice: process.env.ELEVENLABS_VOICE_ID || '',
    asrUpstream: process.env.ASR_UPSTREAM_URL || '',
    openaiKey: process.env.OPENAI_API_KEY || '',
    geminiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    allowed: (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
    perMinute: parseInt(process.env.RATE_LIMIT_PER_MINUTE || '30', 10)
  };
}

function send(res, status, body, headers) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  Object.keys(headers || {}).forEach(k => res.setHeader(k, headers[k]));
  if (Buffer.isBuffer(body)) { res.end(body); return; }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

/* Same-origin only unless ALLOWED_ORIGINS lists others. Returns true if the request may continue. */
function guard(req, res, method) {
  const c = cfg();
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') { send(res, 204, Buffer.alloc(0)); return false; }
  if (req.method !== method) { send(res, 405, { error: 'method_not_allowed' }, { Allow: method }); return false; }
  const origin = req.headers.origin;
  if (origin) {
    let host = ''; try { host = new URL(origin).host; } catch (e) { /* invalid */ }
    const ok = host === req.headers.host || c.allowed.includes(origin);
    if (!ok) { send(res, 403, { error: 'origin_not_allowed' }); return false; }
    res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').split(',')[0].trim();
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  if (arr.length > c.perMinute) { send(res, 429, { error: 'rate_limited' }, { 'Retry-After': '30' }); return false; }
  return true;
}

async function readRaw(req, limit) {
  const chunks = []; let size = 0;
  for await (const ch of req) { size += ch.length; if (size > limit) { const e = new Error('too_large'); e.code = 413; throw e; } chunks.push(ch); }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;   // Vercel may pre-parse
  const raw = await readRaw(req, 8 * 1024 * 1024);
  try { return JSON.parse(raw.toString('utf8') || '{}'); } catch (e) { const er = new Error('bad_json'); er.code = 400; throw er; }
}
function cleanText(s) { return String(s == null ? '' : s).replace(/\u0000/g, '').trim().slice(0, MAX_TEXT); }
function langOf(l) { return LANG_NAMES[l] ? l : 'en'; }
function checkImage(b64) {
  if (typeof b64 !== 'string' || !b64.length) return 'image_missing';
  if (b64.length > MAX_IMAGE_B64) return 'image_too_large';
  if (!b64.startsWith('/9j/')) return 'image_must_be_jpeg';       // JPEG magic bytes in base64
  return null;
}

async function claude({ system, content, maxTokens }) {
  const c = cfg();
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': c.anthropicKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: c.model, max_tokens: maxTokens || 600, system, messages: [{ role: 'user', content }] })
  });
  if (!r.ok) { const e = new Error('upstream_' + r.status); e.code = 502; throw e; }
  const j = await r.json();
  return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
}
/* Google Gemini (free tier available). Same content shape as claude(): [{type:'image',source:{data}}|{type:'text',text}] */
async function geminiCall({ system, parts, maxTokens }) {
  const c = cfg();
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(c.geminiModel) + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': c.geminiKey },
    body: JSON.stringify({
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: [{ role: 'user', parts }],
      generationConfig: { maxOutputTokens: maxTokens || 600, thinkingConfig: { thinkingBudget: 0 } }
    })
  });
  if (!r.ok) { const e = new Error('upstream_' + r.status); e.code = 502; throw e; }
  const j = await r.json();
  const cand = (j.candidates || [])[0];
  return ((cand && cand.content && cand.content.parts) || []).map(p => p.text || '').join('\n').trim();
}
function gemini({ system, content, maxTokens }) {
  const parts = content.map(b => b.type === 'image' ? { inlineData: { mimeType: b.source.media_type || 'image/jpeg', data: b.source.data } } : { text: b.text });
  return geminiCall({ system, parts, maxTokens });
}
/* Whichever AI provider is configured (Anthropic first, then Gemini). */
function hasAI() { const c = cfg(); return !!(c.anthropicKey || c.geminiKey); }
function llm(args) { return cfg().anthropicKey ? claude(args) : gemini(args); }
function extractJson(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch (e) { return null; }
}
function fail(res, e) {
  const code = e && e.code && Number.isInteger(e.code) ? e.code : 500;
  send(res, code, { error: (e && e.message && /^[a-z_0-9]+$/.test(e.message)) ? e.message : 'server_error' });
}

module.exports = { LANG_NAMES, cfg, send, guard, readRaw, readJson, cleanText, langOf, checkImage, claude, gemini, geminiCall, hasAI, llm, extractJson, fail };
