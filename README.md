# Te sună Moșul

Demo în română: părintele scrie o scrisoare, iar Moș Crăciun „sună” copilul în browser.

Versiunea publică: https://thedragonsdvl-maker.github.io/te-suna-mosul/ (cu vocea browserului, nu Fish Audio)

## Pornire

Ai nevoie de Node.js 22 sau mai nou și de Chrome.

1. Copiază `.env.example` în `.env`.
2. Pune cheia ta Fish Audio după `FISH_API_KEY=`. Nu urca niciodată `.env` pe GitHub.
3. Rulează `node server.js` și deschide http://localhost:4312.

Fără cheie, site-ul folosește vocea browserului.

## Limite

- Conversația urmează un scenariu fix, nu este o discuție liberă.
- Serverul ascultă doar pe calculatorul local. GitHub Pages nu poate rula `server.js`, deci acolo nu merge vocea Fish.
- Textul Moșului, inclusiv prenumele copilului, ajunge la Fish Audio. În Chrome, vocea copilului este transcrisă de Google. Folosește demo-ul doar cu acordul părintelui.

## Biblioteci incluse

GSAP (licența standard GSAP), Lenis (MIT), fonturile Yeseva One și Figtree (OFL).
