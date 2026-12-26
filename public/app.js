const $ = id => document.getElementById(id);
const HOME = 'https://te-suna-mosul.thedragonsdvl.workers.dev';
// Unul pana la trei copii, la acelasi numar.
const kids = $('kids'), field = (box, name) => box.querySelector(`[name=${name}]`);
function count() {
  [...kids.children].forEach((box, i) => { box.querySelector('legend').textContent = ['Primul copil', 'Al doilea copil', 'Al treilea copil'][i]; box.classList.toggle('one', kids.children.length === 1); });
  $('more').hidden = kids.children.length === 3;
  window.ScrollTrigger?.refresh();
}
function add() {
  const box = $('kid').content.cloneNode(true).firstElementChild, age = field(box, 'age');
  for (let i = 3; i <= 40; i++) age.add(new Option(i + (i < 20 ? ' ani' : ' de ani'), i, i === 6, i === 6));
  box.querySelector('.off').onclick = () => { box.remove(); count(); $('more').focus(); };
  kids.append(box); count(); return box;
}
add();
$('more').onclick = () => field(add(), 'name').focus();
// Cererea ajunge la Mosul; apelul il porneste un om, din pagina mos.html.
let sending = false;
$('f').onsubmit = async e => {
  e.preventDefault(); if (sending) return;
  if (location.hostname.endsWith('.github.io')) { location.href = HOME + '/#scrisoare'; return; }
  sending = true; $('soon').className = ''; $('soon').textContent = 'Trimit scrisoarea…';
  const phone = $('tel').value, list = [...kids.children].map(b => ({ name: field(b, 'name').value, age: +field(b, 'age').value, praise: field(b, 'praise').value, likes: field(b, 'likes').value }));
  try {
    const r = await fetch('api/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kids: list, phone, consent: $('consent').checked }) });
    if (!r.ok) throw Error((await r.json().catch(() => ({}))).error);
    Motion.send(() => { sending = false; $('f').reset(); kids.replaceChildren(); add(); $('soon').textContent = `Scrisoarea a ajuns la Polul Nord! Moșul va suna la ${phone.trim()}. Ține telefonul aproape.`; });
  } catch (err) {
    sending = false; $('soon').className = 'bad';
    $('soon').textContent = (err instanceof TypeError || !err.message ? 'Scrisoarea nu a plecat. Verifică internetul și încearcă din nou' : err.message) + '.';
  }
};
