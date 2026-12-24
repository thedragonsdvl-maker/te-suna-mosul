// Miscare: GSAP + ScrollTrigger + Lenis. Anima doar transform si opacity.
const Motion = (() => {
  gsap.registerPlugin(ScrollTrigger, SplitText, MotionPathPlugin);
  const $ = s => document.querySelector(s), NS = 'http://www.w3.org/2000/svg';
  const add = (parent, attrs) => { const c = document.createElementNS(NS, 'circle'); for (const k in attrs) c.setAttribute(k, attrs[k]); parent.append(c); return c; };
  const rnd = gsap.utils.random;
  for (let i = 0; i < 70; i++) add($('#stars'), { cx: rnd(0, 1440), cy: rnd(0, 430), r: rnd(1, 2.6) });
  // Becurile stau exact pe fir.
  const wire = $('#wire'), len = wire.getTotalLength();
  for (let i = 1; i < 16; i++) { const p = wire.getPointAtLength(len * i / 16); add($('#bulbs'), { cx: p.x, cy: p.y + 13, r: 11, fill: ['#ffd36e', '#fff', '#5cc79b'][i % 3] }); }

  let lenis = null, reduced = false, loops = [], snowOn = true;
  const mm = gsap.matchMedia();
  mm.add({ ok: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' }, ctx => {
    reduced = ctx.conditions.reduce;
    if (reduced) {
      gsap.set('#sleigh', { x: 1000, y: 330, rotation: -14 });
      gsap.from('.intro', { opacity: 0, duration: .15 });
      return;
    }
    // Un singur ceas pentru Lenis si ScrollTrigger.
    lenis = new Lenis({ anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    const raf = t => lenis.raf(t * 1000);
    gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);

    const intro = gsap.timeline({ defaults: { ease: 'power3.out', duration: .9 } });
    const split = SplitText.create('h1', { type: 'words', mask: 'words' });
    intro.from('#moon', { y: 260, duration: 1.6 }, 0)
      .from(split.words, { yPercent: 110, stagger: .07 }, .25)
      .from('.intro p, .intro .btn', { y: 24, autoAlpha: 0, stagger: .12 }, .8)
      .from('header', { autoAlpha: 0 }, .8);

    const hero = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 };
    const fly = gsap.fromTo('#sleigh', { motionPath: { path: '#route', autoRotate: true, start: 0, end: 0 } },
      { motionPath: { path: '#route', autoRotate: true, start: 0, end: 1 }, duration: 15, ease: 'none', repeat: -1, repeatDelay: 1.5 });
    fly.time(4.5);
    const twinkle = gsap.to('#stars circle', { opacity: .25, duration: 1.4, repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: { each: .09, from: 'random' } });
    loops = [fly, twinkle];
    gsap.utils.toArray('[data-depth]').forEach(l => gsap.to(l, { y: +l.dataset.depth * 6, ease: 'none', scrollTrigger: { ...hero } }));
    gsap.to('.intro', { y: 130, opacity: 0, ease: 'none', scrollTrigger: { ...hero, end: '60% top' } });

    // Zapada pe canvas, desenata doar cat se vede prima sectiune.
    const cv = $('#snow'), c = cv.getContext('2d');
    let W, H; const size = () => { const d = Math.min(devicePixelRatio, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener('resize', size);
    const flakes = Array.from({ length: innerWidth < 700 ? 60 : 130 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(1, 3.6), s: rnd(0, 6) }));
    let visible = true;
    const draw = (t, dt) => {
      if (!visible || !snowOn) return;
      c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.beginPath();
      for (const f of flakes) { f.y += f.r * Math.min(dt, 50) * .000025; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
        const x = f.x * W + Math.sin(t * .7 + f.s) * 14, y = f.y * H; c.moveTo(x + f.r, y); c.arc(x, y, f.r, 0, 7); }
      c.fill();
    };
    gsap.ticker.add(draw);
    ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top', onToggle: s => { visible = s.isActive; loops.forEach(l => l.paused(!visible || !snowOn)); } });

    gsap.timeline({ scrollTrigger: { trigger: '.how', start: 'top 75%', end: 'top 5%', scrub: 1 } })
      .fromTo('#wire', { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', duration: 1 })
      .from('#bulbs circle', { scale: 0, transformOrigin: '50% 0%', stagger: .06, duration: .15 }, .08);
    gsap.from('.how li', { y: 60, autoAlpha: 0, duration: .8, ease: 'power3.out', stagger: .15, scrollTrigger: { trigger: '.how ol', start: 'top 82%' } });
    gsap.to('.buzz', { rotation: 5, transformOrigin: '50% 50%', duration: .07, repeat: 9, yoyo: true, repeatRefresh: true, ease: 'sine.inOut', scrollTrigger: { trigger: '.how ol', start: 'top 55%', toggleActions: 'restart none restart none' }, onComplete: () => gsap.to('.buzz', { rotation: 0, duration: .1 }) });
    gsap.from('.pitch > *', { y: 40, autoAlpha: 0, stagger: .12, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.write', start: 'top 70%' } });
    gsap.from('#peek', { y: 58, duration: 1, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.pitch svg', start: 'top 70%' } });
    gsap.from('.write form', { y: 90, rotation: 3, autoAlpha: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.write', start: 'top 65%' } });
    gsap.from('.faq details', { y: 30, autoAlpha: 0, stagger: .08, duration: .6, ease: 'power3.out', scrollTrigger: { trigger: '.faq', start: 'top 75%' } });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => { gsap.ticker.remove(raf); gsap.ticker.remove(draw); removeEventListener('resize', size); c.clearRect(0, 0, W, H); lenis.destroy(); lenis = null; loops = []; split.revert(); };
  });

  $('#motion').onclick = e => { snowOn = !snowOn; loops.forEach(l => l.paused(!snowOn)); e.currentTarget.textContent = snowOn ? 'Oprește ninsoarea' : 'Pornește ninsoarea'; e.currentTarget.setAttribute('aria-pressed', !snowOn); };
  document.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { if (d.open && !reduced) gsap.from(d.querySelector('p'), { y: -8, opacity: 0, duration: .25, ease: 'power2.out' }); ScrollTrigger.refresh(); }));

  // Portretul Mosului in timpul apelului.
  gsap.set('#mouth', { scaleY: .12, transformOrigin: '50% 20%' });
  const mouthTo = gsap.quickTo('#mouth', 'scaleY', { duration: .08 });
  let waves, bob;
  const calm = () => { waves?.kill(); bob?.kill(); gsap.set('.wave', { opacity: 0, scale: 1 }); gsap.to('#head', { rotation: 0, y: 0, duration: .3 }); };
  return {
    lock(on) { on ? lenis?.stop() : lenis?.start(); document.documentElement.style.overflow = on ? 'hidden' : ''; loops.forEach(l => l.paused(on || !snowOn)); },
    // Scrisoarea zboara, apoi apare telefonul.
    send(done) {
      if (reduced) return done();
      const form = $('.write form');
      gsap.timeline({ defaults: { overwrite: true } }).to(form, { scale: .12, rotation: -14, duration: .5, ease: 'power3.in' })
        .to(form, { x: 160, y: -innerHeight, rotation: 20, duration: .5, ease: 'power2.in' })
        .add(done).set(form, { clearProps: 'transform' });
    },
    view(el) { gsap.from(el.children, reduced ? { opacity: 0, duration: .15 } : { y: 22, opacity: 0, stagger: .06, duration: .4, ease: 'power3.out', clearProps: 'transform,opacity' }); },
    mood(m) {
      calm(); mouthTo(.12);
      if (reduced || m === 'off') return;
      if (m !== 'speak') waves = gsap.fromTo('.wave', { scale: 1.12, opacity: .7, transformOrigin: '50% 50%' }, { scale: 1.45, opacity: 0, duration: 2.1, ease: 'sine.out', stagger: { each: .7, repeat: -1 } });
      gsap.set('#head', { transformOrigin: '50% 85%' });
      bob = m === 'ring' ? gsap.fromTo('#head', { rotation: -5 }, { rotation: 5, duration: .35, repeat: -1, yoyo: true, ease: 'sine.inOut' })
        : m === 'listen' ? gsap.to('#head', { rotation: 6, duration: .8, ease: 'power2.out' })
        : gsap.fromTo('#head', { rotation: -2, y: 0 }, { rotation: 2.5, y: -4, duration: .9, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    },
    blinkNow() { if (!reduced) gsap.fromTo('.eyes', { scaleY: 1, transformOrigin: '50% 50%' }, { scaleY: .1, duration: .09, repeat: 1, yoyo: true }); },
    mouth: v => mouthTo(gsap.utils.clamp(.12, 1, v)),
  };
})();
