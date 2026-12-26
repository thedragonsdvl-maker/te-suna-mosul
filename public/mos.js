const $ = id => document.getElementById(id);
const nums = ['zero','unu','doi','trei','patru','cinci','șase','șapte','opt','nouă','zece','unsprezece','doisprezece','treisprezece','paisprezece','cincisprezece','șaisprezece','șaptesprezece','optsprezece','nouăsprezece'];
for (const [i, z] of ['douăzeci', 'treizeci', 'patruzeci'].entries()) for (let u = 0; u < (i < 2 ? 10 : 1); u++) nums.push(u ? `${z} și ${nums[u]}` : z);
const years = (n, text = n) => text + (n < 20 ? ' ani' : ' de ani');
const words = s => s.replace(/\d+/g, n => nums[n] ?? n);
const clean = s => words(s.trim().replace(/[\[\]<>]/g, '').replace(/[.!?]+$/, ''));
let child, team, call, req, blinkTimer, ctx, pass = sessionStorage.getItem('pass') ?? '', known = null, shown = '';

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
  const n = new Notification('Cerere nouă de apel', { body: who(r), requireInteraction: true, silent: true, tag: r.id });
  n.onclick = () => { window.focus(); n.close(); };
}
const el = (tag, text, cls) => { const x = document.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; return x; };
// Cererile vechi au un singur copil, scris direct pe cerere.
const kidsOf = r => r.kids ?? [r];
const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' și ' + a.at(-1);
const who = r => and(kidsOf(r).map(k => `${k.name}, ${years(k.age)}`));
function card(r) {
  const li = el('li'), info = el('div'), row = el('div', '', 'row'), go = el('a', 'Sună', 'btn green big'), del = el('button', 'Șterge', 'btn line');
  for (const k of kidsOf(r)) info.append(el('h2', `${k.name}, ${years(k.age)}`), el('p', 'De spus: ' + k.praise), el('p', 'Îi place: ' + k.likes));
  info.append(el('p', r.phone, 'phone'), el('p', 'Cerut la ' + new Date(r.at).toLocaleString('ro-RO', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), 'small'));
  go.href = 'tel:' + r.phone; go.onclick = () => dial(r);
  del.onclick = () => { if (confirm(`Ștergi cererea pentru ${who(r)}?`)) drop(r); };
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
function hang() { team.live = false; clearInterval(blinkTimer); Motion.mood('off'); $('phone').close(); }
// Linkul tel: deschide Phone Link; aici se pregateste vocea Mosului.
function dial(r) {
  req = r;
  team = kidsOf(r).map(k => ({ name: clean(k.name), age: nums[k.age], years: years(k.age, nums[k.age]), grown: k.age >= 18, praise: clean(k.praise), likes: clean(k.likes), wishes: [] }));
  team.live = true; team.forEach((k, i) => { k.lines = lines(k, i, team); }); child = team[0];
  voices.clear(); ctx ??= new AudioContext(); ctx.resume();
  $('who').textContent = who(r); $('number').textContent = $('smsto').textContent = r.phone; $('tel').href = 'tel:' + r.phone;
  $('about').textContent = kidsOf(r).map(k => `${k.name}: ${k.praise}. Îi place: ${k.likes}.`).join(' ');
  const me = team; prepare(me, () => me.live); show('dial'); $('yes').focus();
}
$('no').onclick = $('keep').onclick = hang;
$('again').onclick = () => { hang(); drop(req); };
$('yes').onclick = async () => {
  $('warn').textContent = ''; show('call'); const c = call = { on: true, stop: [] }; $('wrap').disabled = false;
  $('state').textContent = 'Permite microfonul'; $('line').textContent = '';
  const problem = await askMic(); if (problem && c.on) $('warn').textContent = problem;
  if (c.on) run(c);
};
$('end').onclick = () => finish(call);
// Mosul termina propozitia, apoi isi ia ramas-bun si inchide.
$('wrap').onclick = () => { call.wrap = true; $('wrap').disabled = true; call.hush?.(); };
$('phone').addEventListener('cancel', e => { e.preventDefault(); if (call?.on) finish(call); else if ($('done').hidden) hang(); });
async function copy(b, text) {
  const was = b.dataset.text ??= b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copiat'; } catch { b.textContent = 'Nu s-a putut copia'; }
  setTimeout(() => b.textContent = was, 1800);
}
$('copy').onclick = e => copy(e.currentTarget, $('sms').value);
$('copynum').onclick = $('copynum2').onclick = e => copy(e.currentTarget, req.phone);
// Fara diacritice: un SMS cu diacritice incape doar 70 de caractere.
const sms = () => {
  const all = team.map(k => k.wishes.length ? `${k.name} si-a dorit: ${k.wishes.join(', ')}.` : `${k.name} nu a spus o dorinta anume.`).join(' ');
  return `Ho, ho, ho! Mos Craciun a vorbit cu ${and(team.map(k => k.name))}. ${all} Craciun fericit!`.normalize('NFD').replace(/\p{M}/gu, '');
};
function finish(c) {
  if (!c.on) return;
  c.on = false; team.live = false; c.stop.forEach(f => f()); speechSynthesis.cancel(); Motion.mood('off');
  $('sms').value = sms();
  $('tell').hidden = !c.alert;
  $('tell').textContent = (child.grown ? 'Persoana a spus ceva grav. Vorbește cu ea chiar acum, tu personal.' : 'Copilul a spus ceva grav. Nu scrie asta în SMS. Dacă e vorba de cineva din casă, nu anunța acea persoană; cere sfatul la 116 111 (Telefonul Copilului) sau, în România, la 119.') + ' În pericol imediat, sună la 112.';
  show('done'); $('copy').focus();
}
const wait = (c, ms) => new Promise(r => { const t = setTimeout(r, ms); c.stop.push(() => { clearTimeout(t); r(); }); });

// Telefonul taie sunetele joase si distorsioneaza vocea prea tare: mai incet, mai putin bas, consoane mai clare.
let phoneIn, volume;
function phoneVoice() {
  if (phoneIn) return phoneIn;
  const f = (type, frequency, gain = 0, Q = .8) => new BiquadFilterNode(ctx, { type, frequency, gain, Q });
  volume = new GainNode(ctx); setVolume();
  const chain = [f('highpass', 150, 0, .7), f('lowshelf', 350, -4), f('peaking', 2600, 8), f('highshelf', 4500, 3), volume, ctx.destination];
  chain.reduce((a, b) => a.connect(b)); return phoneIn = chain[0];
}
const setVolume = () => { if (volume) volume.gain.value = 10 ** ((-8 + +$('vol').value) / 20); };
$('vol').value = localStorage.getItem('vol') ?? 0;
$('vol').oninput = () => { localStorage.setItem('vol', $('vol').value); setVolume(); };
// Gura urmareste volumul real al vocii.
function lipSync(audio) {
  const an = ctx.createAnalyser(), src = ctx.createMediaElementSource(audio); an.fftSize = 512;
  src.connect(an).connect(phoneVoice());
  const d = new Uint8Array(an.fftSize);
  const tick = () => { an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; Motion.mouth(Math.sqrt(s / d.length) / 22); };
  gsap.ticker.add(tick);
  return () => { gsap.ticker.remove(tick); src.disconnect(); an.disconnect(); Motion.mouth(0); };
}
// Replicile se cer din timp, ca Mosul sa raspunda fara pauze lungi.
const voices = new Map();
function voice(text, fine = false) {
  if (!voices.has(text)) {
    const p = api('tts', { text, fine })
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
const lines = (k, i, all) => {
  const next = all[i + 1]?.name, names = and(all.map(x => x.name)), many = all.length > 1;
  const age = k.grown ? `Știu că ai ${k.years}, dar pentru mine tot copil rămâi!` : `Știu că ai ${k.years}. Ce repede crești!`;
  const news = `Spiridușii mi-au spus că ${k.praise}. Bravo! Sunt foarte mândru de tine. Ce ți-ai dori de Crăciun?`;
  return {
    hello: i ? `Ho, ho, ho! Bună, ${k.name}! Aici e Moș Crăciun. ${age} Ce mai faci?`
      : many ? `Ho, ho, ho! Bună, ${names}! Sunt Moș Crăciun și vă sun tocmai de la Polul Nord. Vreau să vorbesc cu fiecare, pe rând. ${k.name}, încep cu tine! ${age} Ce mai faci?`
      : `Ho, ho, ho! Bună, ${k.name}! Sunt Moș Crăciun și te sun tocmai de la Polul Nord. ${age} Ce mai faci?`,
    glad: `Mă bucur tare mult că vorbim! ${news}`,
    sad: `Îmi pare rău să aud asta. Îți trimit o îmbrățișare mare și caldă! ${news}`,
    wish: 'Ce dorință frumoasă! Am notat-o în cartea mea cea mare. Mai este ceva ce ți-ai dori?',
    noWish: 'Nu-i nimic, te mai poți gândi. Îți vine în minte vreo dorință?',
    play: `Am înțeles! Nu pot promite totul, dar spiridușii vor citi lista cu mare grijă. Am auzit că îți place să te joci cu ${k.likes}. Cu cine te joci cel mai mult?`,
    pause: 'Stai puțin, mă gândesc.',
    quiet: `Cred că nu te mai aud bine, ${k.name}.`,
    next: `Mi-a plăcut mult să vorbim, ${k.name}! Acum vreau să vorbesc și cu ${next}. Dă-i telefonul, te rog!`,
    bye: many ? `Vai, mă cheamă renii! Trebuie să pregătim sania. Mi-a plăcut mult să vorbim, ${names}. Aveți grijă de cei dragi. Crăciun fericit! Ho, ho, ho!`
      : `Vai, mă cheamă renii! Trebuie să pregătim sania. Mi-a plăcut mult să vorbim, ${k.name}. Ai grijă de cei dragi. Crăciun fericit! Ho, ho, ho!`,
  };
};
// Salutul trebuie sa fie gata repede; celelalte au timp pentru modul mai bun.
// Replicile fixe se cer din timp: salutul, asteptarea, trecerea la urmatorul copil si ramas-bunul.
async function prepare(all, on) {
  const l = all.map(k => k.lines), list = [l[0].hello, l[0].pause, ...l.slice(1).flatMap((x, i) => [l[i].next, x.hello]), l[0].bye];
  try { for (const x of list) { if (!on()) return; await voice(x, x !== list[0]); } } catch {}
}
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
    patience(25000); c.stop.push(() => done('')); c.hush = () => done('');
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
    const r = await api('chat', { kid: { name, age, praise, likes }, talk, max: turns(), wished: child.wishes.length > 0 }, { signal: stop.signal });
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
// Fiecare copil are timpul lui; la final Mosul isi ia mereu ramas-bun.
const turns = () => [8, 6, 5][team.length - 1];
async function run(c) {
  for (const k of team) {
    child = k;
    await converse(c);
    if (!c.on) return;
    if (c.alert) return finish(c); // dupa un semnal grav nu mai urmeaza replici vesele
    if (c.wrap || k === team.at(-1)) break;
    await speak(c, k.lines.next);
    if (c.on) { $('state').textContent = 'Se dă telefonul mai departe'; Motion.mood('listen'); }
    await wait(c, 4000);
  }
  await speak(c, team[0].lines.bye);
  finish(c);
}
// „o bicicletă”, apoi „o bicicletă roșie”: ramane doar varianta mai exacta.
const addWish = w => {
  if (!w) return;
  const has = (a, b) => a.toLowerCase().includes(b.toLowerCase());
  if (child.wishes.some(x => has(x, w))) return;
  child.wishes = [...child.wishes.filter(x => !has(w, x)), w];
};
async function converse(c) {
  const l = child.lines, talk = [{ who: 'santa', text: l.hello }];
  let silent = 0;
  await speak(c, l.hello);
  while (c.on && !c.wrap) {
    const text = (await listen(c)).slice(0, 500);
    if (!c.on || c.wrap) return;
    silent = text ? 0 : silent + 1;
    if (silent === 2) return speak(c, l.quiet);
    talk.push({ who: 'kid', text });
    const d = await reply(c, talk);
    if (!c.on) return;
    if (!d) return talk.length === 2 ? script(c, text) : undefined;
    addWish(d.wish);
    c.alert ||= d.alert; talk.push({ who: 'santa', text: d.reply });
    if (d.last) return;
  }
}
// Rezerva fara AI: aceleasi intrebari, in aceeasi ordine.
async function script(c, first) {
  const l = child.lines, go = () => c.on && !c.wrap;
  if (go()) await speak(c, sad(first) ? l.sad : l.glad);
  let w = go() ? await listen(c) : ''; const ok = w && !no(w); if (ok) addWish(w);
  if (go()) await speak(c, ok ? l.wish : l.noWish);
  w = go() ? await listen(c) : ''; if (w && !no(w)) addWish(w);
  if (go()) await speak(c, l.play);
  if (go()) await listen(c);
}
