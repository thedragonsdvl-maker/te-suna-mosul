import { DurableObject } from 'cloudflare:workers';
import { alertFor, MAX_TURNS, MODEL, check, danger, opening, parse, request as ask } from './santa.js';

const json = (status, error) => Response.json({ error }, { status });

// Cate un contor pentru voce si pentru AI, ca limitele zilnice sa fie exacte.
export class Quota extends DurableObject {
  async take(max) {
    const day = new Date().toISOString().slice(0, 10);
    const saved = await this.ctx.storage.get('quota');
    const used = saved?.day === day ? saved.used : 0;
    if (used >= max) return false;
    await this.ctx.storage.put('quota', { day, used: used + 1 });
    return true;
  }
}

const visitor = request => request.headers.get('CF-Connecting-IP') ?? 'local';

async function chat(request, env) {
  if (Number(request.headers.get('Content-Length')) > 16000) return json(413, 'Text prea lung');
  let body;
  try { body = check(await request.json()); } catch { return json(400, 'JSON invalid'); }
  if (!body) return json(400, 'Conversație invalidă');
  if (danger(body.talk.at(-1).text)) return lines(async send => { send({ say: alertFor(body.kid) }); send({ wish: '', alert: true, last: true }); });
  const { success } = await env.CHAT_PER_VISITOR.limit({ key: visitor(request) });
  if (!success || !await env.QUOTA.getByName('chat').take(Number(env.LIMIT_CHAT_DAY) || 600)) return json(429, 'Moșul are prea multe apeluri acum');
  const input = ask(body.kid, body.talk), full = body.talk.length >= MAX_TURNS * 2;
  return lines(async send => {
    // Se reincearca doar daca Mosul nu a inceput inca sa vorbeasca.
    for (let i = 0, said = ''; i < 2 && !said; i++) {
      let out;
      try {
        const raw = await read(env, input, part => {
          if (said) return true;
          said = opening(part);
          if (said) send({ say: said });
          return !!said;
        });
        out = parse(raw, body.kid);
      } catch (e) { console.error('AI', e.name, e.message.slice(0, 80)); }
      if (!out) { if (said) send({ wish: '', alert: false, last: full }); continue; }
      const rest = out.reply.startsWith(said) ? out.reply.slice(said.length).trim() : '';
      if (!said || rest || out.alert) send({ say: out.alert ? out.reply : rest });
      send({ wish: out.wish, alert: out.alert, last: out.alert || out.bye || full });
      return;
    }
  });
}

// Raspuns trimis pe bucati: cate un JSON pe linie.
function lines(work) {
  const { readable, writable } = new TransformStream(), out = writable.getWriter(), enc = new TextEncoder();
  const send = o => { out.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => {}); };
  work(send).catch(e => console.error('AI', e.message)).finally(() => out.close().catch(() => {}));
  return new Response(readable, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// Citeste textul AI pe masura ce apare: 4 secunde pentru prima propozitie, 10 pentru tot.
async function read(env, input, onText) {
  let reader, raw = '', buf = '', timer;
  const start = Date.now();
  const soon = (p, end) => Promise.race([p, new Promise((_, no) => { timer = setTimeout(no, Math.max(0, start + end - Date.now()), Error('prea lent')); })]).finally(() => clearTimeout(timer));
  let end = 4000;
  try {
    reader = (await soon(env.AI.run(MODEL, input), end)).pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { done, value } = await soon(reader.read(), end);
      if (done) return raw;
      buf += value;
      const rows = buf.split('\n'); buf = rows.pop();
      for (const row of rows) if (row.startsWith('data: {')) {
        const d = JSON.parse(row.slice(6));
        raw += d.choices?.[0]?.delta?.content ?? '';
      }
      if (onText(raw)) end = 10000;
    }
  } catch (e) { reader?.cancel().catch(() => {}); throw e; }
}

async function tts(request, env) {
  if (Number(request.headers.get('Content-Length')) > 5000) return json(413, 'Text prea lung');
  let text;
  try { ({ text } = await request.json()); } catch { return json(400, 'JSON invalid'); }
  if (typeof text !== 'string' || !text.trim() || text.length > 600) return json(400, 'Text invalid');
  if (!env.FISH_API_KEY) return json(503, 'Lipsește cheia FISH_API_KEY');

  const { success } = await env.PER_VISITOR.limit({ key: visitor(request) });
  if (!success || !await env.QUOTA.getByName('site').take(Number(env.LIMIT_DAY) || 300)) return json(429, 'Moșul are prea multe apeluri acum');

  const r = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    // Atentie: un nume de model gresit este taxat ca s3-pro.
    headers: { Authorization: `Bearer ${env.FISH_API_KEY}`, 'Content-Type': 'application/json', model: 's3-pro-free' },
    body: JSON.stringify({ text, reference_id: env.FISH_VOICE_ID, format: 'mp3', latency: 'balanced' }),
  });
  if (!r.ok) { console.error('Fish Audio HTTP', r.status); return json(502, `Fish Audio a răspuns cu eroarea ${r.status}`); }
  return new Response(r.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const { pathname, host } = new URL(request.url), route = { '/api/tts': tts, '/api/chat': chat }[pathname];
    if (request.method !== 'POST' || !route) return json(404, 'Nu există');
    const origin = request.headers.get('Origin');
    if (origin && URL.parse(origin)?.host !== host) return json(403, 'Origine nepermisă');
    try { return await route(request, env); } catch (e) { console.error(e.name, e.message); return json(502, 'Serviciul nu este disponibil acum'); }
  },
};
