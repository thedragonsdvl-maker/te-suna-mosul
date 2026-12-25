import { DurableObject } from 'cloudflare:workers';
import { ALERT, MAX_TURNS, MODEL, check, danger, parse, request as ask } from './santa.js';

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
  if (danger(body.talk.at(-1).text)) return Response.json({ reply: ALERT, wish: '', alert: true, last: true });
  const { success } = await env.CHAT_PER_VISITOR.limit({ key: visitor(request) });
  if (!success || !await env.QUOTA.getByName('chat').take(Number(env.LIMIT_CHAT_DAY) || 600)) return json(429, 'Moșul are prea multe apeluri acum');
  const input = ask(body.kid, body.talk);
  let out;
  // A doua incercare acopera un raspuns blocat, un JSON gresit sau o replica respinsa de filtru.
  for (let i = 0; i < 2 && !out; i++) {
    try {
      const late = new Promise((_, no) => setTimeout(no, 8000, Error('prea lent')));
      out = parse(await Promise.race([env.AI.run(MODEL, input), late]));
    } catch (e) { console.error('AI', e.name, e.message.slice(0, 80)); }
  }
  if (!out) return json(502, 'Moșul nu poate răspunde liber acum');
  return Response.json({ ...out, last: out.alert || out.bye || body.talk.length >= MAX_TURNS * 2 }, { headers: { 'Cache-Control': 'no-store' } });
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
