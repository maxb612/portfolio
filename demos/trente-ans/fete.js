// Confettis qui suivent la souris (ou partent du doigt). Rien ne tourne quand il n'y a plus de confetti.
const COULEURS = ['#e8486b', '#ffc62e', '#14918f', '#fff6e6', '#7a5cc9'];
export function creerFete(calme) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.id = 'fete'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  let bouts = [], tourne = false, avant = 0, dernier = null;
  const taille = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
  addEventListener('resize', taille); taille();
  function image(now) {
    const dt = Math.min((now - avant) / 1000, .05); avant = now;
    g.clearRect(0, 0, innerWidth, innerHeight);
    bouts = bouts.filter(b => (b.vie -= dt) > 0 && b.y < innerHeight + 20);
    for (const b of bouts) {
      b.vy += 420 * dt; b.vx *= 1 - 1.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.globalAlpha = Math.min(1, b.vie * 2.5); g.fillStyle = g.strokeStyle = b.c;
      if (b.f === 0) g.fillRect(-b.t / 2, -b.t / 4, b.t, b.t / 2);
      else if (b.f === 1) { g.beginPath(); g.arc(0, 0, b.t / 2.6, 0, 7); g.fill(); }
      else { g.lineWidth = 2.5; g.beginPath(); g.moveTo(-b.t, 0); g.quadraticCurveTo(-b.t / 2, -b.t, 0, 0); g.quadraticCurveTo(b.t / 2, b.t, b.t, 0); g.stroke(); }
      g.restore();
    }
    if (bouts.length) requestAnimationFrame(image); else { tourne = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  function lancer(x, y, n, force) {
    if (calme.matches) return;
    for (let i = 0; i < n && bouts.length < 260; i++) {
      const dir = Math.random() * Math.PI * 2, v = force * (.3 + Math.random() * .7);
      bouts.push({ x, y, vx: Math.cos(dir) * v, vy: Math.sin(dir) * v - force * .6, a: dir, va: (Math.random() - .5) * 14, t: 7 + Math.random() * 6, f: Math.random() * 3 | 0, c: COULEURS[Math.random() * 5 | 0], vie: .7 + Math.random() * .7 });
    }
    if (!tourne) { tourne = true; avant = performance.now(); requestAnimationFrame(image); }
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || document.querySelector('dialog[open]')) return;
    if (dernier && Math.hypot(e.clientX - dernier[0], e.clientY - dernier[1]) < 26) return;
    dernier = [e.clientX, e.clientY]; lancer(e.clientX, e.clientY, 2, 70);
  }, { passive: true });
  // click et non pointerdown : faire defiler la page au doigt ne lance rien
  addEventListener('click', e => { if (e.detail && !document.querySelector('dialog[open]')) lancer(e.clientX, e.clientY, 14, 190); });
  return { pluie: () => { for (let i = 0; i < 7; i++) lancer(innerWidth * (i + .5) / 7, innerHeight * .3, 32, 380); } };
}
