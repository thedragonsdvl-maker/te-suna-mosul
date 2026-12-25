const $ = id => document.getElementById(id);
const nums = ['zero','unu','doi','trei','patru','cinci','șase','șapte','opt','nouă','zece','unsprezece','doisprezece','treisprezece','paisprezece','cincisprezece','șaisprezece','șaptesprezece','optsprezece','nouăsprezece'];
for (const [i, z] of ['douăzeci', 'treizeci', 'patruzeci'].entries()) for (let u = 0; u < (i < 2 ? 10 : 1); u++) nums.push(u ? `${z} și ${nums[u]}` : z);
const years = (n, text = n) => text + (n < 20 ? ' ani' : ' de ani');
const words = s => s.replace(/\d+/g, n => nums[n] ?? n);
const clean = s => words(s.trim().replace(/[\[\]<>]/g, '').replace(/[.!?]+$/, ''));
let child, call, req, blinkTimer, ctx, pass = sessionStorage.getItem('pass') ?? '', known = null, shown = '';

// Portretul Mosului in timpul apelului.
const Motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  gsap.set('#mouth', { scaleY: .12, transformOrigin: '50% 20%' });
  const mouthTo = gsap.quickTo('#mouth', 'scaleY', { duration: .08 });
  let waves, bob;
  return {
    view(el) { gsap.from(el.children, reduced ? { opacity: 0, duration: .15 } : { y: 22, opacity: 0, stagger: .06, duration: .4, ease: 'power3.out', clearProps: 'transform,opacity' }); },
    mood(m) {
      waves?.kill(); bob?.kill(); gsap.set('.wave', { opacity: 0, scale: 1 }); gsap.to('#head', { rotation: 0, y: 0, duration: .3 }); mouthTo(.12);
      if (reduced || m === 'off') return;
      if (m !== 'speak') waves = gsap.fromTo('.wave', { scale: 1.12, opacity: .7, transformOrigin: '50% 50%' }, { scale: 1.45, opacity: 0, duration: 2.1, ease: 'sine.out', stagger: { each: .7, repeat: -1 } });
      gsap.set('#head', { transformOrigin: '50% 85%' });
      bob = m === 'listen' ? gsap.to('#head', { rotation: 6, duration: .8, ease: 'power2.out' })
        : gsap.fromTo('#head', { rotation: -2, y: 0 }, { rotation: 2.5, y: -4, duration: .9, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    },
    blinkNow() { if (!reduced) gsap.fromTo('.eyes', { scaleY: 1, transformOrigin: '50% 50%' }, { scaleY: .1, duration: .09, repeat: 1, yoyo: true }); },
    mouth: v => mouthTo(gsap.utils.clamp(.12, 1, v)),
  };
})();

const api = (path, body, more) => fetch('api/' + path, { method: 'POST', ...more, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + encodeURIComponent(pass) }, body: JSON.stringify(body ?? {}) });

// Intrarea cu parola; se uita cand inchizi fila.
$('login').onsubmit = e => { e.preventDefault(); pass = $('pass').value; $('wrong').textContent = ''; ctx ??= new AudioContext(); refresh(true); };
$('out').onclick = () => { sessionStorage.removeItem('pass'); location.reload(); };
async function refresh(first) {
  if (!pass || call?.on) return;
  let all;
  try {
    const r = await api('list');
    if (!r.ok) {
      const why = (await r.json().catch(() => ({}))).error ?? 'Serverul nu răspunde';
      if (first) { $('wrong').textContent = why + '.'; if (r.status === 401) { pass = ''; sessionStorage.removeItem('pass'); } } else $('info').textContent = why + '.';
      return;
    }
    all = await r.json();
  } catch { (first ? $('wrong') : $('info')).textContent = 'Nu am legătură cu serverul. Încerc din nou.'; return; }
  if (first) { sessionStorage.setItem('pass', pass); $('pass').value = ''; $('login').hidden = true; $('inbox').hidden = false; bell(); }
  all.sort((a, b) => a.at - b.at);
  const fresh = known ? all.filter(r => !known.has(r.id)) : [];
  known = new Set(all.map(r => r.id));
  $('info').textContent = all.length ? '' : 'Nicio cerere acum. Lasă pagina deschisă, te anunț când vine una.';
  document.title = (all.length ? `(${all.length}) ` : '') + 'Pagina Moșului';
  if (JSON.stringify(all) !== shown) { shown = JSON.stringify(all); $('cards').replaceChildren(...all.map(card)); }
  if (fresh.length) announce(fresh.at(-1));
}
// Un worker nu este incetinit de Chrome cand fila sta in fundal.
new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 5000)']))).onmessage = () => { if (!$('inbox').hidden) refresh(); };
if (pass) refresh(true);

