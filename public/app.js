const $ = id => document.getElementById(id);
// GitHub Pages nu poate rula server.js, deci acolo vorbeste vocea browserului.
const STATIC = location.hostname.endsWith('.github.io');
if (STATIC) $('privacy').textContent = 'Moșul folosește vocea browserului, care poate suna diferit pe fiecare dispozitiv. În Chrome, vocea copilului e transcrisă de Google. Acest demo nu salvează nimic. Folosește-l doar cu acordul părintelui.';
const nums = ['zero','unu','doi','trei','patru','cinci','șase','șapte','opt','nouă','zece','unsprezece','doisprezece'];
const words = s => s.replace(/\d+/g, n => nums[n] ?? n);
const clean = s => words(s.trim().replace(/[\[\]<>]/g, '').replace(/[.!?]+$/, ''));
for (let i = 3; i <= 12; i++) $('age').add(new Option(i + ' ani', i));
$('age').value = 6;
let child, call, ringTimer, laterTimer, blinkTimer, ctx, sending = false;

function show(id) {
  ['ringing', 'call', 'done'].forEach(x => $(x).hidden = x !== id);
  $('phone').dataset.view = id;
  if (!$('phone').open) { $('phone').showModal(); Motion.lock(true); blinkTimer = setInterval(Motion.blinkNow, 3400); }
  Motion.view($(id));
}
function hang() { child.live = false; clearInterval(ringTimer); clearInterval(blinkTimer); Motion.mood('off'); Motion.lock(false); $('phone').close(); }
function beep() {
  for (const t of [0, .25]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = t ? 660 : 880; g.gain.value = .08;
    o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .2);
  }
}
$('f').onsubmit = e => {
  e.preventDefault(); if (sending) return; sending = true;
  child = { name: clean($('name').value), age: nums[$('age').value], praise: clean($('praise').value), likes: clean($('likes').value) };
  child.lines = lines(child); voices.clear(); clearTimeout(laterTimer); $('soon').textContent = '';
  ctx ??= new AudioContext(); ctx.resume();
  Motion.send(() => { sending = false; ring(); });
};
function ring() {
  const me = child; me.live = true; prepare(me.lines, () => me.live);
  $('soon').textContent = ''; show('ringing'); beep(); ringTimer = setInterval(beep, 1800); $('yes').focus();
}
$('later').onclick = () => { hang(); $('soon').textContent = 'Moșul sună din nou peste un minut. Lasă pagina deschisă.'; laterTimer = setTimeout(ring, 60000); };
$('no').onclick = hang;
$('again').onclick = hang;
async function answer(textOnly) { clearInterval(ringTimer); $('warn').textContent = ''; show('call'); const c = call = { on: true, textOnly, wishes: [], stop: [] };
  if (!textOnly) { $('state').textContent = 'Permite microfonul'; $('line').textContent = ''; const problem = await askMic(); if (problem && c.on) $('warn').textContent = problem; }
  if (c.on) run(c);
}
$('yes').onclick = () => answer(false);
$('write').onclick = () => answer(true); // Mosul vorbeste, copilul scrie; fara microfon
$('end').onclick = () => finish(call);
$('phone').addEventListener('cancel', e => { e.preventDefault(); if (call?.on) finish(call); else hang(); });
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(call.wishes.join('\n')); $('copy').textContent = 'Copiat'; } catch { $('copy').textContent = 'Nu s-a putut copia'; }
  setTimeout(() => $('copy').textContent = 'Copiază lista', 1800);
};
function finish(c) {
  if (!c.on) return;
  c.on = false; child.live = false; c.stop.forEach(f => f()); speechSynthesis.cancel(); Motion.mood('off');
  $('wishes').replaceChildren(...(c.wishes.length ? c.wishes : ['Nicio dorință auzită.']).map(w => { const li = document.createElement('li'); li.textContent = w; return li; }));
  $('tell').hidden = !c.alert; $('copy').hidden = !c.wishes.length; show('done'); $('again').focus();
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
    const p = fetch('api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      .then(async r => { if (!r.ok) throw Error((await r.json()).error); return r.blob(); });
    p.catch(() => voices.delete(text));
    voices.set(text, p);
  }
  return voices.get(text);
}
const lines = k => {
  const news = `Spiridușii mi-au spus că ai ${k.age} ani și că ${k.praise}. Bravo! Sunt foarte mândru de tine. Ce ți-ai dori de Crăciun?`;
  return {
    hello: `Ho, ho, ho! Bună, ${k.name}! Sunt Moș Crăciun și te sun tocmai de la Polul Nord. Ce mai faci?`,
    glad: `Mă bucur tare mult că vorbim! ${news}`,
    sad: `Îmi pare rău să aud asta. Îți trimit o îmbrățișare mare și caldă! ${news}`,
    wish: 'Ce dorință frumoasă! Am notat-o în cartea mea cea mare. Mai este ceva ce ți-ai dori?',
    noWish: 'Nu-i nimic, te mai poți gândi. Îți vine în minte vreo dorință?',
    play: `Am înțeles! Nu pot promite totul, dar spiridușii vor citi lista cu mare grijă. Am auzit că îți place să te joci cu ${k.likes}. Cu cine te joci cel mai mult?`,
    quiet: `Cred că nu te mai aud bine, ${k.name}. Mă cheamă renii la sanie. Ai grijă de cei dragi. Crăciun fericit! Ho, ho, ho!`,
    bye: `Ce frumos! Acum mă cheamă renii, trebuie să pregătim sania. Ai grijă de cei dragi, ${k.name}. Crăciun fericit! Ho, ho, ho!`,
  };
};
// Salutul e mereu acelasi, deci poate fi cerut inainte sa raspunda copilul.
async function prepare(l, on) { if (STATIC) return; try { for (const k of ['hello']) { if (!on()) return; await voice(l[k]); } } catch {} }
async function speak(c, text) {
  if (!c.on) return;
  $('say').hidden = true; $('state').textContent = 'Moșul se gândește…'; $('line').textContent = '';
  let blob;
  try {
    if (!STATIC) blob = await voice(text);
  } catch (e) { if (c.on) $('warn').textContent = e.message + '. Folosesc vocea browserului.'; }
  if (!c.on) return;
  $('state').textContent = 'Moșul vorbește'; $('line').textContent = text; Motion.mood('speak');
  if (blob) {
    const url = URL.createObjectURL(blob), a = new Audio(url), quiet = lipSync(a);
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
  $('typed').placeholder = c.textOnly ? 'Scrie aici' : 'Vorbește sau scrie aici';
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
    if (c.textOnly) { box.focus(); return; }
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
        box.value = heard; patience(15000);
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
// Raspunsul liber al Mosului; null inseamna ca trecem pe scenariul fix.
async function think(c, talk) {
  $('say').hidden = true; $('state').textContent = 'Moșul se gândește…'; Motion.mood('listen');
  const { name, age, praise, likes } = child, stop = new AbortController(), t = setTimeout(() => stop.abort(), 28000);
  c.stop.push(() => stop.abort());
  try {
    const r = await fetch('api/chat', { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kid: { name, age, praise, likes }, talk }) });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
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
    const d = STATIC ? null : await think(c, talk);
    if (!c.on) return;
    if (!d) { if (talk.length === 2) return script(c, text); await speak(c, l.quiet); return finish(c); }
    if (d.wish && !c.wishes.some(w => w.toLowerCase().includes(d.wish.toLowerCase()))) c.wishes.push(d.wish);
    c.alert ||= d.alert; talk.push({ who: 'santa', text: d.reply });
    await speak(c, d.reply);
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
