// Le gateau de la cuisine : trois etages en volume et 30 bougies qui attendent d'etre allumees.
// Chaque bougie allumee eclaire un peu plus la piece. De 30 a 80 le gateau se serre, puis les suivantes se posent dans la cuisine.
const CREME = '#fff6e6', TONS = ['#ff5d73', '#ffb02e', '#4fc3f7', '#6fe0a0', '#c78bff'];
const ETAGES = [
  { y: 250, rx: 160, ry: 34, h: 58, c: '#7a5cc9', part: 14 },
  { y: 184, rx: 112, ry: 24, h: 56, c: '#e8628a', part: 10 },
  { y: 124, rx: 64, ry: 14, h: 50, c: '#ffc62e', part: 6 },
];
export const PLEIN = 80;
// Places dans la cuisine, en ordre disperse : sol, puis etageres. Au-dela, seules les plus recentes restent visibles.
const SOL = [[46, 392], [352, 398], [118, 414], [290, 410], [42, 110], [356, 110], [20, 420], [384, 424], [84, 386], [318, 386], [240, 424], [158, 402], [64, 426], [336, 424], [24, 372], [378, 374], [262, 398], [138, 428], [22, 110], [378, 110], [98, 402], [304, 428], [194, 418], [364, 412], [60, 110], [336, 110], [36, 404], [270, 422], [172, 426], [216, 406]].map(([x, y]) => ({ x, y }));
const X = 200, f = v => v.toFixed(1), rep = (n, g) => Array.from({ length: n }, (_, i) => g(i)).join('');
const bord = (e, a, k = 1) => [X - e.rx * k * Math.cos(a), e.y + e.ry * k * Math.sin(a)];

function etage(e, n) {
  const flanc = `M${X - e.rx} ${e.y}V${e.y + e.h}A${e.rx} ${e.ry} 0 0 0 ${X + e.rx} ${e.y + e.h}V${e.y}z`, m = Math.round(e.rx / 9);
  let coule = `M${X - e.rx} ${e.y}`;
  for (let i = 0; i < m; i++) {
    const [x0, y0] = bord(e, Math.PI * i / m), [x1, y1] = bord(e, Math.PI * (i + 1) / m), l = [15, 27, 19, 32, 17, 24][(i * 5 + n) % 6];
    coule += `L${f(x0)} ${f(y0 + 5)}C${f(x0)} ${f(y0 + l)} ${f(x1)} ${f(y1 + l)} ${f(x1)} ${f(y1 + 5)}`;
  }
  const perles = Math.round(e.rx / 6.4);
  return `<path d="${flanc}" fill="${e.c}"/>${rep(m - 1, i => { const [x, y] = bord(e, Math.PI * (i + 1) / m); return `<circle cx="${f(x)}" cy="${f(y + e.h - 15)}" r="2.200" fill="#fff" opacity=".5"/>`; })}
<path d="${coule}V${e.y}z" fill="#ecd9bd" transform="translate(0 2.500)"/><path d="${coule}V${e.y}z" fill="${CREME}"/><path d="${flanc}" fill="url(#g-ombre)"/>
<ellipse cx="${X}" cy="${e.y}" rx="${e.rx}" ry="${e.ry}" fill="${CREME}"/><ellipse cx="${X}" cy="${e.y + 1}" rx="${e.rx * .93}" ry="${e.ry * .88}" fill="#fbe9cd"/>
${rep(perles, i => { const [x, y] = bord({ ...e, y: e.y + e.h }, Math.PI * (i + .5) / perles); return `<circle cx="${f(x)}" cy="${f(y)}" r="4.600" fill="${CREME}"/><circle cx="${f(x - 1)}" cy="${f(y - 1.400)}" r="1.500" fill="#fff"/>`; })}`;
}

// Les places, du milieu vers les bords, en passant d'un etage a l'autre
function places(n) {
  const total = Math.max(30, n), serre = total > 30, parts = ETAGES.map(e => Math.round(e.part * total / 30));
  parts[0] += total - parts[0] - parts[1] - parts[2];
  const listes = ETAGES.map((e, k) => Array.from({ length: parts[k] }, (_, i) => {
    const a = Math.PI * (.03 + .94 * (i + .5) / parts[k]), [x, y] = bord(e, a, serre && i % 2 ? .74 : .87);
    return { x, y, o: (Math.abs(i + .5 - parts[k] / 2) + .1 * (i % 2)) / parts[k] };
  }));
  return listes.flat().sort((a, b) => a.o - b.o);
}