function bell() { $('bell').hidden = !('Notification' in window) || Notification.permission === 'granted'; if (window.Notification?.permission === 'denied') $('bell').textContent = 'Notificările sunt blocate în Chrome'; }
$('bell').onclick = async () => { await Notification.requestPermission(); bell(); };
function announce(r) {
  // Fara sunet cat e deschis un apel: s-ar auzi la telefon.
  if (ctx && !$('phone').open) for (const t of [0, .25]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = t ? 660 : 880; g.gain.value = .08;
    o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .2);
  }
  if (window.Notification?.permission !== 'granted') return;
  const n = new Notification('Cerere nouă de apel', { body: `${r.name}, ${years(r.age)}`, requireInteraction: true, silent: true, tag: r.id });
  n.onclick = () => { window.focus(); n.close(); };
}
const el = (tag, text, cls) => { const x = document.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; return x; };
function card(r) {
  const li = el('li'), info = el('div'), row = el('div', '', 'row'), go = el('a', 'Sună', 'btn green big'), del = el('button', 'Șterge', 'btn line');
  info.append(el('h2', `${r.name}, ${years(r.age)}`), el('p', r.phone, 'phone'), el('p', 'De spus: ' + r.praise), el('p', 'Îi place: ' + r.likes),
    el('p', 'Cerut la ' + new Date(r.at).toLocaleString('ro-RO', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), 'small'));
  go.href = 'tel:' + r.phone; go.onclick = () => dial(r);
  del.onclick = () => { if (confirm(`Ștergi cererea pentru ${r.name}?`)) drop(r); };
  row.append(go, del); li.append(info, row); return li;
}
async function drop(r) {
  try { const x = await api('delete', { id: r.id }); if (!x.ok) throw 0; } catch { $('info').textContent = 'Cererea nu s-a șters. Încearcă din nou.'; return; }
  refresh();
}

function show(id) {
  ['dial', 'call', 'done'].forEach(x => $(x).hidden = x !== id);
  $('phone').dataset.view = id;
  if (!$('phone').open) { $('phone').showModal(); blinkTimer = setInterval(Motion.blinkNow, 3400); }
  Motion.view($(id));
}
function hang() { child.live = false; clearInterval(blinkTimer); Motion.mood('off'); $('phone').close(); }
// Linkul tel: deschide Phone Link; aici se pregateste vocea Mosului.
function dial(r) {
  req = r;
  child = { name: clean(r.name), age: nums[r.age], years: years(r.age, nums[r.age]), grown: r.age >= 18, praise: clean(r.praise), likes: clean(r.likes), live: true };
  child.lines = lines(child); voices.clear(); ctx ??= new AudioContext(); ctx.resume();
  $('who').textContent = `${r.name}, ${years(r.age)}`; $('number').textContent = $('smsto').textContent = r.phone; $('tel').href = 'tel:' + r.phone;
  $('about').textContent = `${r.praise}. Îi place: ${r.likes}.`;
  const me = child; prepare(me.lines, () => me.live); show('dial'); $('yes').focus();
}
$('no').onclick = $('keep').onclick = hang;
$('again').onclick = () => { hang(); drop(req); };
$('yes').onclick = async () => {
  $('warn').textContent = ''; show('call'); const c = call = { on: true, wishes: [], stop: [] };
  $('state').textContent = 'Permite microfonul'; $('line').textContent = '';
  const problem = await askMic(); if (problem && c.on) $('warn').textContent = problem;
  if (c.on) run(c);
};
$('end').onclick = () => finish(call);
$('phone').addEventListener('cancel', e => { e.preventDefault(); if (call?.on) finish(call); else if ($('done').hidden) hang(); });
async function copy(b, text) {
  const was = b.dataset.text ??= b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copiat'; } catch { b.textContent = 'Nu s-a putut copia'; }
  setTimeout(() => b.textContent = was, 1800);
}
$('copy').onclick = e => copy(e.currentTarget, $('sms').value);
$('copynum').onclick = $('copynum2').onclick = e => copy(e.currentTarget, req.phone);
// Fara diacritice: un SMS cu diacritice incape doar 70 de caractere.
const sms = wishes => `Ho, ho, ho! Mos Craciun a vorbit cu ${req.name}. ${wishes.length ? 'Ce si-a dorit: ' + wishes.join(', ') + '.' : 'Nu a spus o dorinta anume.'} Craciun fericit!`.normalize('NFD').replace(/\p{M}/gu, '');
function finish(c) {
  if (!c.on) return;
  c.on = false; child.live = false; c.stop.forEach(f => f()); speechSynthesis.cancel(); Motion.mood('off');
  $('sms').value = sms(c.wishes);
  $('tell').hidden = !c.alert;
  $('tell').textContent = (child.grown ? 'Persoana a spus ceva grav. Vorbește cu ea chiar acum, tu personal.' : 'Copilul a spus ceva grav. Nu scrie asta în SMS. Dacă e vorba de cineva din casă, nu anunța acea persoană; cere sfatul la 116 111 (Telefonul Copilului) sau, în România, la 119.') + ' În pericol imediat, sună la 112.';
  show('done'); $('copy').focus();
}
const wait = (c, ms) => new Promise(r => { const t = setTimeout(r, ms); c.stop.push(() => { clearTimeout(t); r(); }); });

