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
function answer(textOnly) { clearInterval(ringTimer); $('warn').textContent = ''; show('call'); call = { on: true, textOnly, wishes: [], stop: [] }; run(call); }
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
  $('copy').hidden = !c.wishes.length; show('done'); $('again').focus();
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
    bye: `Ce frumos! Acum mă cheamă renii, trebuie să pregătim sania. Ai grijă de cei dragi, ${k.name}. Crăciun fericit! Ho, ho, ho!`,
  };
};
// Pe rand, doar replicile probabile; se opreste la prima eroare sau la inchidere.
async function prepare(l, on) { if (STATIC) return; try { for (const k of ['hello', 'glad', 'wish', 'play', 'bye']) { if (!on()) return; await voice(l[k]); } } catch {} }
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
    let rec, over = false;
    const done = t => { if (over) return; over = true; clearTimeout(timer); $('say').onsubmit = null; try { rec?.abort(); } catch {} res(t.trim()); };
    const timer = setTimeout(() => done($('typed').value), 20000); c.stop.push(() => done(''));
    $('say').onsubmit = e => { e.preventDefault(); if ($('typed').value.trim()) done($('typed').value); };
    if (c.textOnly) { $('typed').focus(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { $('warn').textContent = 'Browserul nu recunoaște vocea. Scrie răspunsul sau folosește Chrome.'; return; }
    rec = new SR(); rec.lang = 'ro-RO'; rec.onresult = e => done(e.results[0][0].transcript);
    rec.onerror = e => { if (!over && e.error !== 'no-speech' && e.error !== 'aborted') $('warn').textContent = 'Microfonul nu merge. Scrie răspunsul.'; };
    try { rec.start(); } catch {}
  });
}
const no = t => /^(nu|nimic|atât|gata)(?![a-zăâîșț])/i.test(t);
const sad = t => /(^|\s)(rău|trist|tristă|supărat|supărată|bolnav|bolnavă)(?=\s|[.,!?]|$)/i.test(t);
async function run(c) {
  const l = child.lines;
  await speak(c, l.hello);
  await speak(c, sad(await listen(c)) ? l.sad : l.glad);
  let w = await listen(c), ok = w && !no(w); if (ok) c.wishes.push(w);
  await speak(c, ok ? l.wish : l.noWish);
  w = await listen(c); if (w && !no(w)) c.wishes.push(w);
  await speak(c, l.play);
  await listen(c);
  await speak(c, l.bye);
  finish(c);
}
