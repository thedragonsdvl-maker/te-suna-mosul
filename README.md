# Te sună Moșul

Părintele cere un apel pe site, iar Moș Crăciun (AI) vorbește cu copilul la telefon, pe un număr adevărat.

Versiunea publică: https://te-suna-mosul.thedragonsdvl.workers.dev

## Cum merge

1. Părintele completează cererea pe site: unu până la trei copii, telefon mobil (Moldova sau România) și acord. Moșul vorbește cu fiecare pe rând.
2. Pe `/mos`, pagina ta cu parolă, apare cererea și o notificare. Pagina trebuie să fie deschisă.
3. „Sună” deschide apelul în Phone Link. Când răspunde, „A răspuns” pornește vocea Moșului.
4. Moșul își ia rămas-bun singur sau când apeși „Rămas-bun acum”. La final copiezi SMS-ul cu dorințele. „Gata” șterge cererea; cele nefolosite se șterg după 48 de ore.

Sunetul (Voicemeeter Banana): apelul folosește dispozitivele implicite din Windows, „Voicemeeter AUX Input” și „Voicemeeter Out B1”. Chrome folosește „Voicemeeter Input” și „Voicemeeter Out B2”. În Voicemeeter, Input merge la B1, iar AUX la B2.

## Publicare pe Cloudflare, cu vocea Fish

```
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put FISH_API_KEY
npx wrangler secret put ADMIN_PASS
```

Comenzile cer cheia Fish și parola paginii `/mos` (cel puțin 10 caractere); ele rămân ascunse la Cloudflare. Fără parolă, site-ul nu primește cereri. Se primesc cel mult 60 de cereri pe zi (`LIMIT_ASK_DAY`). Limitele sunt 24 de bucăți de voce pe minut pentru un vizitator și 600 pe zi în total (o replică are cel mult două) (`wrangler.jsonc`).

AI-ul nu cere altă cheie. Planul gratuit are 10.000 de neuroni pe zi, iar site-ul se oprește la 600 de replici AI pe zi (`LIMIT_CHAT_DAY`). Pentru test local cu AI: `npx wrangler dev`.

## Limite

- Moșul răspunde liber cu Gemma 4 pe Cloudflare Workers AI, după regulile din `santa.js`. Poate greși: un adult trebuie să stea lângă copil.
- Dacă AI-ul nu răspunde, conversația urmează un scenariu fix.
- `server.js`, `render.yaml` și GitHub Pages sunt din versiunea veche și nu primesc cereri de apel.
- Se poate face un singur apel odată, cu calculatorul și telefonul pornite.
- Cererile, inclusiv numărul de telefon, stau la Cloudflare până sunt șterse. Scrisoarea și răspunsurile copilului ajung la Cloudflare AI, iar textul Moșului, inclusiv prenumele, la Fish Audio. În Chrome, vocea copilului este transcrisă de Google. Folosește-l doar cu acordul părintelui.

## Biblioteci incluse

GSAP (licența standard GSAP), Lenis (MIT), fonturile Yeseva One și Figtree (OFL).
