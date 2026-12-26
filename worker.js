import { DurableObject } from 'cloudflare:workers';
import { alertFor, MODEL, wishQuestion, check, danger, opening, parse, request as ask } from './santa.js';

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

// Cererile de apel. Se sterg dupa apel sau, daca nu suna nimeni, dupa 48 de ore.
const KEEP = 48 * 3600e3, MAX_OPEN = 40;
export class Inbox extends DurableObject {
  async all() { return [...(await this.ctx.storage.list({ prefix: 'r:' })).values()].filter(r => r.at > Date.now() - KEEP); }
  async add(r) {
    const open = await this.all();
    if (open.some(o => o.phone === r.phone)) return 'exista';
    if (open.length >= MAX_OPEN) return 'plin';
    const id = crypto.randomUUID();
    await this.ctx.storage.put('r:' + id, { ...r, id, at: Date.now() });
    if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + KEEP);
    return 'ok';
  }
  async remove(id) { await this.ctx.storage.delete('r:' + id); }
  async alarm() {
    const all = [...(await this.ctx.storage.list({ prefix: 'r:' })).values()], old = Date.now() - KEEP;
    for (const r of all) if (r.at <= old) await this.remove(r.id);
    const left = all.filter(r => r.at > old).map(r => r.at);
    if (left.length) await this.ctx.storage.setAlarm(Math.min(...left) + KEEP);
  }
}

const visitor = request => request.headers.get('CF-Connecting-IP') ?? 'local';

// Doar mobile din Moldova si Romania, ca nimeni sa nu ceara apeluri scumpe.
function mobile(raw) {
  const n = String(raw).replace(/[\s().\-\/]/g, '').replace(/^00/, '+');
  const md = n.match(/^(?:\+373|0)([67]\d{7})$/), ro = n.match(/^(?:\+40|0)(7\d{8})$/);
  return md ? '+373' + md[1] : ro ? '+40' + ro[1] : null;
}

async function ask4call(request, env) {
  if (Number(request.headers.get('Content-Length')) > 4000) return json(413, 'Text prea lung');
  let b;
  try { b = await request.json(); } catch { return json(400, 'JSON invalid'); }
  const text = (s, n) => typeof s === 'string' && s.trim() && s.length <= n ? s.trim() : null;
  // Unu pana la trei copii, la acelasi telefon.
  const kids = (Array.isArray(b?.kids) ? b.kids : [b]).map(k => ({ name: text(k?.name, 30), age: k?.age, praise: text(k?.praise, 140), likes: text(k?.likes, 80) }));
  const r = { kids, phone: mobile(b?.phone) };
  if (!r.phone) return json(400, 'Scrie un număr de mobil din Moldova sau România, de exemplu 069 123 456');
  if (!kids.length || kids.length > 3 || !kids.every(k => k.name && k.praise && k.likes && Number.isInteger(k.age) && k.age >= 3 && k.age <= 40)) return json(400, 'Completează toate câmpurile');
  if (b.consent !== true) return json(400, 'E nevoie de acordul părintelui');
  if (!env.ADMIN_PASS) return json(503, 'Cererile nu sunt deschise încă');
  const { success } = await env.ASK_PER_VISITOR.limit({ key: visitor(request) });
  if (!success || !await env.QUOTA.getByName('cereri').take(Number(env.LIMIT_ASK_DAY) || 60)) return json(429, 'Moșul are prea multe cereri acum. Încearcă mai târziu');
  const done = await env.INBOX.getByName('toate').add(r);
  if (done === 'exista') return json(409, 'Moșul are deja o cerere pentru acest număr');
  if (done === 'plin') return json(429, 'Moșul are prea multe cereri acum. Încearcă mai târziu');
  return Response.json({ ok: true });
}
const list = async (request, env) => Response.json(await env.INBOX.getByName('toate').all(), { headers: { 'Cache-Control': 'no-store' } });
async function remove(request, env) {
  let id;
  try { ({ id } = await request.json()); } catch { return json(400, 'JSON invalid'); }
  if (typeof id !== 'string') return json(400, 'Cerere invalidă');
  await env.INBOX.getByName('toate').remove(id);
  return Response.json({ ok: true });
}

