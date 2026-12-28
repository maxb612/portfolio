// Nuage de mots : les plus repetes au centre et en grand, les autres autour.
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function compter(entries) {
  const m = new Map();
  for (const e of entries) {
    const k = plain(e.text), o = m.get(k) ?? { n: 0, forms: {} };
    o.n++; o.forms[e.text.toLowerCase()] = (o.forms[e.text.toLowerCase()] || 0) + 1; m.set(k, o);
  }
  return [...m.values()].map(o => {
    const w = Object.entries(o.forms).sort((a, b) => b[1] - a[1])[0][0];
    return { mot: w[0].toUpperCase() + w.slice(1), n: o.n };
  }).sort((a, b) => b.n - a.n || a.mot.localeCompare(b.mot));
}
const COLS = ['#b8344f', '#0d6b69', '#5b3fae', '#3a1526', '#96500a'];
export function disposer(box, mots) {
  const W = box.clientWidth; if (!W) return;
  const max = mots[0]?.n ?? 1, big = Math.min(64, W / 6), low = 17, placed = [];
  box.replaceChildren();
  mots.slice(0, 80).forEach(({ mot, n }, i) => {
    const el = document.createElement('li'); el.textContent = mot;
    if (n > 1) { const s = document.createElement('small'); s.textContent = '×' + n; el.append(s); }
    let size = max === 1 ? Math.max(low, big * .55 - i * .6) : low + (big - low) * Math.sqrt((n - 1) / (max - 1));
    el.style.color = COLS[i % COLS.length]; el.style.fontSize = size + 'px'; box.append(el);
    if (el.offsetWidth > W - 8) { size *= (W - 8) / el.offsetWidth; el.style.fontSize = size + 'px'; }
    const w = el.offsetWidth + 10, h = el.offsetHeight + 4;
    for (let a = 0; a < 900; a += .22) {
      const x = Math.cos(a) * a * 2.4, y = Math.sin(a) * a * 1.5;
      if (Math.abs(x) + w / 2 > W / 2) continue;
      if (placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < (p.h + h) / 2)) continue;
      placed.push({ x, y, w, h, el }); break;
    }
  });
  const top = Math.min(0, ...placed.map(p => p.y - p.h / 2)), bot = Math.max(0, ...placed.map(p => p.y + p.h / 2));
  box.style.height = bot - top + 'px';
  for (const p of placed) { p.el.style.left = W / 2 + p.x - p.w / 2 + 5 + 'px'; p.el.style.top = p.y - p.h / 2 - top + 2 + 'px'; }
}
