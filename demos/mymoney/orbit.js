// Roue de la version « Orbite » : une année, douze mois. La longueur dit le montant, la couleur dit s'il est mieux ou moins bien que d'habitude.
const R0 = 118, R1 = 246, HALF = 12.6;
const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; };
const ring = r => `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;
/** Échelle commune à toutes les années, pour pouvoir les comparer. Les mois hors norme sont coupés au bord. */
export function gauge(vals) {
  const a = vals.filter(v => v != null).sort((x, y) => x - y), q = p => a[Math.round((a.length - 1) * p)] ?? 0;
  const hi = Math.max(q(.97), 1), lo = Math.min(q(.03), 0), zero = R0 + (R1 - R0) * (-lo / (hi - lo));
  return { zero, r: v => Math.max(R0 - 6, Math.min(R1 + 8, zero + v / (hi - lo) * (R1 - R0))) };
}
export function petal(i, v, g) {
  const deg = i * 30, a = g.zero, b = g.r(v), [n, f] = b >= a ? [a, Math.max(b, a + 3)] : [Math.min(b, a - 3), a];
  return `M${pt(deg - HALF, f)}A${f} ${f} 0 0 1 ${pt(deg + HALF, f)}L${pt(deg + HALF, n)}A${n} ${n} 0 0 0 ${pt(deg - HALF, n)}Z`;
}
/** cells : 12 cases { iso, v, was, tone, open, tip, name, txt } (iso nul si le mois n'existe pas). */
export function wheel(cells, g) {
  return `<svg viewBox="-320 -320 640 640" aria-hidden="true"><path class="rim" d="${ring(R1 + 8)}"/><path class="zero" d="${ring(g.zero)}"/>${cells.map((c, i) => {
    const lab = `<text x="0" y="0" transform="translate(${pt(i * 30, 288).replace(' ', ',')})" data-m="${i}"><tspan x="0" dy="-9">${c.name}</tspan><tspan class="amt" x="0" dy="23">${c.txt}</tspan></text>`;
    if (!c.iso) return `<g class="void">${lab}</g>`;
    const r = c.was == null ? 0 : g.r(c.was);
    return `<g data-act="iso" data-v="${c.iso}" class="${c.tone} ${c.open ? 'open' : ''}"><title>${c.tip}</title><path class="hit" d="M${pt(i * 30 - 15, 106)}L${pt(i * 30 - 15, 318)}A318 318 0 0 1 ${pt(i * 30 + 15, 318)}L${pt(i * 30 + 15, 106)}A106 106 0 0 0 ${pt(i * 30 - 15, 106)}Z"/><path class="pet" data-i="${i}" d="${petal(i, c.v, g)}"/>${r ? `<path class="was" d="M${pt(i * 30 - HALF, r)}A${r} ${r} 0 0 1 ${pt(i * 30 + HALF, r)}"/>` : ''}${lab}</g>`;
  }).join('')}</svg>`;
}