// Gura urmareste volumul real al vocii.
function lipSync(audio) {
  const an = ctx.createAnalyser(), src = ctx.createMediaElementSource(audio); an.fftSize = 512;
  src.connect(an).connect(ctx.destination);
  const d = new Uint8Array(an.fftSize);
  const tick = () => { an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; Motion.mouth(Math.sqrt(s / d.length) / 22); };
  gsap.ticker.add(tick);
  return () => { gsap.ticker.remove(tick); src.disconnect(); an.disconnect(); Motion.mouth(0); };
}
// Replicile se cer din timp, ca Mosul sa raspunda fara pauze lungi.
const voices = new Map();
function voice(text) {
  if (!voices.has(text)) {
    const p = api('tts', { text })
      .then(async r => {
        if (!r.ok) throw Error((await r.json()).error);
        // Gata de la primul sunet; restul se descarca in timp ce Mosul vorbeste.
        const v = { chunks: [], over: false }, reader = r.body.getReader();
        const pull = async () => { const { done, value } = await reader.read(); if (done) v.over = true; else v.chunks.push(value); };
        await pull();
        if (v.over) throw Error('Voce goală');
        v.all = (async () => { try { while (!v.over) await pull(); } catch { v.over = true; voices.delete(text); } })();
        return v;
      });
    p.then(() => { p.ready = true; }, () => voices.delete(text));
    voices.set(text, p);
  }
  return voices.get(text);
}
const LIVE = window.MediaSource?.isTypeSupported('audio/mpeg');
async function source(v) {
  if (!LIVE || v.over) { await v.all; return URL.createObjectURL(new Blob(v.chunks, { type: 'audio/mpeg' })); }
  const ms = new MediaSource();
  ms.onsourceopen = async () => {
    try {
      const sb = ms.addSourceBuffer('audio/mpeg');
      for (let i = 0; ms.readyState === 'open';) {
        if (i < v.chunks.length) { const ok = new Promise((y, n) => { sb.onupdateend = y; sb.onerror = n; }); sb.appendBuffer(v.chunks[i++]); await ok; }
        else if (v.over) return ms.endOfStream();
        else await new Promise(r => setTimeout(r, 30));
      }
    } catch { if (ms.readyState === 'open') ms.endOfStream('decode'); }
  };
  return URL.createObjectURL(ms);
}
const lines = k => {
  const news = `Spiridușii mi-au spus că ai ${k.years} și că ${k.praise}. Bravo! Sunt foarte mândru de tine. Ce ți-ai dori de Crăciun?`;
  return {
    hello: `Ho, ho, ho! Bună, ${k.name}! Sunt Moș Crăciun și te sun tocmai de la Polul Nord. Ce mai faci?`,
    glad: `Mă bucur tare mult că vorbim! ${news}`,
    sad: `Îmi pare rău să aud asta. Îți trimit o îmbrățișare mare și caldă! ${news}`,
    wish: 'Ce dorință frumoasă! Am notat-o în cartea mea cea mare. Mai este ceva ce ți-ai dori?',
    noWish: 'Nu-i nimic, te mai poți gândi. Îți vine în minte vreo dorință?',
    play: `Am înțeles! Nu pot promite totul, dar spiridușii vor citi lista cu mare grijă. Am auzit că îți place să te joci cu ${k.likes}. Cu cine te joci cel mai mult?`,
    pause: 'Stai puțin, mă gândesc.',
    quiet: `Cred că nu te mai aud bine, ${k.name}. Mă cheamă renii la sanie. Ai grijă de cei dragi. Crăciun fericit! Ho, ho, ho!`,
    bye: `Ce frumos! Acum mă cheamă renii, trebuie să pregătim sania. Ai grijă de cei dragi, ${k.name}. Crăciun fericit! Ho, ho, ho!`,
  };
};
// Salutul si replica de asteptare sunt mereu aceleasi, deci pot fi cerute inainte sa raspunda copilul.
async function prepare(l, on) { try { for (const k of ['hello', 'pause']) { if (!on()) return; await voice(l[k]); } } catch {} }
// before: ce s-a spus deja din aceeasi replica, ca textul sa nu dispara intre bucati.
async function speak(c, text, before = '') {
  if (!c.on) return;
  $('say').hidden = true;
  if (!before) { $('state').textContent = 'Moșul se gândește…'; $('line').textContent = ''; }
  let sound;
  try {
    sound = await source(await voice(text));
  } catch (e) { if (c.on) $('warn').textContent = e.message + '. Folosesc vocea browserului.'; }
  if (!c.on) return;
  $('state').textContent = 'Moșul vorbește'; $('line').textContent = (before + ' ' + text).trim(); Motion.mood('speak');
  if (sound) {
    const url = sound, a = new Audio(url), quiet = lipSync(a);
    await new Promise(r => { a.onended = a.onerror = r; c.stop.push(() => { a.pause(); r(); }); a.play().catch(r); });
    quiet(); URL.revokeObjectURL(url);
  } else {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ro-RO'; u.pitch = .6;
    const flap = setInterval(() => Motion.mouth(Math.random()), 120);
    await Promise.race([new Promise(r => { u.onend = u.onerror = r; speechSynthesis.speak(u); }), wait(c, text.length * 90 + 1500)]);
    clearInterval(flap); Motion.mouth(0); speechSynthesis.cancel();
  }
}
function listen(c) {
  if (!c.on) return Promise.resolve('');
  $('state').textContent = 'Moșul te ascultă'; $('say').hidden = false; $('typed').value = ''; Motion.mood('listen');
  $('typed').placeholder = 'Ce spune copilul';
  return new Promise(res => {
    let rec, heard = '', over = false, timer;
    const box = $('typed');
    const done = t => {
      if (over) return;
      over = true; clearTimeout(timer); $('say').onsubmit = box.oninput = null;
      try { rec?.abort(); } catch {}
      res(t.trim());
    };
    const patience = ms => { clearTimeout(timer); timer = setTimeout(() => done(box.value), ms); };
    patience(25000); c.stop.push(() => done(''));
    $('say').onsubmit = e => { e.preventDefault(); if (box.value.trim()) done(box.value); };
    if (!SR) { $('warn').textContent = MIC.none; return; }
    let deaf = false;
    // Cine incepe sa scrie nu mai este intrerupt de microfon.
    box.oninput = () => { deaf = true; patience(60000); try { rec?.abort(); } catch {} };
    const start = () => {
      if (over || deaf) return;
      rec = new SR(); rec.lang = 'ro-RO'; rec.interimResults = true;
      rec.onresult = e => {
        if (over || deaf) return;
        heard = [...e.results].map(r => r[0].transcript).join(' ').trim();
        box.value = heard; patience(heard ? 1300 : 15000); // 1,3 s fara cuvinte noi: copilul a terminat
        if (heard && e.results[e.results.length - 1].isFinal) done(heard);
      };
      rec.onerror = e => {
        if (over || deaf || e.error === 'no-speech' || e.error === 'aborted') return;
        deaf = true; $('warn').textContent = MIC[e.error] ?? `Microfonul nu merge (${e.error}). Scrie răspunsul.`;
      };
      // Chrome opreste singur ascultarea dupa cateva secunde de liniste.
      rec.onend = () => { if (over || deaf) return; heard ? done(heard) : setTimeout(start, 250); };
      try { rec.start(); } catch { setTimeout(start, 500); }
    };
    start();
  });
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const blocked = 'Microfonul e blocat. Apasă pe iconița de lângă adresa site-ului și permite microfonul, sau scrie răspunsul.';
const MIC = {
  none: 'Browserul acesta nu recunoaște vocea. Deschide site-ul în Chrome sau scrie răspunsul.',
  'not-allowed': blocked,
  'service-not-allowed': 'Browserul acesta nu permite recunoașterea vocii. Deschide site-ul direct în Chrome sau scrie răspunsul.',
  'audio-capture': 'Nu găsesc niciun microfon. Conectează unul sau scrie răspunsul.',
  network: 'Recunoașterea vocii are nevoie de internet și de Chrome. Scrie răspunsul.',
  'language-not-supported': 'Browserul nu recunoaște limba română. Scrie răspunsul.',
};
// Cere microfonul la apasarea butonului, inainte sa vorbeasca Mosul.
async function askMic() {
  if (!SR || !navigator.mediaDevices) return;
  try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); }
  catch (e) { return e.name === 'NotFoundError' ? MIC['audio-capture'] : e.name === 'NotAllowedError' ? blocked : 'Microfonul e folosit de altă aplicație. Închide-o sau scrie răspunsul.'; }
}
const no = t => /^(nu|nimic|atât|gata)(?![a-zăâîșț])/i.test(t);
const sad = t => /(^|\s)(rău|trist|tristă|supărat|supărată|bolnav|bolnavă)(?=\s|[.,!?]|$)/i.test(t);
// Cere raspunsul liber; fiecare bucata ajunge la tell() imediat ce e gata.
async function think(c, talk, tell) {
  const { name, age, praise, likes } = child, stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
  c.stop.push(() => stop.abort());
  try {
    const r = await api('chat', { kid: { name, age, praise, likes }, talk }, { signal: stop.signal });
    if (!r.ok) return;
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let buf = ''; ;) {
      const { done, value } = await reader.read();
      if (done) return;
      buf += value; const rows = buf.split('\n'); buf = rows.pop();
      rows.filter(Boolean).forEach(x => tell(JSON.parse(x)));
    }
  } catch {} finally { clearTimeout(t); }
}
// Spune prima propozitie cat timp restul inca se scrie. Null inseamna ca AI-ul nu a raspuns.
async function reply(c, talk) {
  $('say').hidden = true; $('state').textContent = 'Moșul se gândește…'; $('line').textContent = ''; Motion.mood('listen');
  const parts = [], d = { wish: '', alert: false, last: false }; let over = false, bell = () => {}, begin, said = '';
  const started = new Promise(r => { begin = r; }); // prima bucata are si vocea gata, sau nu mai vine nimic
  think(c, talk, m => { if (m.say) { parts.push(m.say); voice(m.say).catch(() => {}).then(begin); } else Object.assign(d, m); bell(); }).then(() => { over = true; if (!parts.length) begin(); bell(); });
  // Daca dureaza, Mosul spune ceva in loc sa taca.
  const pause = child.lines.pause;
  if (await Promise.race([started.then(() => false), wait(c, 3000).then(() => true)]) && c.on && voices.get(pause)?.ready) { await speak(c, pause); if (c.on) { $('state').textContent = 'Moșul se gândește…'; $('line').textContent = ''; Motion.mood('listen'); } }
  while (c.on) {
    if (parts.length) { const p = parts.shift(); await speak(c, p, said); said = (said + ' ' + p).trim(); }
    else if (over) break;
    else await new Promise(r => { bell = r; });
  }
  return said ? { ...d, reply: said } : null;
}
async function run(c) {
  const l = child.lines, talk = [{ who: 'santa', text: l.hello }];
  let silent = 0;
  await speak(c, l.hello);
  while (c.on) {
    const text = (await listen(c)).slice(0, 500);
    if (!c.on) return;
    silent = text ? 0 : silent + 1;
    if (silent === 2) { await speak(c, l.quiet); return finish(c); }
    talk.push({ who: 'kid', text });
    const d = await reply(c, talk);
    if (!c.on) return;
    if (!d) { if (talk.length === 2) return script(c, text); await speak(c, l.quiet); return finish(c); }
    if (d.wish && !c.wishes.some(w => w.toLowerCase().includes(d.wish.toLowerCase()))) c.wishes.push(d.wish);
    c.alert ||= d.alert; talk.push({ who: 'santa', text: d.reply });
    if (d.last) return finish(c);
  }
}
// Rezerva fara AI: aceleasi intrebari, in aceeasi ordine.
async function script(c, first) {
  const l = child.lines;
  await speak(c, sad(first) ? l.sad : l.glad);
  let w = await listen(c), ok = w && !no(w); if (ok) c.wishes.push(w);
  await speak(c, ok ? l.wish : l.noWish);
  w = await listen(c); if (w && !no(w)) c.wishes.push(w);
  await speak(c, l.play);
  await listen(c);
  await speak(c, l.bye);
  finish(c);
}
