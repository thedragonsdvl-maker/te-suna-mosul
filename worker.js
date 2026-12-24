import { DurableObject } from 'cloudflare:workers';

const json = (status, error) => Response.json({ error }, { status });

// Un singur contor pentru tot site-ul, ca limita zilnica sa fie exacta.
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

async function tts(request, env) {
  const origin = request.headers.get('Origin');
  if (origin && URL.parse(origin)?.host !== new URL(request.url).host) return json(403, 'Origine nepermisă');
  if (Number(request.headers.get('Content-Length')) > 5000) return json(413, 'Text prea lung');
  let text;
  try { ({ text } = await request.json()); } catch { return json(400, 'JSON invalid'); }
  if (typeof text !== 'string' || !text.trim() || text.length > 600) return json(400, 'Text invalid');
  if (!env.FISH_API_KEY) return json(503, 'Lipsește cheia FISH_API_KEY');

  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const { success } = await env.PER_VISITOR.limit({ key: ip });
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
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/api/tts') return json(404, 'Nu există');
    try { return await tts(request, env); } catch (e) { console.error(e.name, e.message); return json(502, 'Vocea nu este disponibilă acum'); }
  },
};
