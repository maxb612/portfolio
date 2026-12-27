// Mouvement du portail : anneau de particules qui suit la souris, chemises qui s'inclinent, onde au clic.
// Une seule boucle d'animation, qui s'endort quand plus rien ne bouge.
const Motion = (() => {
  const LIGHT = [[37, 84, 214], [196, 30, 92], [222, 84, 16], [190, 128, 0], [14, 132, 92], [37, 84, 214]];
  const DARK = [[134, 200, 240], [245, 163, 183], [245, 143, 82], [246, 207, 75], [147, 216, 180], [134, 200, 240]];
  const STEPS = 72, GAP = 30, TAU = Math.PI * 2;
  const canvas = document.getElementById('field'), ctx = canvas.getContext('2d');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dots = [], lut = [], rest = '', cards = [], letters = [], waves = [];
  let on = !quiet.matches, raf = 0, last = 0, clock = 0, energy = 1, lastMove = 0, seen = false;
  const mouse = {x: 0, y: 0}, ring = {x: 0, y: 0, r: 0}, near = {x: -9999, y: -9999, k: 0};
  try { const s = localStorage.getItem('portfolio-motion'); if (s) on = s === 'on'; } catch {}

  function palette() {
    const night = +getComputedStyle(document.body).color.match(/[\d.]+/)[0] > 128, p = night ? DARK : LIGHT;
    lut = Array.from({length: STEPS}, (_, i) => {
      const f = i / STEPS * (p.length - 1), a = p[Math.floor(f)], b = p[Math.floor(f) + 1], k = f % 1;
      return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join()})`;
    });
    rest = night ? 'rgb(246 239 252 / .34)' : 'rgb(43 18 48 / .34)';
  }
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    dots = [];
    for (let y = -GAP; y < H + GAP; y += GAP) for (let x = -GAP; x < W + GAP; x += GAP)
      dots.push({x: x + Math.random() * GAP, y: y + Math.random() * GAP, s: .65 + Math.random() * .6, a: Math.random() - .5});
    if (!seen) { mouse.x = ring.x = W * .62; mouse.y = ring.y = H * .42; }
    palette(); measure(); wake();
  }
  // offsetLeft ignore les transformations : les positions restent justes pendant les animations
  function measure() {
    cards = [...document.querySelectorAll('.tilt')].map(e => ({e, li: e.parentNode, x: e.parentNode.offsetLeft + e.parentNode.offsetWidth / 2,
      y: e.parentNode.offsetTop + e.parentNode.offsetHeight / 2, w: e.parentNode.offsetWidth, h: e.parentNode.offsetHeight, p: 0}));
    letters = [...document.querySelectorAll('h1 span')].map(e => ({e, x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2, p: 0}));
  }

  function drawField(now) {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    const R = ring.r = Math.max(130, Math.min(330, Math.min(W, H) * .36)), pale = new Path2D();
    for (const d of dots) {
      const dx = d.x - ring.x, dy = d.y - ring.y, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      const edge = R * (1 + .1 * Math.sin(3 * ang + clock) + .06 * Math.sin(5 * ang - clock * 1.4));
      const off = (dist - edge) / R;
      let k = Math.exp(-((off / (off > 0 ? .17 : .4)) ** 2)), ux = dx / dist, uy = dy / dist, push = k * 14;
      for (const w of waves) {
        const wx = d.x - w.x, wy = d.y - w.y, wd = Math.hypot(wx, wy) || 1, age = (now - w.t) / 1000;
        const g = Math.exp(-(((wd - age * 950) / 70) ** 2)) * Math.max(0, 1 - age / 1.1);
        if (g > .02) { k = Math.min(1.5, k + g * 1.3); ux = wx / wd; uy = wy / wd; push += g * 34; }
      }
      const x = d.x + ux * push, y = d.y + uy * push;
      if (k < .07) { pale.rect(x, y, 1.3, 1.3); continue; }
      const dir = ang + Math.PI / 2 + d.a * 1.1 + Math.sin(clock * .8 + d.x * .01) * .35, len = k * 4.6 * d.s;
      ctx.strokeStyle = lut[Math.floor((((ang / TAU + clock * .06 + dist / R * .12) % 1) + 1) % 1 * STEPS)];
      ctx.globalAlpha = Math.min(1, .25 + k); ctx.lineWidth = 1 + k * 2.7 * d.s;
      ctx.beginPath(); ctx.moveTo(x - Math.cos(dir) * len, y - Math.sin(dir) * len); ctx.lineTo(x + Math.cos(dir) * len, y + Math.sin(dir) * len); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = rest; ctx.fill(pale);
  }

  // Chaque chemise se tourne vers la souris et s'entrouvre à son approche. Rend true tant que ça bouge.
  function leanCards(ease) {
    const sy = scrollY; let moving = false;
    for (const c of cards) {
      const dx = near.x - c.x, dy = near.y + sy - c.y, want = near.k * Math.exp(-((Math.hypot(dx, dy) / 330) ** 2));
      const p = c.p + (want - c.p) * ease;
      if (Math.abs(want - p) > .002) moving = true;
      if (p < .004 && c.p < .004) { if (c.live) { c.e.removeAttribute('style'); c.live = false; } c.p = p; continue; }
      c.p = p; c.live = true;
      const s = c.e.style, clamp = v => Math.max(-1, Math.min(1, v));
      s.setProperty('--p', p.toFixed(3));
      s.setProperty('--ry', (clamp(dx / 170) * 17 * p).toFixed(2) + 'deg');
      s.setProperty('--rx', (clamp(dy / 170) * -15 * p).toFixed(2) + 'deg');
      s.setProperty('--gx', (50 + dx / c.w * 100).toFixed(1) + '%');
      s.setProperty('--gy', (50 + dy / c.h * 100).toFixed(1) + '%');
    }
    for (const l of letters) {
      const want = near.k * Math.exp(-((Math.hypot(near.x - l.x, near.y + sy - l.y) / 120) ** 2));
      const p = l.p + (want - l.p) * ease;
      if (Math.abs(want - p) > .002) moving = true;
      if (p > .004 || l.p > .004) l.e.style.transform = `translateY(${(-16 * p).toFixed(2)}px) rotate(${((l.x - near.x) / 120 * 7 * p).toFixed(2)}deg)`;
      l.p = p;
    }
    return moving;
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(50, now - last || 16); last = now;
    // Quatre secondes après le dernier geste, l'anneau ralentit puis se fige
    energy += ((now - lastMove < 4000 ? 1 : 0) - energy) * (1 - Math.exp(-dt / 700));
    clock += dt / 1000 * energy;
    const e = 1 - Math.exp(-dt / 190);
    ring.x += (mouse.x - ring.x) * e; ring.y += (mouse.y - ring.y) * e;
    waves = waves.filter(w => now - w.t < 1100);
    drawField(now);
    const moving = leanCards(1 - Math.exp(-dt / 90));
    if (on && (moving || energy > .01 || waves.length || Math.hypot(mouse.x - ring.x, mouse.y - ring.y) > .5)) raf = requestAnimationFrame(tick);
  }
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  function follow(e) {
    if (!on) return;
    seen = true; mouse.x = near.x = e.clientX; mouse.y = near.y = e.clientY;
    near.k = e.pointerType === 'mouse' ? 1 : .8; lastMove = performance.now(); wake();
  }
  addEventListener('pointermove', follow, {passive: true});
  addEventListener('pointerdown', e => { if (on) { follow(e); waves.push({x: e.clientX, y: e.clientY, t: performance.now()}); waves = waves.slice(-4); } }, {passive: true});
  // Au doigt, l'anneau reste où il est ; les chemises, elles, se redressent
  const release = () => { near.k = 0; if (on) wake(); };
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => e.pointerType !== 'mouse' && release());
  document.documentElement.addEventListener('pointerleave', release);
  addEventListener('scroll', () => on && near.k && wake(), {passive: true});
  addEventListener('resize', resize);
  const recolor = () => { palette(); wake(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  new MutationObserver(recolor).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  document.fonts?.ready.then(measure);

  return {
    get on() { return on; },
    set(v) {
      on = v; try { localStorage.setItem('portfolio-motion', v ? 'on' : 'off'); } catch {}
      near.k = 0; waves = []; lastMove = v ? performance.now() : 0;
      if (!v) { cards.forEach(c => c.e.removeAttribute('style')); letters.forEach(l => l.e.removeAttribute('style')); measure(); }
      wake();
    },
    start: resize,
    // Positions visibles avant un nouvel affichage de la liste
    before: () => new Map([...document.querySelectorAll('.app')].map(li => [li.dataset.id, li.getBoundingClientRect()])),
    // La première fois, les chemises sont distribuées depuis une pile ; ensuite elles glissent à leur nouvelle place
    after(old, first) {
      measure();
      if (!on) return;
      wake();
      const all = [...document.querySelectorAll('.app')], pile = {x: innerWidth / 2, y: innerHeight * .8};
      const now = all.map(li => li.getBoundingClientRect());
      all.forEach((li, i) => {
        const r = now[i], o = old.get(li.dataset.id);
        if (r.top > innerHeight * 1.3 && !o) return;
        if (first) li.animate([
          {transform: `translate(${pile.x - r.left - r.width / 2}px,${pile.y - r.top - r.height / 2}px) rotate(${(i % 5 - 2) * 9}deg) scale(.7)`, opacity: 0},
          {opacity: 1, offset: .25}, {transform: 'none', opacity: 1}],
          {duration: 780, delay: Math.min(i, 16) * 45, easing: 'cubic-bezier(.2,1.15,.35,1)', fill: 'backwards'});
        else if (!o) li.animate([{transform: 'translateY(26px) scale(.8)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 340, easing: 'cubic-bezier(.2,1.3,.4,1)'});
        else if (Math.hypot(o.left - r.left, o.top - r.top) > 1) li.animate([{transform: `translate(${o.left - r.left}px,${o.top - r.top}px)`}, {transform: 'none'}], {duration: 380, easing: 'cubic-bezier(.2,.9,.3,1)'});
      });
    }
  };
})();