function bougie(p, i, e, neuve, l, sol = false) {
  const c = TONS[i % 5], h = 27;
  return `<g class="bou${neuve ? ' neuve' : ''}" transform="translate(${f(p.x)} ${f(p.y)})">${e ? `<circle class="aura" cy="${-h - 11}" r="21" fill="url(#g-aura)"/>` : ''}
<ellipse rx="${l * .9}" ry="2" fill="#3a1526" opacity=".18"/><rect x="${-l / 2}" y="${-h}" width="${l}" height="${h}" rx="2" fill="${c}"/><path d="M${-l / 2} ${-h + 9}l${l}-5v5l${-l} 5zM${-l / 2} ${-h + 20}l${l}-5v5l${-l} 5z" fill="#fff" opacity=".6"/><path d="M0 ${-h}v-5" stroke="#3a1526" stroke-width="1.400"/>
${e ? `<g class="feu"><path class="${i < 60 || sol ? 'flamme' : ''}" style="animation-delay:${-(i * 7 % 10) / 5}s" d="M0 ${-h - 20}q8.500 10 0 17-8.500-7 0-17z" fill="#ff9d2e"/><path d="M0 ${-h - 12}q4 5 0 9-4-4 0-9z" fill="#fff3b8"/></g>${neuve ? rep(8, k => `<path class="eclat" style="--a:${k * 45}deg" d="M0 -1.500v3" stroke="#ffe08a" stroke-width="3" stroke-linecap="round" transform="translate(0 ${-h - 11})"/>`) : ''}` : ''}</g>`;
}

export function gateau(total, neuves = 0) {
  const n = Math.min(total, PLEIN), trop = total - n, H = trop ? 434 : 392, pl = places(n), l = Math.max(3.6, 6.5 - Math.max(0, n - 30) / 25);
  const lumiere = Math.min(1, .16 + n / 30 * .84);
  const bougies = pl.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y).map(({ p, i }) => bougie(p, i, i < n, i < n && i >= total - neuves, l)).join('');
  const pose = SOL.slice(0, trop).map((p, k) => ({ ...p, i: total - Math.min(trop, SOL.length) + k }));
  const cuisine = pose.slice().sort((a, b) => a.y - b.y).map(p => bougie(p, p.i, true, p.i >= total - neuves, 7, true)).join('');
  const etageres = [12, 326].map(x => `<path d="M${x} 110h62v6h-62z" fill="#8a5a3c"/><path d="M${x + 8} 116h5v9zM${x + 54} 116h-5v9z" fill="#6b4230"/>`).join('');
  return { points: [...pl.slice(0, n).map((p, i) => ({ ...p, i })), ...pose].map(p => ({ i: p.i, x: p.x / 400, y: (p.y - 38) / H })), svg: `<svg viewBox="0 0 400 ${H}" aria-hidden="true"><defs>
<linearGradient id="g-ombre"><stop offset="0" stop-color="#2a0f3a" stop-opacity=".42"/><stop offset=".28" stop-color="#fff" stop-opacity=".14"/><stop offset=".55" stop-color="#2a0f3a" stop-opacity="0"/><stop offset="1" stop-color="#2a0f3a" stop-opacity=".5"/></linearGradient>
<radialGradient id="g-aura"><stop offset="0" stop-color="#ffe08a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
<radialGradient id="g-piece" cy=".42"><stop offset="0" stop-color="#ffb65c" stop-opacity=".8"/><stop offset="1" stop-color="#ff8f5c" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="${H}" fill="#33204f"/><path d="M0 330h400V${H}H0z" fill="#241539"/><g fill="#fff6e6" opacity=".5"><circle cx="38" cy="46" r="1.800"/><circle cx="84" cy="98" r="1.300"/><circle cx="352" cy="58" r="1.800"/><circle cx="318" cy="24" r="1.300"/><circle cx="372" cy="138" r="1.300"/><circle cx="26" cy="168" r="1.500"/></g>
<rect width="400" height="${H}" fill="url(#g-piece)" opacity="${lumiere.toFixed(2)}"/>
<ellipse cx="200" cy="378" rx="92" ry="9" fill="#120a20" opacity=".5"/><path d="M178 336h44l10 38q-32 9-64 0z" fill="#d9c3a0"/><ellipse cx="200" cy="318" rx="188" ry="39" fill="#d9c3a0"/><ellipse cx="200" cy="313" rx="188" ry="39" fill="${CREME}"/><ellipse cx="200" cy="313" rx="172" ry="34" fill="#e6d2b2"/>
${ETAGES.map(etage).join('')}
<path d="M182 122V74M218 122V74" stroke="#e0a016" stroke-width="3"/><text x="200" y="74" text-anchor="middle" font-size="50" fill="#a86a00" style="font-family:var(--title)" transform="translate(0 3)">30</text><text x="200" y="74" text-anchor="middle" font-size="50" fill="#ffc62e" style="font-family:var(--title)">30</text>
${bougies}${trop ? etageres + cuisine : ''}</svg>` };
}
