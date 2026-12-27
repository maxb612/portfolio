// Graphiques SVG : barres (empilées ou non) et lignes, avec infobulle, clavier et tableau.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
const live = new Set();
export const clearCharts = () => { live.forEach(o => o.disconnect()); live.clear(); };

function ticks(lo, hi) {
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(m => m * p >= raw) * p;
  const out = [];
  for (let v = Math.floor(lo / s) * s; v < hi + s * 0.999; v += s) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}

/** o = {labels, tips, series:[{name,color,kind,v}], stack, fmt, axis, h, onPick, sel, words:{table,month,pick}} */
export function chart(host, o) {
  host.classList.add('chart');
  const S = o.series, n = o.labels.length;
  if (S.length > 1) {
    const lg = document.createElement('ul');
    lg.className = 'legend';
    for (const s of S) { const li = document.createElement('li'), i = document.createElement('i'); i.style.background = s.color; i.className = s.kind; li.append(i, s.name); lg.append(li); }
    host.append(lg);
  }
  const box = document.createElement('div'); box.className = 'plot'; host.append(box);
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
  let cur = -1, geo = null;

  function draw() {
    const W = box.clientWidth, H = o.h ?? 260;
    if (!W) return;
    box.replaceChildren();
    const bars = S.filter(s => s.kind === 'bar'), lines = S.filter(s => s.kind !== 'bar');
    let lo = 0, hi = 0;
    for (let i = 0; i < n; i++) {
      if (o.stack) { let a = 0, b = 0; for (const s of bars) { const v = s.v[i] ?? 0; v > 0 ? a += v : b += v; } hi = Math.max(hi, a); lo = Math.min(lo, b); }
      for (const s of o.stack ? lines : S) if (s.v[i] != null) { hi = Math.max(hi, s.v[i]); lo = Math.min(lo, s.v[i]); }
    }
    const tk = ticks(lo, hi), L = Math.max(...tk.map(t => o.axis(t).length)) * 7.2 + 10, T = 10, Bm = 26, R = 6;
    const y0 = tk[0], y1 = tk.at(-1), Y = v => T + (H - T - Bm) * (1 - (v - y0) / (y1 - y0)), bw = (W - L - R) / n, X = i => L + bw * (i + .5);
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': o.title });
    box.append(svg, tip);
    for (const t of tk) {
      el('line', { x1: L, x2: W - R, y1: Y(t), y2: Y(t), class: t === 0 ? 'base' : 'grid' }, svg);
      el('text', { x: L - 8, y: Y(t) + 4, 'text-anchor': 'end' }, svg).textContent = o.axis(t);
    }
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 74))));
    for (let i = (n - 1) % every; i < n; i += every) { const x = Math.min(W - R - 22, Math.max(L + 18, X(i))); el('text', { x, y: H - 7, 'text-anchor': 'middle' }, svg).textContent = o.labels[i]; }
    const hl = el('rect', { y: T, height: H - T - Bm, width: Math.max(bw, 2), class: 'hl', visibility: 'hidden' }, svg);
    if (o.sel >= 0) el('rect', { x: X(o.sel) - Math.max(bw, 3) / 2, y: T, height: H - T - Bm, width: Math.max(bw, 3), class: 'sel' }, svg);
    const fat = Math.min(24, Math.max(1, bw - (bw > 5 ? 2 : .6)));
    for (let i = 0; i < n; i++) {
      let a = 0, b = 0;
      bars.forEach((s, k) => {
        const v = s.v[i];
        if (!v) return;
        const f = o.stack ? (v > 0 ? a : b) : 0, t = f + v;
        if (o.stack) v > 0 ? a = t : b = t;
        const w = o.stack ? fat : fat / bars.length, x = X(i) - fat / 2 + (o.stack ? 0 : k * w), top = Math.min(Y(f), Y(t));
        const h = Math.max(1, Math.abs(Y(f) - Y(t)) - (o.stack && f ? 1.5 : 0)), r = Math.min(3, w / 3, h);
        const end = !o.stack || !bars.slice(k + 1).some(q => (q.v[i] ?? 0) * v > 0);
        const d = !end ? `M${x} ${top}h${w}v${h}h${-w}z` : v > 0
          ? `M${x} ${top + h}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`
          : `M${x} ${top}v${h - r}q0 ${r} ${r} ${r}h${w - 2 * r}q${r} 0 ${r} ${-r}v${-(h - r)}z`;
        el('path', { d, fill: s.color }, svg);
      });
    }
    for (const s of lines) {
      let d = '', pen = false, first = null, last = null;
      s.v.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; first ??= i; last = i; });
      if (last == null) continue;
      if (s.kind === 'area') el('path', { d: `${d}L${X(last)} ${Y(Math.max(y0, 0))}L${X(first)} ${Y(Math.max(y0, 0))}z`, fill: s.color, opacity: .14 }, svg);
      el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      el('circle', { cx: X(last), cy: Y(s.v[last]), r: 4, fill: s.color, class: 'dot' }, svg);
    }
    geo = { L, W, bw, X, hl };
    svg.addEventListener('pointermove', e => show(Math.floor((e.clientX - svg.getBoundingClientRect().left - L) / bw)));
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('click', () => cur >= 0 && o.onPick?.(cur));
    svg.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(Math.min(n - 1, Math.max(0, cur < 0 ? n - 1 : cur + (e.key === 'ArrowLeft' ? -1 : 1)))); }
      if (e.key === 'Enter' && cur >= 0) o.onPick?.(cur);
      if (e.key === 'Escape') hide();
    });
    if (o.onPick) svg.classList.add('pick');
  }
  function show(i) {
    if (i < 0 || i >= n) return hide();
    cur = i;
    geo.hl.setAttribute('x', geo.X(i) - Math.max(geo.bw, 2) / 2);
    geo.hl.setAttribute('visibility', 'visible');
    const b = document.createElement('b'); b.textContent = o.tips?.[i] ?? o.labels[i];
    tip.replaceChildren(b);
    for (const s of S) if (s.v[i] != null) {
      const r = document.createElement('span'), k = document.createElement('i'), v = document.createElement('em');
      k.style.background = s.color; v.textContent = o.fmt(s.v[i]); r.append(k, s.name, v); tip.append(r);
    }
    tip.hidden = false;
    const w = tip.offsetWidth, x = geo.X(i);
    tip.style.transform = `translate(${Math.max(0, x + 14 + w > geo.W ? x - w - 14 : x + 14)}px, 8px)`;
  }
  function hide() { cur = -1; tip.hidden = true; geo?.hl.setAttribute('visibility', 'hidden'); }
  const ro = new ResizeObserver(draw);
  draw(); ro.observe(box); live.add(ro);

  const det = document.createElement('details'), su = document.createElement('summary');
  su.textContent = o.words.table; det.append(su); host.append(det);
  det.addEventListener('toggle', () => {
    if (!det.open || det.children.length > 1) return;
    const w = document.createElement('div'); w.className = 'scroll short';
    const t = document.createElement('table'), h = t.createTHead().insertRow(), b = t.createTBody();
    for (const x of [o.words.month, ...S.map(s => s.name)]) { const c = document.createElement('th'); c.textContent = x; h.append(c); }
    for (let i = n - 1; i >= 0; i--) { const r = b.insertRow(); r.insertCell().textContent = o.tips?.[i] ?? o.labels[i]; for (const s of S) { const c = r.insertCell(); c.className = 'n'; c.textContent = s.v[i] == null ? '–' : o.fmt(s.v[i]); } }
    w.append(t); det.append(w);
  });
}