// Pagina Mosului se deschide doar cu parola. Limita incetineste ghicitul.
async function locked(request, env) {
  if (!env.ADMIN_PASS || env.ADMIN_PASS.length < 10) return json(503, 'Parola ADMIN_PASS lipsește sau are sub 10 caractere');
  if (!(await env.ADMIN_PER_VISITOR.limit({ key: visitor(request) })).success) return json(429, 'Prea multe încercări. Așteaptă un minut');
  let given = '';
  try { given = decodeURIComponent((request.headers.get('Authorization') ?? '').replace(/^Bearer /, '')); } catch {}
  const hash = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return crypto.subtle.timingSafeEqual(await hash(given), await hash(env.ADMIN_PASS)) ? null : json(401, 'Parolă greșită');
}

async function chat(request, env) {
  if (Number(request.headers.get('Content-Length')) > 16000) return json(413, 'Text prea lung');
  let body;
  try { body = check(await request.json()); } catch { return json(400, 'JSON invalid'); }
  if (!body) return json(400, 'Conversație invalidă');
  if (danger(body.talk.at(-1).text)) return lines(async send => { send({ say: alertFor(body.kid) }); send({ wish: '', alert: true, last: true }); });
  const { success } = await env.CHAT_PER_VISITOR.limit({ key: visitor(request) });
  if (!success || !await env.QUOTA.getByName('chat').take(Number(env.LIMIT_CHAT_DAY) || 600)) return json(429, 'Moșul are prea multe apeluri acum');
  const input = ask(body.kid, body.talk, body.max), full = body.talk.length >= body.max * 2;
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
      // La final nu mai pune intrebari: urmeaza ramas-bunul. La fel cand urmeaza intrebarea despre dorinte.
      const ask4 = wishQuestion(body, out), end = s => (full || out.bye || ask4) && !out.alert ? s.replace(/[^.!?]+\?+\s*/g, '').trim() : s;
      const rest = end(out.reply.startsWith(said) ? out.reply.slice(said.length).trim() : '');
      const more = [rest, ask4].filter(Boolean).join(' ');
      if (!said || more || out.alert) send({ say: out.alert ? out.reply : more || 'Ce frumos!' });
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
  let text, fine;
  try { ({ text, fine } = await request.json()); } catch { return json(400, 'JSON invalid'); }
  if (typeof text !== 'string' || !text.trim() || text.length > 600) return json(400, 'Text invalid');
  if (!env.FISH_API_KEY) return json(503, 'Lipsește cheia FISH_API_KEY');

  const { success } = await env.PER_VISITOR.limit({ key: visitor(request) });
  if (!success || !await env.QUOTA.getByName('site').take(Number(env.LIMIT_DAY) || 300)) return json(429, 'Moșul are prea multe apeluri acum');

  const r = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    // Replicile cerute din timp (fine) folosesc modul mai stabil, dar mai lent.
    // Atentie: un nume de model gresit este taxat ca s3-pro.
    headers: { Authorization: `Bearer ${env.FISH_API_KEY}`, 'Content-Type': 'application/json', model: 's3-pro-free' },
    body: JSON.stringify({ text, reference_id: env.FISH_VOICE_ID, format: 'mp3', mp3_bitrate: 192, latency: fine === true ? 'normal' : 'balanced' }),
  });
  if (!r.ok) { console.error('Fish Audio HTTP', r.status); return json(502, `Fish Audio a răspuns cu eroarea ${r.status}`); }
  return new Response(r.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const { pathname, host } = new URL(request.url), route = { '/api/request': ask4call, '/api/list': list, '/api/delete': remove, '/api/tts': tts, '/api/chat': chat }[pathname];
    if (request.method !== 'POST' || !route) return json(404, 'Nu există');
    const origin = request.headers.get('Origin');
    if (origin && URL.parse(origin)?.host !== host) return json(403, 'Origine nepermisă');
    try { return (route !== ask4call && await locked(request, env)) || await route(request, env); } catch (e) { console.error(e.name, e.message); return json(502, 'Serviciul nu este disponibil acum'); }
  },
};
