# Te sună Moșul

Demo în română: părintele scrie o scrisoare, iar Moș Crăciun „sună” copilul în browser.

Versiunea publică: https://te-suna-mosul.thedragonsdvl.workers.dev

## Pornire

Ai nevoie de Node.js 22 sau mai nou și de Chrome.

1. Copiază `.env.example` în `.env`.
2. Pune cheia ta Fish Audio după `FISH_API_KEY=`. Nu urca niciodată `.env` pe GitHub.
3. Rulează `node server.js` și deschide http://localhost:4312.

Fără cheie, site-ul folosește vocea browserului.

## Publicare pe Cloudflare, cu vocea Fish

```
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put FISH_API_KEY
```

Ultima comandă cere cheia în terminal; ea rămâne ascunsă la Cloudflare. Limitele sunt 24 de bucăți de voce pe minut pentru un vizitator și 600 pe zi în total (o replică are cel mult două) (`wrangler.jsonc`).

AI-ul nu cere altă cheie. Planul gratuit are 10.000 de neuroni pe zi, iar site-ul se oprește la 600 de replici AI pe zi (`LIMIT_CHAT_DAY`). Pentru test local cu AI: `npx wrangler dev`.

## Alternativă: Render

[Publică pe Render](https://render.com/deploy?repo=https://github.com/thedragonsdvl-maker/te-suna-mosul/tree/feat/github-pages)

Render citește `render.yaml` și îți cere `FISH_API_KEY`. Cheia rămâne în setările Render. Serverul acceptă implicit 24 de replici noi la 10 minute pentru un vizitator și 300 pe zi în total (`LIMIT_IP_10_MIN`, `LIMIT_DAY`). Contoarele se resetează la repornire, iar IP-ul poate fi falsificat, deci urmărește și consumul din contul Fish.

## Limite

- Moșul răspunde liber cu Gemma 4 pe Cloudflare Workers AI, după regulile din `santa.js`. Poate greși: un adult trebuie să stea lângă copil.
- Fără AI (pornire cu `node server.js`, GitHub Pages sau limită atinsă) conversația urmează un scenariu fix.
- GitHub Pages nu poate rula `server.js`, deci acolo nu merge vocea Fish.
- Scrisoarea și răspunsurile copilului ajung la Cloudflare AI, iar textul Moșului, inclusiv prenumele, la Fish Audio. În Chrome, vocea copilului este transcrisă de Google. Folosește demo-ul doar cu acordul părintelui.

## Biblioteci incluse

GSAP (licența standard GSAP), Lenis (MIT), fonturile Yeseva One și Figtree (OFL).
