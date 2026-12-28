// La maison, dessinee en SVG. Chaque piece : [x, y, largeur, hauteur] dans le viewBox.
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const flags = (x0, y0, x1, y1, sag, n, cols) => `<path d="M${x0} ${y0}Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + sag * 2} ${x1} ${y1}" fill="none" stroke="#3a1526" stroke-width="2"/>` + rep(n, i => {
  const t = (i + .5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + 4 * sag * t * (1 - t);
  return `<path d="M${x - 9} ${y}h18l-9 20z" fill="${cols[i % cols.length]}"/>`;
});
const C = ['#e8486b', '#ffc62e', '#1c84a0', '#fff6e6', '#7a5cc9'];
const candle = (x, y, c = '#fff6e6', h = 20) => `<rect x="${x - 3}" y="${y - h}" width="6" height="${h}" fill="${c}"/><path d="M${x} ${y - h - 15}q7 9 0 14q-7-5 0-14z" fill="#ffc62e"/>`;

// Lyon la nuit, pendant la fete des Lumieres
const S = '#141031', F = '#2b2563', OR = '#ffcf6b';
const fourviere = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-50 6V-60H-36L0-90 36-60H50V6zM-1.500-88v-17h3v17zM-6-100H6v3H-6zM62 6v-30h40V6z" fill="${S}"/>
<path d="M18-60V-92h18v32zM15-92h24v-4H15zM19-96q8-11 16 0z" fill="${S}"/><path d="M24-68v-13a3 3 0 0 1 6 0v13z" fill="${OR}"/><path d="M20.500-100Q23-110 21-117 22-121 23.300-125 23-132 27-132.500 31-132 30.700-125 32-121 33-117 31-110 33.500-100z" fill="${S}"/><path d="M23-119Q18-115 16.500-109L20-110 24-114zM31-119Q36-115 37.500-109L34-110 30-114z" fill="${S}"/><path d="M-36-60H36L0-90z" fill="${F}"/><circle cy="-70" r="6" fill="${OR}"/>
${[-52, 52].map(t => `<path d="M${t - 11} 6V-94h22V6zM${t - 15}-94l2-9h26l2 9zM${t - 13}-103v-10l5 5 3-8 5 6 5-6 3 8 5-5v10z" fill="${S}"/><path d="M${t - 7} 6V-90h14V6z" fill="${F}"/><path d="M${t - 3}-64v-17a3 3 0 0 1 6 0v17zM${t - 3}-34v-17a3 3 0 0 1 6 0v17z" fill="${OR}"/><path d="M${t - 13}-98h26" stroke="${OR}" stroke-width="2" stroke-dasharray="3 3"/>`).join('')}
<path d="M-38-54H38" stroke="${OR}" stroke-width="2.500" stroke-dasharray="4 4"/><path d="M-30-14v-20a7 7 0 0 1 14 0v20zM-8-6v-34a8 8 0 0 1 16 0v34zM16-14v-20a7 7 0 0 1 14 0v20zM76-6v-10a4 4 0 0 1 8 0v10z" fill="${OR}"/><path d="M0-6v-42M-8-28H8" stroke="${S}" stroke-width="1.500"/><path d="M-60 6H108V12H-66z" fill="${S}"/></g>`;
const metal = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${S}" stroke-width="3.500"><path d="M-17 4L-3-104M17 4L3-104M-13-26H13M-9-56H9M-13-26L9-56M13-26L-9-56M-9-56L5-84M9-56L-5-84M-17 4L13-26M17 4L-13-26"/><path d="M-8-104H8M0-104v-34" stroke-width="5"/><circle cy="-140" r="4" fill="#ff6b7d" stroke="none"/></g>`;
const toits = (x0, n) => rep(n, i => { const x = x0 + i * 46, h = 34 + (i * 29) % 37, y = 632 - h; return `<path d="M${x} 634V${y}l7-13h32l7 13V634zM${x + 30} ${y - 8}v-15h7v15z" fill="${S}"/>${i % 3 ? `<path d="M${x + 10 + i % 2 * 14} ${606 + i % 4 * 3}h7v9h-7z" fill="${OR}" opacity=".8"/>` : ''}`; });
// Fenetres allumees : grille reguliere dont on saute quelques cases
const vitres = (x, y, cols, rows, dx, dy, c = OR) => rep(cols * rows, i => (i * 7 + (i / cols | 0) * 3) % 5 < 2 ? `<rect x="${x + i % cols * dx}" y="${y + (i / cols | 0) * dy}" width="5" height="7" fill="${c}"/>` : '');
// Le Crayon (cylindre et pyramide), Incity (sommet en biais et antenne), To-Lyon
const TOURS = `<path d="M-196 634V404h38v-16h46V634z" fill="#1e194a"/>${vitres(-187, 416, 6, 16, 12, 13, '#6b60ad')}
<path d="M-90 634V340l70-38V634z" fill="#241f56"/><path d="M-90 340l70-38v11l-70 38z" fill="#8fe3ff"/><path d="M-28 306v-60" stroke="#241f56" stroke-width="7"/><circle cx="-28" cy="244" r="4.500" fill="#ff6b7d"/>${vitres(-81, 362, 5, 20, 12, 13, '#7d72c4')}
<g transform="translate(-34 0)"><path d="M36 634V346q27-10 54 0V634z" fill="${F}"/><path d="M46 634V343M57 634V341M69 634V341M80 634V343" stroke="${S}" stroke-width="2.500"/><path d="M36 347q27-10 54 0v8q-27-10-54 0z" fill="#ff7eb6"/><path d="M38 341L63 288l25 53q-25-9-50 0z" fill="${OR}"/><path d="M63 288l25 53q-12-4-25-4z" fill="#e59a3c"/>
${rep(18, i => i % 3 === 1 ? '' : `<rect x="${[49, 60.5, 72][i % 3]}" y="${368 + i * 13}" width="5.500" height="8" fill="${OR}"/>`)}</g>`;
const rond = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0V-40h6V0z" fill="#0d1a2b"/><circle cy="-62" r="25" fill="#123a45"/><circle cx="-16" cy="-46" r="17" fill="#123a45"/><circle cx="17" cy="-45" r="16" fill="#123a45"/></g>`;
const cypres = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-3 0V-10Q-15-14-11-46-7-84 0-112 7-84 11-46 15-14 3-10V0z" fill="#0f2f3b"/>`;
// Lumignon : le petit verre colore qu'on pose aux fenetres le 8 decembre
const lum = (x, y, i) => { const c = ['#ff5d73', '#ffb02e', '#4fc3f7', '#6fe0a0', '#c78bff'][i % 5]; return `<g class="lum"><circle class="halo" cx="${x}" cy="${y - 10}" r="17" fill="${c}" opacity=".28"/><path d="M${x - 7} ${y - 15}h14l-2.500 15h-9z" fill="${c}"/><path class="flamme" style="animation-delay:${-(i * 7 % 10) / 5}s" d="M${x} ${y - 23}q7 9 0 15-7-6 0-15z" fill="#fff3b8"/></g>`; };
const lanterne = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="24" fill="${c}" opacity=".22"/><ellipse rx="13" ry="14" fill="${c}"/><path d="M-5-13q-6 13 0 26M5-13q6 13 0 26M0-14v28" fill="none" stroke="#fff6e6" stroke-width="1.500" opacity=".7"/><path d="M-6-16H6v4H-6zM-5 12H5v4H-5z" fill="#3a1526"/></g>`;
const rayons = (x, y) => [[-330, -230, '#ff7eb6'], [-150, -70, '#ffcf6b'], [20, 100, '#6fe0e8'], [190, 300, '#c78bff']].map(([a, b, c], i) => `<path class="rayon" data-o="${x} ${y}" data-i="${i}" d="M${x} ${y}L${x + a * 2.6} ${y - 1612}H${x + b * 2.6}z" fill="${c}" opacity=".16"/>`).join('');
const LYON = `${rep(26, i => `<circle cx="${-620 + (i * 173) % 1700}" cy="${8 + (i * 37) % 72}" r="${1.500 + i % 3 * .6}" fill="#fff6e6" opacity=".75"/>`)}
<path d="M-2000 634V575Q-700 585-420 560T-110 520T110 540V634z" fill="#4a4388"/>
<g class="large">${rayons(748, 204)}<circle cx="748" cy="160" r="120" fill="#ffd98a"/><path d="M560 634V262Q640 252 760 252T960 274Q1150 330 1330 470T2600 590V634z" fill="#3f3880"/>${metal(925, 268, 1.150)}${fourviere(738, 250, 1.420)}
<text x="748" y="314" font-family="Figtree,sans-serif" font-weight="800" font-size="27" letter-spacing="3" fill="#ffe08a">MERCI</text></g>
<g class="petit">${rayons(692, 150)}<circle cx="694" cy="126" r="88" fill="#ffd98a"/><path d="M560 634V224Q650 204 780 214Q900 226 1000 330V634z" fill="#3f3880"/>${fourviere(692, 212, 1.080)}</g>
${toits(-1200, 23)}${TOURS}${toits(768, 34)}
${cypres(724, 634, 1.900)}${cypres(752, 634, 1.350)}${rond(800, 634, 1.250)}${rond(62, 634, .95)}${rond(-226, 634, 1.150)}${cypres(-262, 634, 1.050)}
${[[540, 24, 1], [646, 14, .75], [-90, 44, 1.050], [885, 70, 1]].map(([x, y, z]) => `<path class="etoile" transform="translate(${x} ${y}) scale(${z})" d="M0-11Q1.500-1.500 11 0 1.500 1.500 0 11-1.500 1.500-11 0-1.500-1.500 0-11z" fill="#fff3b8"/>`).join('')}<g class="lanterne" data-i="0">${lanterne(286, 26, .85, '#ff9d5c')}</g><g class="lanterne" data-i="1">${lanterne(334, -6, .6, '#ff7eb6')}</g><g class="lanterne" data-i="2">${lanterne(482, 8, .75, '#ffcf6b')}</g>`;
// Panneaux solaires vus de profil, sur la pente gauche seulement
const SOLAIRE = `<g transform="translate(62 254) rotate(-35.150)" stroke="${S}">${[250, 296, 342].map(u => `<path d="M${u + 7} 1v-7M${u + 33} 1v-11" stroke-width="3"/><path d="M${u} -6L${u + 40}-12" stroke-width="5"/>`).join('')}</g>`;

// Fenetres vues de profil : vitre bleue dans le mur, rebord court et rambarde en fer forge
const profil = (x, y, k, i) => `<g transform="translate(${x} ${y}) scale(${k} 1)"><path d="M-12-80H1V0H-12z" fill="#7fd0f0" stroke="#3a1526" stroke-width="2.500"/><path d="M-8-52l6-14M-8-18l6-14" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/><path d="M-12-41H1" stroke="#3a1526" stroke-width="2.500"/><path d="M-12 0H18v5H-12z" fill="#fff6e6" stroke="#3a1526" stroke-width="2"/></g>${lum(x + k * 4, y, i)}<g transform="translate(${x} ${y}) scale(${k} 1)" fill="none" stroke="#fff6e6" stroke-width="2" stroke-linecap="round"><path d="M1-19H16M1-6H16" stroke-width="1.800"/><path d="M16 0V-23" stroke-width="3"/><circle cx="16" cy="-25" r="2.200" fill="#fff6e6" stroke="none"/></g>`;

export const MAISON = `${LYON}
<rect x="-2000" y="636" width="4800" height="900" fill="#17142f"/>
<rect x="-2000" y="630" width="4800" height="14" fill="#2a7a72"/>
${rep(9, i => `<ellipse cx="${[70, 150, 650, 735, 90, 700, 60, 745, 160][i]}" cy="${[700, 780, 700, 790, 830, 835, 760, 720, 840][i]}" rx="${12 + i % 3 * 5}" ry="8" fill="#2a2550"/>`)}
<g class="nuage"><g transform="translate(-20 -22) scale(1.16)"><path d="M72 118a30 30 0 0 1 2-60a40 40 0 0 1 72-18a34 34 0 0 1 58 24a27 27 0 0 1-4 54z" fill="#fff"/><path d="M96 78h44M150 78h34M82 96h30M122 96h62" stroke="#e98bb0" stroke-width="7" stroke-linecap="round"/></g></g>
<path d="M560 70h50v120h-50z" fill="#c43d6b"/><path d="M552 62h66v18h-66z" fill="#7d2748"/>
<circle class="fumee" cx="590" cy="38" r="13" fill="#fff" opacity=".75"/><circle class="fumee" cx="612" cy="16" r="18" fill="#fff" opacity=".6"/>
${SOLAIRE}
<path d="M400 16L62 254h676z" fill="#c43d6b"/><path d="M400 62L150 244h500z" fill="#ffe3b0"/>
<path d="M92 244h616v398H92z" fill="#fff6e6"/>
<g><path d="M330 244v-104h100v104" fill="none" stroke="#7b4a2b" stroke-width="7"/><rect x="322" y="128" width="116" height="82" fill="#fff" stroke="#7b4a2b" stroke-width="5"/>
<path d="M325 131h110v76H325z" fill="#bfe0ee"/><circle cx="412" cy="148" r="9" fill="#ffc62e"/>
<path d="M325 207v-17q26-8 44-34 5-5 11 0 20 27 55 35v16z" fill="#1c84a0"/><path d="M349 179q12-10 20-23 5-5 11 0 9 13 21 22-7 3-12-2-6 7-13 0-7 8-14 1-6 5-13 2z" fill="#fff"/>
<path d="M371 155v-10h7v10z" fill="#fff" stroke="#3a1526" stroke-width="1.500"/><path d="M373 145v-11h3v11z" fill="#e8486b"/><path d="M352 207q26-6 12-12t12-13" fill="none" stroke="#fff6e6" stroke-width="2.500"/>
<circle cx="480" cy="196" r="17" fill="#e8486b"/><path d="M462 244q18-62 36 0z" fill="#7a5cc9"/>
<path d="M258 244v-28h42v28z" fill="#1c84a0"/><path d="M268 216l-7-34M280 216v-42M291 216l8-32" stroke="#7b4a2b" stroke-width="5"/><circle cx="260" cy="178" r="6" fill="#e8486b"/><circle cx="280" cy="170" r="6" fill="#ffc62e"/><circle cx="300" cy="180" r="6" fill="#7a5cc9"/></g>
<rect x="104" y="254" width="290" height="180" fill="#f4b32c"/><rect x="406" y="254" width="290" height="180" fill="#7a5cc9"/>
<rect x="104" y="446" width="290" height="184" fill="#1c84a0"/><rect x="406" y="446" width="290" height="184" fill="#e98bb0"/>
<g><rect x="104" y="418" width="290" height="16" fill="#8f5a18"/>
${[[126, 276, 54, 66, '#1c84a0'], [192, 270, 74, 52, '#e8486b'], [278, 280, 44, 58, '#fff6e6'], [334, 272, 46, 46, '#7a5cc9'], [200, 334, 58, 46, '#fff6e6']].map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#3a1526" stroke-width="5"/><circle cx="${x + w / 2}" cy="${y + h * .42}" r="${h * .17}" fill="#3a1526"/><path d="M${x + w * .22} ${y + h - 4}q${w * .28}-${h * .5} ${w * .56} 0z" fill="#3a1526"/>`).join('')}
<path d="M330 418v-52h44v52" fill="none" stroke="#8f5a18" stroke-width="7"/><path d="M352 366v-24" stroke="#2a7a72" stroke-width="5"/><circle cx="352" cy="338" r="13" fill="#2a7a72"/></g>
<g><rect x="406" y="418" width="290" height="16" fill="#4b3590"/>
<path d="M436 374h136v16H436z" fill="#2a7a72"/><path d="M430 366h148v10H430zM448 390v28M560 390v28" stroke="#3a1526" stroke-width="7" fill="#3a1526"/><circle cx="480" cy="360" r="7" fill="#fff"/><circle cx="530" cy="360" r="7" fill="#e8486b"/>
<path d="M612 418V292q0-14 14-14h42q14 0 14 14v126z" fill="#e8486b"/><rect x="622" y="296" width="50" height="42" fill="#3a1526"/><path d="M632 326h8v-8h8v-8h10" stroke="#ffc62e" stroke-width="5" fill="none"/><path d="M618 350h58l-6 16h-46z" fill="#ffc62e"/>
<circle cx="500" cy="302" r="31" fill="#fff6e6"/><circle cx="500" cy="302" r="21" fill="#e8486b"/><circle cx="500" cy="302" r="10" fill="#ffc62e"/><path d="M503 299l28-20" stroke="#3a1526" stroke-width="4"/></g>
<g><rect x="104" y="614" width="290" height="16" fill="#0f5168"/><ellipse cx="236" cy="616" rx="112" ry="9" fill="#ffc62e"/>
<path d="M142 540q0-22 22-22h118q22 0 22 22v66H142z" fill="#e8486b"/><path d="M128 556q18-8 24 10v14h142v-14q6-18 24-10v52H128z" fill="#c72f54"/>
<path d="M352 612v-104" stroke="#3a1526" stroke-width="5"/><path d="M330 508l12-36h20l12 36z" fill="#ffc62e"/>
<rect x="196" y="556" width="46" height="30" rx="2" fill="#fff6e6"/><path d="M219 556v30M202 565h11M202 573h11M226 565h11M226 573h11" stroke="#3a1526" stroke-width="2"/>
<rect x="124" y="451" width="86" height="60" fill="#fff6e6" stroke="#3a1526" stroke-width="3"/><circle cx="192" cy="466" r="6" fill="#ffc62e"/><path d="M134 508v-29l3-4h9l3 4v7h8v-10l5-20 5 20v10h9v-13h3v-4h3v4h4v-4h3v4h3v35z" fill="#3a1526"/><path d="M160 508v-7a5 5 0 0 1 10 0v7z" fill="#ffc62e"/><circle cx="165" cy="492" r="3.500" fill="#ffc62e"/></g>
<g><rect x="406" y="614" width="290" height="16" fill="#94406f"/>
<rect x="426" y="552" width="250" height="62" fill="#fff6e6"/><rect x="420" y="542" width="262" height="12" fill="#3a1526"/><path d="M510 556v56M592 556v56" stroke="#e3c79b" stroke-width="4"/>
<rect x="500" y="506" width="104" height="36" fill="#7a5cc9"/><rect x="520" y="480" width="64" height="28" fill="#ffc62e"/><path d="M500 514q13 14 26 0t26 0 26 0 26 0v-8H500z" fill="#fff6e6"/>
<path d="M444 502h28l-4 40h-20z" fill="#2a1218"/><path d="M443 498q15-7 30 0l-1 12h-28z" fill="#fff6e6"/>
${candle(534, 480, '#e8486b', 16)}${candle(552, 480, '#1c84a0', 18)}${candle(570, 480, '#e8486b', 16)}
<path d="M428 474h54M632 474h48" stroke="#3a1526" stroke-width="5"/><rect x="434" y="458" width="14" height="16" fill="#1c84a0"/><rect x="456" y="454" width="18" height="20" fill="#e8486b"/><circle cx="656" cy="462" r="11" fill="#1c84a0"/></g>
<path d="M394 254h12v376h-12zM92 434h616v12H92z" fill="#fff6e6"/>
<path d="M178 642h444v192H178z" fill="#3a1526"/><path d="M190 654h420v168H190z" fill="#8a6f86"/>
${rep(4, r => rep(8, i => `<rect x="${194 + i * 53 - (r % 2) * 0}" y="${658 + r * 41}" width="47" height="35" fill="${(i + r) % 3 ? '#7d6279' : '#94798f'}"/>`))}
<g><path d="M318 700h164v112H318z" fill="#3d4a5c"/><path d="M328 710h144v92H328z" fill="#566a82"/><circle cx="400" cy="756" r="30" fill="#ffc62e"/><circle cx="400" cy="756" r="19" fill="#3d4a5c"/><path d="M400 726v60M370 756h60" stroke="#ffc62e" stroke-width="6"/><path d="M332 812v10M468 812v10" stroke="#3d4a5c" stroke-width="16"/>
<path d="M212 822v-92h72v92M212 760h72M212 792h72" stroke="#17142f" stroke-width="7" fill="none"/>${rep(6, i => `<circle cx="${225 + i % 3 * 23}" cy="${748 + (i > 2 ? 32 : 0)}" r="8" fill="${i % 2 ? '#2a7a72' : '#c43d6b'}"/>`)}
<path d="M520 822v-46h62v46z" fill="#7b4a2b"/><path d="M520 798h62" stroke="#3a1526" stroke-width="4"/></g>
<path d="M650 762v-48a38 38 0 0 1 76 0v48z" fill="#3a1526"/><path d="M658 762v-46a30 30 0 0 1 60 0v46z" fill="#ffc62e"/><path d="M658 762v-46a30 30 0 0 1 12-24l22 14v56z" fill="#c43d6b"/><path d="M658 718a30 30 0 0 1 60 0z" fill="#fff6e6"/><path d="M688 718V688M688 718l-21-21M688 718l21-21M688 718l-28-9M688 718l28-9" stroke="#3a1526" stroke-width="2.500"/><path d="M651 718h7v44h-7zM718 718h7v44h-7zM648 714h80v6h-80z" fill="#fff6e6"/><circle cx="685" cy="738" r="3.5" fill="#ffc62e"/>
<rect x="660" y="652" width="56" height="20" rx="4" fill="#1f7a4d"/><path d="M669 662h30m-8-6 9 6-9 6" fill="none" stroke="#fff6e6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
${profil(92, 366, -1, 0)}${profil(92, 556, -1, 3)}${profil(708, 366, 1, 1)}${profil(708, 556, 1, 4)}${[[114, 434], [134, 434], [386, 434], [418, 434], [690, 434], [54, 646], [78, 646], [722, 646], [746, 646]].map(([x, y], i) => lum(x, y, i)).join('')}${rep(16, i => lum(-30 - i * 42, 646, i))}${rep(14, i => lum(790 + i * 42, 646, i + 2))}
${flags(92, 248, 400, 24, 26, 9, C)}${flags(400, 24, 708, 248, 26, 9, C)}`;

export const VB = [40, 0, 720, 860];
export const SPOTS = { mot: [54, 10, 200, 160], dessin: [250, 100, 320, 144], photos: [104, 254, 290, 180], quiz: [406, 254, 290, 180], livre: [104, 446, 290, 184], gateau: [406, 446, 290, 184], coffre: [190, 654, 420, 168], sortie: [620, 646, 136, 144] };
// La sortie : la maison de nuit, fenetres allumees et porte ouverte
const fen = (x, y) => `<g class="fen"><rect x="${x}" y="${y}" width="34" height="34" fill="#ffc62e"/><path d="M${x + 17} ${y}v34M${x} ${y + 17}h34" stroke="#3a1526" stroke-width="3"/></g>`;
export const NUIT = `<svg viewBox="0 0 320 200" aria-hidden="true"><rect width="320" height="200" rx="14" fill="#2a1f4f"/><circle cx="268" cy="40" r="18" fill="#fff6e6"/><circle cx="260" cy="35" r="16" fill="#2a1f4f"/>
${rep(11, i => `<circle cx="${[24, 58, 92, 40, 215, 236, 296, 226, 18, 76, 300][i]}" cy="${[28, 54, 22, 88, 26, 70, 88, 104, 120, 112, 124][i]}" r="${1.4 + i % 3 * .5}" fill="#fff6e6"/>`)}
<path d="M0 168h320v18a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14z" fill="#1d4a3c"/><path d="M151 168h22l26 32h-74z" fill="#ffc62e" opacity=".55"/>
<rect x="196" y="42" width="16" height="34" fill="#7d2039"/><path d="M92 90 162 34l70 56z" fill="#b8344f"/><rect x="102" y="90" width="120" height="78" fill="#7a5cc9"/>
${fen(112, 98)}${fen(178, 98)}<circle class="fen" cx="162" cy="70" r="9" fill="#ffc62e"/><path d="M151 168v-32a11 11 0 0 1 22 0v32z" fill="#ffc62e"/><path d="M151 168v-32a11 11 0 0 1 4-8l10 6v34z" fill="#3a1526"/></svg>`;
