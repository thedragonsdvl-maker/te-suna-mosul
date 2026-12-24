# Te sună Moșul

Demo în română: părintele scrie o scrisoare, iar Moș Crăciun „sună” copilul în browser.

Versiunea publică: https://thedragonsdvl-maker.github.io/te-suna-mosul/ (cu vocea browserului, nu Fish Audio)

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

Ultima comandă cere cheia în terminal; ea rămâne ascunsă la Cloudflare. Limitele sunt 12 replici noi pe minut pentru un vizitator și 300 pe zi în total (`wrangler.jsonc`).

## Alternativă: Render

[Publică pe Render](https://render.com/deploy?repo=https://github.com/thedragonsdvl-maker/te-suna-mosul/tree/feat/github-pages)

Render citește `render.yaml` și îți cere `FISH_API_KEY`. Cheia rămâne în setările Render. Serverul acceptă implicit 24 de replici noi la 10 minute pentru un vizitator și 300 pe zi în total (`LIMIT_IP_10_MIN`, `LIMIT_DAY`). Contoarele se resetează la repornire, iar IP-ul poate fi falsificat, deci urmărește și consumul din contul Fish.

## Limite

- Conversația urmează un scenariu fix, nu este o discuție liberă.
- GitHub Pages nu poate rula `server.js`, deci acolo nu merge vocea Fish.
- Textul Moșului, inclusiv prenumele copilului, ajunge la Fish Audio. În Chrome, vocea copilului este transcrisă de Google. Folosește demo-ul doar cu acordul părintelui.

## Biblioteci incluse

GSAP (licența standard GSAP), Lenis (MIT), fonturile Yeseva One și Figtree (OFL).
