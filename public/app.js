const $ = id => document.getElementById(id);
const HOME = 'https://te-suna-mosul.thedragonsdvl.workers.dev';
for (let i = 3; i <= 40; i++) $('age').add(new Option(i + (i < 20 ? ' ani' : ' de ani'), i));
$('age').value = 6;
// Cererea ajunge la Mosul; apelul il porneste un om, din pagina mos.html.
let sending = false;
$('f').onsubmit = async e => {
  e.preventDefault(); if (sending) return;
  if (location.hostname.endsWith('.github.io')) { location.href = HOME + '/#scrisoare'; return; }
  sending = true; $('soon').className = ''; $('soon').textContent = 'Trimit scrisoarea…';
  const [name, phone, praise, likes] = ['name', 'tel', 'praise', 'likes'].map(id => $(id).value);
  try {
    const r = await fetch('api/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone, praise, likes, age: +$('age').value, consent: $('consent').checked }) });
    if (!r.ok) throw Error((await r.json().catch(() => ({}))).error);
    Motion.send(() => { sending = false; $('f').reset(); $('age').value = 6; $('soon').textContent = `Scrisoarea a ajuns la Polul Nord! Moșul va suna la ${phone.trim()}. Ține telefonul aproape.`; });
  } catch (err) {
    sending = false; $('soon').className = 'bad';
    $('soon').textContent = (err instanceof TypeError || !err.message ? 'Scrisoarea nu a plecat. Verifică internetul și încearcă din nou' : err.message) + '.';
  }
};
