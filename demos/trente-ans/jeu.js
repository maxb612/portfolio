// Mini-jeu : Sam rattrape des cacahuetes avec la bouche pendant 20 secondes.
const W = 360, H = 460, FY = 392;
export const DUREE = 20;
export const POINTS = { cacahuete: 1, tomate: 2, cerise: 3, facture: -5 };
export function creerJeu(canvas, { onScore, onTime, onEnd }) {
  const g = canvas.getContext('2d'), k = Math.min(2, devicePixelRatio || 1);
  canvas.width = W * k; canvas.height = H * k;
  let raf = 0, last = 0, left = 0, score = 0, x = W / 2, aim = W / 2, items = [], pops = [], wait = 0, keys = 0, chew = 0;

  // Une coque a deux bosses inegales, une taille marquee et un quadrillage de nervures
  const shell = new Path2D('M-25 1C-26-9-18-14-10-13C-4-12.500-1-8 4-8.500C9-9 12-12 17-11C24-9.500 27-4 26 1C25 8 19 11 13 10C8 9.200 5 7 0 8C-5 9-8 13-14 12.500C-21 12-25 8-25 1Z');
  const ribs = new Path2D('M-24-3C-14-8-6-3 3-3.500S17-7 25-3M-25 3C-15 1-6 3 3 2.500S17 1 26 2M-21 9C-13 6-6 7 2 6.500S15 7 21 7M-18-12Q-14 0-18 11M-10-13Q-6 0-10 12M-2-10Q1 0-2 8M6-9Q9 0 6 8M14-11Q18 0 14 10M21-8Q24 0 21 7');
  const nut = () => {
    g.fillStyle = '#e0ae68'; g.fill(shell);
    g.save(); g.clip(shell); g.fillStyle = '#c98d45'; g.beginPath(); g.ellipse(0, 13, 30, 8, 0, 0, 7); g.fill();
    g.strokeStyle = '#a8702f'; g.lineWidth = 1.3; g.stroke(ribs);
    g.strokeStyle = '#ffe3b0'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-19, -7); g.quadraticCurveTo(-14, -11, -9, -9.500); g.moveTo(13, -8); g.lineTo(18, -7.500); g.stroke(); g.restore();
    g.strokeStyle = '#6f4218'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(shell);
  };
  const tomato = () => {
    g.fillStyle = '#f4502a'; g.beginPath(); g.ellipse(0, 2, 15, 14, 0, 0, 7); g.fill(); g.strokeStyle = '#8f2411'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffffff99'; g.beginPath(); g.ellipse(-7, 3, 2.5, 4.5, .4, 0, 7); g.fill();
    g.fillStyle = '#3f9b4f'; g.beginPath(); for (let i = 0; i < 10; i++) { const u = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? 3.5 : 11; g.lineTo(Math.cos(u) * d, -9 + Math.sin(u) * d * .6); } g.closePath(); g.fill();
    g.strokeStyle = '#2f7d3f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -9); g.lineTo(2, -18); g.stroke();
  };
  const cherry = () => {
    g.strokeStyle = '#2f7d5b'; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, 4); g.quadraticCurveTo(-2, -14, 6, -18); g.moveTo(8, 6); g.quadraticCurveTo(10, -8, 6, -18); g.stroke();
    for (const [a, b] of [[-8, 7], [9, 9]]) { g.fillStyle = '#d9243f'; g.beginPath(); g.arc(a, b, 9, 0, 7); g.fill(); g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(a - 3, b - 3, 2.5, 0, 7); g.fill(); }
  };
  const bill = () => {
    g.fillStyle = '#fff'; g.strokeStyle = '#3a1526'; g.lineWidth = 2; g.fillRect(-29, -17, 58, 34); g.strokeRect(-29, -17, 58, 34);
    g.fillStyle = '#b8344f'; g.font = '800 15px Figtree,sans-serif'; g.textAlign = 'center'; g.fillText('−110 €', 0, 6);
  };
  const DRAW = { cacahuete: nut, tomate: tomato, cerise: cherry, facture: bill };

  function face() {
    const near = items.some(i => i.type !== 'facture' && Math.abs(i.x - x) < 70 && i.y > FY - 150);
    const open = chew > 0 ? 5 : near ? 21 : 11;
    g.save(); g.translate(x, FY);
    g.fillStyle = '#7a5cc9'; g.beginPath(); g.ellipse(0, 86, 62, 44, 0, 0, 7); g.fill();
    g.fillStyle = '#f2b78f'; g.beginPath(); g.arc(-42, 4, 9, 0, 7); g.arc(42, 4, 9, 0, 7); g.fill();
    g.beginPath(); g.ellipse(0, 0, 42, 46, 0, 0, 7); g.fill();
    g.fillStyle = '#ffc62e'; g.beginPath(); g.moveTo(-27, -36); g.lineTo(0, -92); g.lineTo(27, -36); g.quadraticCurveTo(0, -50, -27, -36); g.fill();
    g.fillStyle = '#e8486b'; g.beginPath(); g.arc(0, -92, 8, 0, 7); g.arc(-6, -54, 5, 0, 7); g.arc(8, -62, 4, 0, 7); g.fill();
    g.fillStyle = '#3a1526'; g.beginPath(); g.arc(-15, -14, 4.5, 0, 7); g.arc(15, -14, 4.5, 0, 7); g.fill();
    g.beginPath(); g.ellipse(0, 16, 19, open, 0, 0, 7); g.fill();
    if (open > 10) { g.fillStyle = '#e8486b'; g.beginPath(); g.ellipse(0, 16 + open * .55, 11, open * .35, 0, 0, 7); g.fill(); }
    g.restore();
  }
  function draw() {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#4b3590'; g.fillRect(0, 0, W, H); g.fillStyle = '#5b43a5'; for (let i = 0; i < 6; i += 2) g.fillRect(i * 60, 0, 60, H);
    g.fillStyle = '#3a2675'; g.fillRect(0, H - 14, W, 14);
    face();
    for (const i of items) { g.save(); g.translate(i.x, i.y); if (i.type !== 'facture') g.rotate(i.r); DRAW[i.type](); g.restore(); }
    g.textAlign = 'center'; g.font = '800 24px Figtree,sans-serif';
    for (const p of pops) { g.globalAlpha = Math.max(0, p.t * 1.6); g.fillStyle = p.v > 0 ? '#ffe08a' : '#ffb3c0'; g.fillText((p.v > 0 ? '+' : '') + p.v, p.x, p.y - (1 - p.t) * 40); }
    g.globalAlpha = 1;
  }
  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    left -= dt; chew -= dt; wait -= dt;
    const t = 1 - left / DUREE;
    if (keys) aim = Math.max(46, Math.min(W - 46, aim + keys * 430 * dt));
    x += (aim - x) * Math.min(1, dt * 22);
    if (wait <= 0 && left > 1.2) {
      const r = Math.random(), type = r < .11 ? 'cerise' : r < .27 ? 'tomate' : r < .44 + t * .08 ? 'facture' : 'cacahuete';
      items.push({ type, x: 30 + Math.random() * (W - 60), y: -20, vx: (Math.random() - .5) * 50, vy: 135 + t * 195 + Math.random() * 60, r: Math.random() * 6 });
      wait = .68 - t * .36;
    }
    items = items.filter(i => {
      i.y += i.vy * dt; i.vy += 60 * dt; i.x += i.vx * dt; i.r += 3 * dt;
      if (i.x < 24 || i.x > W - 24) i.vx *= -1, i.x = Math.max(24, Math.min(W - 24, i.x));
      if (Math.abs(i.x - x) < 38 && Math.abs(i.y - (FY + 12)) < 24) {
        const v = POINTS[i.type]; score = Math.max(0, score + v); chew = .14; pops.push({ x: i.x, y: FY - 60, v, t: 1 }); onScore(score); return false;
      }
      return i.y < H + 30;
    });
    pops = pops.filter(p => (p.t -= dt * 1.4) > 0);
    onTime(Math.max(0, Math.ceil(left))); draw();
    if (left <= 0) { raf = 0; keys = 0; return onEnd(score); }
    raf = requestAnimationFrame(step);
  }
  const point = e => { const r = canvas.getBoundingClientRect(); aim = Math.max(46, Math.min(W - 46, (e.clientX - r.x) * W / r.width)); };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); point(e); });
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { keys = d; e.preventDefault(); } });
  canvas.addEventListener('keyup', e => { if ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] === keys) keys = 0; });
  canvas.addEventListener('blur', () => { keys = 0; });
  draw();
  return {
    start() { cancelAnimationFrame(raf); items = []; pops = []; score = 0; left = DUREE; wait = .3; aim = x = W / 2; last = performance.now(); onScore(0); raf = requestAnimationFrame(step); },
    stop() { cancelAnimationFrame(raf); raf = 0; items = []; pops = []; draw(); },
    get on() { return !!raf; },
  };
}
