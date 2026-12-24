const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
// render.yaml seteaza HOST=0.0.0.0; local ascultam doar pe acest calculator.
const PORT = Number(process.env.PORT) || 4312;
const HOST = process.env.HOST === '0.0.0.0' ? '0.0.0.0' : '127.0.0.1';
const cache = new Map();
// Citit la fiecare cerere: poti schimba cheia fara repornire.
const ENV_FILE = path.join(__dirname, '.env');
const env = () => ({ ...(fs.existsSync(ENV_FILE) ? parseEnv(fs.readFileSync(ENV_FILE, 'utf8')) : {}), ...process.env });

// Limite pentru replicile noi. Un apel are 5-7 replici.
// IP-ul poate fi falsificat, deci protectia de baza a cotei este limita zilnica.
const MAX_IP = Number(process.env.LIMIT_IP_10_MIN) || 24;
const MAX_DAY = Number(process.env.LIMIT_DAY) || 300;
const hits = new Map();
let day = '', used = 0;
function allowed(req) {
  const now = Date.now(), today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  for (const [k, v] of hits) if (now > v.until) hits.delete(k);
  const forwarded = HOST === '0.0.0.0' && req.headers['x-forwarded-for'];
  const ip = forwarded ? forwarded.split(',')[0].trim() : req.socket.remoteAddress;
  const h = hits.get(ip) ?? { n: 0, until: now + 600000 };
  if (used >= MAX_DAY || h.n >= MAX_IP) return false;
  h.n++; used++; hits.set(ip, h);
  return true;
}
const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

async function tts(req, res) {
  const origin = req.headers.origin;
  if (origin && URL.parse(origin)?.host !== req.headers.host) return json(res, 403, { error: 'Origine nepermisă' });
  let raw = '';
  for await (const part of req) {
    raw += part;
    if (raw.length > 5000) return json(res, 413, { error: 'Text prea lung' });
  }
  let text;
  try { text = JSON.parse(raw).text; } catch { return json(res, 400, { error: 'JSON invalid' }); }
  if (typeof text !== 'string' || !text.trim() || text.length > 600) return json(res, 400, { error: 'Text invalid' });
  const { FISH_API_KEY: key, FISH_VOICE_ID: voice } = env();
  if (!key) return json(res, 503, { error: 'Lipsește cheia FISH_API_KEY' });
  const id = voice + '|' + text;
  let audio = cache.get(id);
  if (!audio) {
    if (!allowed(req)) return json(res, 429, { error: 'Moșul are prea multe apeluri acum' });
    const r = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      signal: AbortSignal.timeout(30000),
      // Atentie: un nume de model gresit este taxat ca s3-pro.
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', model: 's3-pro-free' },
      body: JSON.stringify({ text, reference_id: voice, format: 'mp3', latency: 'balanced' }),
    });
    if (!r.ok) {
      console.error('Fish Audio HTTP', r.status);
      return json(res, 502, { error: `Fish Audio a răspuns cu eroarea ${r.status}` });
    }
    audio = Buffer.from(await r.arrayBuffer());
    if (cache.size >= 50) cache.delete(cache.keys().next().value);
    cache.set(id, audio);
  }
  res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' });
  res.end(audio);
}

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };
function serveFile(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = path.join(PUBLIC, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
  const type = TYPES[path.extname(file)];
  // Numai fisiere din public/, ca .env sa nu poata fi citit.
  if (!type || !file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file)) return false;
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(fs.readFileSync(file));
  return true;
}

http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/tts') return await tts(req, res);
    if (req.method === 'GET' && serveFile(req, res)) return;
    json(res, 404, { error: 'Nu există' });
  } catch (e) {
    console.error(e.name, e.message);
    if (!res.headersSent) json(res, 502, { error: 'Vocea nu este disponibilă acum' });
  }
}).listen(PORT, HOST, () => console.log(`Deschide http://localhost:${PORT}`));
