import { T, PLACES, NOMS, ACCUEIL, ETAPES, SORTIE, FAIRE } from './textes.js';
import { gateau } from './gateau.js';
import { MAISON, NUIT, SECRETS, CAISSE, POSTITS, SPOTS, VB } from './scenes.js';
import { creerZoom } from './zoom.js';
import { creerBulles } from './bulles.js';
import { AVANT, FACILE, DUR, SEUIL, FRISE, EXEMPLES, CACHEES, BONUS } from './contenu.js';
import { compter, disposer } from './nuage.js';
import { creerJeu, DUREE } from './jeu.js';
import { creerFete } from './fete.js';

const $ = id => document.getElementById(id);
const CLE = 'trente-ans:';
const store = {
  get(k) { try { return sessionStorage.getItem(CLE + k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(CLE + k, v); } catch { /* navigation privee */ } },
  del(k) { try { sessionStorage.removeItem(CLE + k); } catch { /* navigation privee */ } },
  // Tout oublier sauf la langue : prenom, e-mail, coches, cerises et brouillons
  vierge() { const l = this.get('lang'); try { Object.keys(sessionStorage).filter(k => k.startsWith(CLE)).forEach(k => sessionStorage.removeItem(k)); } catch { /* navigation privee */ } if (l) this.set('lang', l); },
};
if (store.get('person') === '') store.vierge(); // invite efface lors d'une visite precedente
// h() pose toujours le texte avec des noeuds texte : rien de ce qu'ecrivent les visiteurs n'est lu comme du HTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && k !== 'style') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(x => x != null && x !== false));
  return el;
}
const still = matchMedia('(prefers-reduced-motion: reduce)');

let lang = ['fr', 'en'].includes(store.get('lang')) ? store.get('lang') : (navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en';
const L = pair => pair[lang === 'fr' ? 0 : 1];
const t = (k, ...a) => { const v = L(T[k]); return typeof v === 'function' ? v(...a) : v; };

let data = null, failed = false, current = null;
const list = kind => (data?.entries ?? []).filter(e => e.kind === kind);
// Textes en cours : gardes sur l'appareil jusqu'a l'envoi, pour survivre a un rechargement de la page.
const drafts = {};
for (const k of ['livre', 'coffre', 'photos', 'year', 'mot']) { const v = store.get('brouillon_' + k); if (v) drafts[k] = v; }
const setDraft = (k, v) => { drafts[k] = v; if (v.trim()) store.set('brouillon_' + k, v); else store.del('brouillon_' + k); };
const dropDraft = (...ks) => ks.forEach(k => { delete drafts[k]; store.del('brouillon_' + k); });

/* ---------- Page ---------- */
function daysLeft() {
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  // Le jour ecrit dans openAt, quel que soit le fuseau du visiteur
  const [y, m, j] = data.openAt.slice(0, 10).split('-');
  return Math.round((new Date(y, m - 1, j) - day(new Date())) / 864e5);
}
function countText() {
  if (failed) return t('offline');
  if (!data) return t('loading');
  const n = daysLeft();
  return n > 0 ? t('days', n) : t('today');
}
const PLAYLIST = '../mymusic/index.html', brancher = creerBulles();
// La caisse a code de la cave et les post-it. Le code est verifie par le serveur
function cachettes(scene, pc) {
  const poser = (cls, aria, [x, y, w, hh], onclick) => {
    const b = h('button', { type: 'button', className: 'secret ' + cls, 'aria-label': t(aria), onclick });
    Object.assign(b.style, { left: pc((x + w / 2 - VB[0]) / VB[2]), top: pc((y + hh / 2 - VB[1]) / VB[3]), width: pc(w / VB[2]), height: pc(hh / VB[3]) });
    scene.append(b);
  };
  for (const [k, [x, y]] of Object.entries(POSTITS)) poser('note-mur', 'n_aria', [x - 3, y - 3, 18, 18], e => {
    const code = t('n_' + k).includes('**');
    pop('n_title', [h('p', { className: code ? 'chiffres' : 'griffonne' }, t('n_' + k)), h('button', { className: 'go', type: 'button', onclick: closePops }, t('close'))], e.currentTarget).classList.add('papier');
  });
  // Premier clic : la caisse se casse. Clic suivant : le coffre demande son code
  const caisse = scene.querySelector('.caisse');
  poser('ma-caisse', store.get('caisse_cassee') ? 'k_coffre' : 'k_aria', CAISSE, e => {
    if (store.get('caisse_cassee')) return ouvrirCaisse(e.currentTarget);
    store.set('caisse_cassee', 1); caisse.classList.add('casse');
    e.currentTarget.setAttribute('aria-label', t('k_coffre'));
  });
  if (store.get('caisse_cassee')) caisse.classList.add('casse', 'deja');
}
function ouvrirCaisse(retour) {
  // Le compte des erreurs survit a la fermeture du coffre : l'aide arrive a la cinquieme
  const rate = () => { const n = Number(store.get('caisse_rates') || 0) + 1; store.set('caisse_rates', String(n)); return n >= 5 ? 2 : n > 1 ? 1 : 0; };
  const essai = code => post('/api/caisse', { person: me, ...(code && { code }) });
  const err = h('p', { className: 'err', role: 'alert' }), ok = h('button', { className: 'go', type: 'submit' }, t('k_go'));
  const code = h('input', { type: 'text', inputMode: 'numeric', autocomplete: 'off', maxLength: 4, className: 'code', placeholder: '****', oninput: () => { code.value = code.value.replace(/\D/g, ''); } });
  const gagne = (r, neuf) => {
    if (!d.isConnected) return;
    d.classList.remove('rate');
    d.replaceChildren(h('h2', { id: 'pop-k_title', tabIndex: -1 }, t('k_oui')), h('img', { src: r.photo, alt: t('k_alt') }), h('p', { className: 'note' }, t('k_leg')),
      h('p', {}, h('b', {}, t('k_rang', r.rang))), h('p', {}, t(r.rang <= 3 ? 'k_biere' : 'k_bravo')), h('button', { className: 'go', type: 'button', onclick: () => d.close() }, t('close')));
    d.classList.add('tresor'); d.scrollTop = 0; d.querySelector('h2').focus();
    if (neuf) d.addEventListener('close', () => fete.pluie(), { once: true });
    bilan();
  };
  const envoyer = async e => {
    e.preventDefault(); if (ok.disabled) return;
    err.textContent = ''; d.classList.remove('rate');
    if (!/^\d{4}$/.test(code.value)) { err.textContent = t('k_e'); return code.focus(); }
    ok.disabled = true; ok.textContent = t('k_test');
    try {
      const r = await essai(code.value);
      if (r.rang) return gagne(r, true);
      err.textContent = t('k_non')[rate()]; void d.offsetWidth; d.classList.add('rate'); code.select();
    } catch (k) { if (typeof k !== 'string') console.error(k); err.textContent = t(typeof k === 'string' ? k : 'e_net'); }
    ok.disabled = false; ok.textContent = t('k_go');
  };
  const d = pop('k_title', [h('p', {}, t('k_why')), h('form', { noValidate: true, onsubmit: envoyer }, field(t('k_code'), code), err, ok, h('button', { className: 'link', type: 'button', onclick: () => d.close() }, t('close')))], retour);
  code.focus();
  // Note la decouverte de la caisse, et rouvre le diplome de ceux qui l'ont deja
  essai().then(r => { if (r.rang) gagne(r); }, () => {});
}
function secrets(scene, pc) {
  for (const [k, [x, y, w, hh]] of Object.entries(SECRETS)) {
    const el = k === 'radio' ? h('a', { href: PLAYLIST, target: '_blank', rel: 'noopener noreferrer' }) : h('button', { type: 'button' });
    el.className = 'secret';
    el.dataset.s = k; el.dataset.bulle = t(k === 'radio' && matchMedia('(pointer:coarse)').matches ? 'radio_doigt' : k);
    el.setAttribute('aria-label', k === 'radio' ? t('radio').split('\n')[0] + ', MyMusic' : t(k).split('\n').slice(0, 2).join('. '));
    Object.assign(el.style, { left: pc((x + w / 2 - VB[0]) / VB[2]), top: pc((y + hh / 2 - VB[1]) / VB[3]), width: pc(w / VB[2]), height: pc(hh / VB[3]) });
    if (k === 'grue') { el.dataset.mini = 'photos/grue.svg'; el.ouvrir = () => montrer('photos/grue.svg', t('grue_photo'), t('grue').split('\n')[0], true); }
    // Ce que l'invite a trouve, pour le guide. Une fois la grue vue, elle arrete d'appeler
    if (k === 'radio') el.ouvert = () => { store.set('vu_playlist', '1'); renderEtape(); };
    else { el.vu = () => { store.set('vu_grue', '1'); scene.classList.add('grue-vue'); renderEtape(); }; scene.classList.toggle('grue-vue', !!store.get('vu_grue')); }
    brancher(el); scene.append(el);
  }
}
function render() {
  document.documentElement.lang = lang;
  document.title = lang === 'fr' ? 'Les 30 ans de Sam' : 'Sam turns 30';
  $('lang').textContent = t('to_lang'); $('lang').lang = lang === 'fr' ? 'en' : 'fr';
  $('close').setAttribute('aria-label', t('close'));
  document.querySelector('h1').textContent = L(ACCUEIL.h1);
  document.querySelector('#loupe span').textContent = t('zoom_aide');
  for (const k of ['plus', 'moins']) document.querySelector('#loupe .' + k).setAttribute('aria-label', t('zoom_' + k));
  const scene = $('scene'), pc = n => n * 100 + '%';
  scene.innerHTML = `<svg viewBox="${VB.join(' ')}" aria-hidden="true">${MAISON}</svg>`;
  for (const p of PLACES) {
    const b = h('button', { className: 'spot', type: 'button', onclick: e => open(p, e.currentTarget) });
    b.dataset.p = p;
    const [x, y, w, hh] = SPOTS[p];
    Object.assign(b.style, { left: pc((x - VB[0]) / VB[2]), top: pc((y - VB[1]) / VB[3]), width: pc(w / VB[2]), height: pc(hh / VB[3]) });
    b.append(h('span', {}, L(NOMS[p]), h('small', {}, L(FAIRE[p]))));
    scene.append(b);
  }
  secrets(scene, pc); cachettes(scene, pc); cerises(scene, pc);
  renderCount(); marks(); renderMe();
}
/* ---------- Decor qui bouge quand on fait defiler ---------- */
// La molette et le doigt comptent aussi : sur grand ecran, la page tient sans defiler
let elan = 0, vu = 0, image = 0, avantY = scrollY, doigt = null;
function bouger() {
  vu += (elan - vu) * .09;
  const a = vu / 170, onde = (v, i) => Math.sin(v + i) - Math.sin(i);
  document.querySelectorAll('.rayon').forEach(r => r.setAttribute('transform', `rotate(${(onde(a, r.dataset.i * 1.7) * 9).toFixed(2)} ${r.dataset.o})`));
  document.querySelectorAll('.lanterne').forEach(l => l.setAttribute('transform', `translate(${(onde(a * .8, +l.dataset.i) * 12).toFixed(2)} ${(onde(a * 1.1, l.dataset.i * 2) * 9).toFixed(2)})`));
  document.querySelector('.nuage')?.setAttribute('transform', `translate(${(onde(a * .6, 0) * 9).toFixed(2)} 0)`);
  image = Math.abs(elan - vu) > .4 ? requestAnimationFrame(bouger) : 0;
}
function pousser(d) {
  if (still.matches || document.querySelector('dialog[open]')) return;
  elan += Math.max(-120, Math.min(120, d));
  image ||= requestAnimationFrame(bouger);
}
addEventListener('scroll', () => { pousser(scrollY - avantY); avantY = scrollY; }, { passive: true });
addEventListener('wheel', e => pousser(e.deltaY * (e.deltaMode ? 30 : 1) * .6), { passive: true });
addEventListener('touchstart', e => { doigt = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { const y = e.touches[0].clientY; if (doigt !== null) pousser(doigt - y); doigt = y; }, { passive: true });

/* ---------- Photos : grand format et cerises cachees ---------- */
const fete = creerFete(still), photo = $('photo');
function montrer(src, alt, legende, pano = false, aime = null) {
  photo.classList.toggle('pano', pano); if (photo.contains($('toast'))) document.body.append($('toast'));
  photo.replaceChildren(pano ? h('div', { className: 'defile', tabIndex: 0 }, h('img', { src, alt, width: 2000, height: 714 })) : h('img', { src, alt }), h('p', { id: 'plegende' }, legende),
    h('div', { className: 'row' }, ...[h('button', { type: 'button', className: 'go', onclick: () => photo.close() }, t('close')), aime && coeur(aime)].filter(Boolean)));
  if (!panel.open) history.pushState({ photo: 1 }, '');
  photo.showModal();
  if (pano) { const d = photo.querySelector('.defile'); d.scrollLeft = d.scrollWidth * .52 - d.clientWidth / 2; }
}
photo.addEventListener('click', e => { if (e.target === photo) photo.close(); });
photo.addEventListener('close', () => {
  if (history.state?.photo) { leaving = true; history.back(); }
  photo.apres?.(); photo.apres = null;
});
const vue = id => store.get('cerise_' + id), nbVues = () => CACHEES.filter(c => vue(c.id)).length;
const montrerCerise = c => montrer(`photos/c-${c.id}.svg`, L(c.alt), L(c.t), false, {
  id: 'cerise_' + c.id, name: L(c.t),
  get likes() { return data?.coeurs?.[this.id] ?? 0; }, set likes(n) { if (data) (data.coeurs ??= {})[this.id] = n; },
});
const montrerBonus = () => montrerCerise(BONUS);
const CERISE = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 26Q14 12 27 5Q27 16 29 24" fill="none" stroke="#2f7d5b" stroke-width="3"/><path d="M27 5q-12-5-17 3q10 5 17-3z" fill="#2f7d5b"/><circle cx="12" cy="29" r="8" fill="#d9203f" stroke="#8f1230" stroke-width="1.5"/><circle cx="29" cy="27" r="8" fill="#d9203f" stroke="#8f1230" stroke-width="1.5"/><circle cx="9.500" cy="26" r="2" fill="#fff"/><circle cx="26.500" cy="24" r="2" fill="#fff"/></svg>';
function cerises(scene, pc) {
  for (const c of CACHEES) {
    const b = h('button', { className: 'cerise', type: 'button', 'aria-label': t('cerise'), innerHTML: CERISE });
    const poser = () => { if (vue(c.id)) b.replaceChildren(h('img', { src: `photos/c-${c.id}.svg`, alt: '' })); };
    b.style.left = pc((c.x - VB[0]) / VB[2]); b.style.top = pc((c.y - VB[1]) / VB[3]);
    b.onclick = () => {
      const nouvelle = !vue(c.id); store.set('cerise_' + c.id, '1'); poser(); renderChasse(); renderEtape(); if (nouvelle) bilan();
      if (nouvelle && nbVues() === CACHEES.length) photo.apres = () => setTimeout(() => { montrerBonus(); photo.apres = fete.pluie; }, 250);
      montrerCerise(c);
    };
    poser(); scene.append(b);
  }
  renderChasse();
}
function renderChasse() {
  const n = nbVues();
  $('chasse').replaceChildren(n === CACHEES.length ? h('button', { type: 'button', className: 'link', onclick: montrerBonus }, t('chasse_fin')) : t('chasse', n, CACHEES.length));
}
const renderCount = () => { $('count').textContent = countText(); };
// Le gros bouton propose toujours la prochaine chose a faire
// Un vocal au telephone compte comme un message
const fait = p => !!store.get('fait_' + p) || (p === 'livre' && !!store.get('fait_tel'));
// Le guide : les messages, puis la cave et les jeux, puis les cerises, puis les petits details
const passees = new Set(), reste = moment => ETAPES.filter(e => e[2] === moment && !store.get(e[3]));
const etape = () => [...reste(1), ...reste(2)].find(e => !passees.has(e[3]));
function conseil(e) {
  if (e) return L(e[2] === 2 ? ACCUEIL.annexes : e[0] === 'livre' && !fait('livre') ? ACCUEIL.lead : ACCUEIL.messages);
  if (nbVues() < CACHEES.length) return L(ACCUEIL.cerises);
  const d = [['vu_playlist', 'd_playlist'], ['vu_grue', 'd_grue'], ['fait_caisse', 'd_coffre']].filter(([k]) => !store.get(k)).map(([, k]) => t(k));
  if (d.length) return [L(ACCUEIL.details), ...d].join(' ');
  return L(store.get('fin') === '2' ? ACCUEIL.tout : ACCUEIL.fini);
}
function renderEtape() {
  const e = etape();
  $('cta').textContent = L((e ?? SORTIE)[1]); $('lead').textContent = conseil(e);
  $('passer').textContent = t('passer'); $('passer').hidden = !e || e === ETAPES[0];
}
let versJeu = false; // les cacahuetes sont dans le deuxieme onglet de la salle de jeux
function aller(e, from) { versJeu = e[3] === 'joue_nuts'; open(e[0], from); versJeu = false; }
// Quand tout est fait : un merci, puis un double merci si le coffre a code est ouvert aussi
const SALLES = ['livre', 'tel', 'photos', 'mot', 'dessin', 'gateau', 'coffre'];
let bilanT, finT;
function bilan() { clearTimeout(bilanT); if (me) bilanT = setTimeout(verifier, 500); }
async function verifier() {
  let r; try { r = await post('/api/bilan', { person: me, cerises: nbVues() }); } catch { return; }
  for (const p of [...SALLES, 'quiz']) if (r.fait[p]) store.set('fait_' + p, '1');
  for (const g of ['quiz', 'nuts']) if (r.fait[g]) store.set('joue_' + g, '1');
  if (r.fait.caisse) store.set('fait_caisse', '1');
  marks();
  const tout = SALLES.every(p => r.fait[p] || store.get('fait_' + p)) && r.fait.quiz && r.fait.nuts && r.cerises >= CACHEES.length;
  if (!tout) return orienter();
  if ((store.get('fin') ?? '0') >= (r.fait.caisse ? '2' : '1')) return;
  const n = r.fait.caisse ? 2 : 1;
  tranquille(() => {
    store.set('fin', String(n)); renderEtape();
    pop('fin_' + n, [h('p', {}, t(`fin_${n}a`)), h('p', {}, h('b', {}, t(`fin_${n}b`))), h('button', { className: 'go', type: 'button', onclick: closePops }, t(`fin_${n}ok`))])
      .addEventListener('close', () => { fete.pluie(); if (n === 2) setTimeout(fete.pluie, 900); }, { once: true });
  });
}
// On attend que l'invite ait ferme ce qu'il regarde
function tranquille(fn) {
  clearInterval(finT);
  finT = setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]')) { clearInterval(finT); fn(); } }, 700);
}
// Une fois les messages laisses, puis une fois les pieces faites, on montre la suite. Une seule fois chacune
function orienter() {
  const n = reste(1).length ? 1 : reste(2).length ? 2 : 3;
  if (n === 1 || +(store.get('cap') ?? 1) >= n) return;
  tranquille(() => {
    store.set('cap', String(n));
    const va = cle => { closePops(); aller(ETAPES.find(e => e[3] === cle), $('cta')); };
    const b = (k, className, onclick) => h('button', { type: 'button', className, onclick }, t(k));
    const cave = !store.get('fait_coffre'), jeu = reste(2).find(e => e[0] !== 'coffre');
    if (n === 3) pop('cap_3', [h('p', {}, t('cap_3a', CACHEES.length - nbVues())), b('cap_3ok', 'go', closePops)]);
    else pop('cap_2', [cave && h('p', {}, t('cap_2a')), jeu && h('p', {}, t('cap_2b')),
      h('div', { className: 'row' }, ...[cave && b('cap_2ok', 'go', () => va('fait_coffre')), jeu && b('cap_2alt', cave ? 'alt' : 'go', () => va(jeu[3]))].filter(Boolean)), b('close', 'link', closePops)].filter(Boolean));
  });
}
// Coche verte sur les pieces ou le visiteur a deja laisse quelque chose
function marks() {
  renderEtape();
  document.querySelectorAll('.spot').forEach(b => {
    b.querySelector('.done')?.remove();
    if (store.get('fait_' + b.dataset.p)) b.querySelector('span').append(h('i', { className: 'done', role: 'img', 'aria-label': t('seen') }));
  });
}

$('lang').onclick = () => { lang = lang === 'fr' ? 'en' : 'fr'; store.set('lang', lang); render(); refresh(); };
$('me').onclick = () => welcome();
$('cta').onclick = e => aller(etape() ?? SORTIE, e.currentTarget);
$('passer').onclick = () => { const e = etape(); if (e) passees.add(e[3]); renderEtape(); };

/* ---------- Panneau ---------- */
const panel = $('panel');
let cleanup = [];
function open(place, from) {
  const already = panel.open;
  teardown(); current = place;
  $('ptitle').textContent = L(NOMS[place]);
  $('pbody').replaceChildren(h('p', {}, t('i_' + place)), ...VIEWS[place]());
  if (!already) { panel.showModal(); history.pushState({ piece: 1 }, ''); }
  requestAnimationFrame(() => document.querySelectorAll('[data-live]').forEach(el => el.shown?.()));
  $('pbody').scrollTop = 0;
  if (already) { $('ptitle').tabIndex = -1; return $('ptitle').focus(); }
  const a = from.getBoundingClientRect(), b = { x: panel.offsetLeft, y: panel.offsetTop };
  panel.style.setProperty('--ox', a.x + a.width / 2 - b.x + 'px');
  panel.style.setProperty('--oy', a.y + a.height / 2 - b.y + 'px');
}
$('close').onclick = () => panel.close();
// Fermer en touchant le fond, seulement si l'appui y a commence (pas apres un glissement)
let onBackdrop = false;
const outside = e => { const r = panel.getBoundingClientRect(); return e.target === panel && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
panel.addEventListener('pointerdown', e => { onBackdrop = outside(e); });
panel.addEventListener('click', e => { if (onBackdrop && outside(e)) panel.close(); });
const teardown = () => { cleanup.forEach(f => f()); cleanup = []; current = null; $('pbody').replaceChildren(); };
panel.addEventListener('close', () => { if (panel.open) return; teardown(); if (history.state?.piece) { leaving = true; history.back(); } });
// Le bouton retour du telephone ferme la piece au lieu de quitter le site
let leaving = false;
addEventListener('popstate', () => { if (leaving) leaving = false; else if (document.querySelector('dialog.pop[open]')) { [...document.querySelectorAll('dialog.pop[open]')].at(-1).close(); if (panel.open) history.pushState({ piece: 1 }, ''); } else if (photo.open) { photo.close(); if (panel.open) history.pushState({ piece: 1 }, ''); } else if (panel.open) panel.close(); });
if (history.state?.piece || history.state?.photo) history.replaceState(null, '');
let toastTimer;
function toast(msg) {
  const el = $('toast');
  (photo.open ? photo : panel.open ? panel : document.body).append(el); // un dialogue modal passe au-dessus de tout le reste
  el.textContent = msg; el.offsetWidth; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3500);
}
panel.addEventListener('close', () => { if (!panel.open) document.body.append($('toast')); });

/* ---------- Accueil : prenom et e-mail ---------- */
const hello = $('hello');
let me = store.get('person');
function renderMe() {
  const n = store.get('name') || '';
  $('me').hidden = !me; $('me').textContent = n; $('me').setAttribute('aria-label', `${n}, ${t('h_edit')}`);
}
const MAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;
const mailInput = value => h('input', { type: 'email', name: 'email', maxLength: 120, autocomplete: 'email', inputMode: 'email', enterKeyHint: 'go', value });
async function savePerson(name, email, site = '') {
  const r = await post('/api/people', { name, email, lang, site, id: me });
  me = r.id; store.set('person', me); store.set('name', name); store.set('email', email); renderMe();
  bilan(); // un e-mail deja connu ramene ce qui a ete fait sur un autre appareil
}
// A l'arrivee : le prenom seulement. Plus tard, le bouton du haut permet de changer prenom et e-mail
function welcome() {
  const first = !me, before = store.get('name') || '', err = h('p', { className: 'err', role: 'alert' });
  const name = nameInput(), trap = h('input', { name: 'site', tabIndex: -1, autocomplete: 'off' });
  const email = first ? null : mailInput(store.get('email') ?? '');
  const btn = h('button', { className: 'go', type: 'submit' }, t(first ? 'h_go' : 'h_save'));
  async function go(e) {
    e.preventDefault(); if (btn.disabled) return;
    const say = (k, el) => { err.textContent = t(k); el?.focus(); };
    err.textContent = '';
    const n = name.value.trim(), m = email?.value.trim() ?? '';
    if (n.length < 2) return say('e_name', name);
    if (m && !MAIL.test(m)) return say('e_email', email);
    btn.disabled = true; btn.textContent = t('sending');
    try {
      await savePerson(n, m, trap.value); hello.close();
      if (!first) { toast(t('h_ok')); refresh(); }
    } catch (k) { if (typeof k !== 'string') console.error(k); say(typeof k === 'string' ? k : 'e_net'); }
    btn.disabled = false; btn.textContent = t(first ? 'h_go' : 'h_save');
  }
  const corner = first
    ? h('button', { type: 'button', className: 'alt', lang: lang === 'fr' ? 'en' : 'fr', onclick: () => { $('lang').click(); welcome(); } }, t('to_lang'))
    : h('button', { type: 'button', className: 'alt', onclick: () => { store.set('name', before); hello.close(); } }, t('close'));
  hello.replaceChildren(h('div', { className: 'hhead' }, h('h2', { id: 'htitle' }, t(first ? 'h_title' : 'h_edit')), corner),
    h('form', { noValidate: true, onsubmit: go }, ...[
      h('div', {}, field(t('name'), name), h('p', { className: 'note' }, t('h_name'))),
      email && h('div', {}, field(t('h_email'), email), h('p', { className: 'note' }, t('h_why'))),
      first && h('p', { className: 'count' }, t('h_board')),
      first && h('p', { className: 'note' }, t('h_scores')),
      h('div', { className: 'trap', 'aria-hidden': 'true' }, trap), err, btn].filter(Boolean)));
  if (!hello.open) hello.showModal();
}
// L'e-mail est demande une seule fois, apres le premier envoi. Refuser ouvre une deuxieme pop-up, pour rire
const closePops = () => document.querySelectorAll('dialog.pop[open]').forEach(d => d.close());
function pop(titre, corps, retour) {
  const d = h('dialog', { className: 'pop' }, h('h2', { id: 'pop-' + titre }, t(titre)), ...corps);
  d.setAttribute('aria-labelledby', 'pop-' + titre);
  d.addEventListener('close', () => { d.remove(); if (retour?.isConnected) retour.focus(); });
  document.body.append(d); d.showModal(); return d;
}
let mailTimer;
function askEmail(delai) {
  if (!me || store.get('email') || store.get('email_vu')) return;
  clearTimeout(mailTimer);
  mailTimer = setTimeout(() => {
    if (!me || hello.open || photo.open || document.querySelector('dialog.pop[open]')) return;
    store.set('email_vu', '1');
    const err = h('p', { className: 'err', role: 'alert' }), ok = h('button', { className: 'go', type: 'submit' }, t('p_go')), mail = mailInput('');
    const envoyer = async e => {
      e.preventDefault(); if (ok.disabled) return;
      const m = mail.value.trim(); err.textContent = '';
      if (!MAIL.test(m)) { err.textContent = t('e_email'); return mail.focus(); }
      ok.disabled = true; ok.textContent = t('sending');
      try { await savePerson(store.get('name') || '', m); closePops(); toast(t('p_ok')); }
      catch (k) { if (typeof k !== 'string') console.error(k); err.textContent = t(typeof k === 'string' ? k : 'e_net'); }
      ok.disabled = false; ok.textContent = t('p_go');
    };
    pop('p_title', [h('p', {}, t('p_why')), h('form', { noValidate: true, onsubmit: envoyer }, field(t('h_email'), mail), err, ok,
      h('button', { className: 'link', type: 'button', onclick: () => certain(mail) }, t('p_skip')))]);
  }, delai);
}
function certain(mail) {
  const non = h('button', { className: 'go', type: 'button', onclick: () => d.close() }, t('p_no'));
  const d = pop('p_sure', [h('p', {}, t('p_sad')), h('div', { className: 'row' }, non, h('button', { className: 'alt', type: 'button', onclick: closePops }, t('p_yes')))], mail);
  d.classList.add('confirme'); non.focus();
}
hello.addEventListener('cancel', e => { if (!me) e.preventDefault(); });
hello.addEventListener('close', () => { if (!me && !hello.open) welcome(); });

/* ---------- Donnees ---------- */
let lastState = '';
async function refresh() {
  try {
    const r = await fetch('/api/state');
    if (!r.ok) throw 0;
    const txt = await r.text(); failed = false;
    if (txt === lastState) return renderCount(); // rien de neuf : on ne redessine pas
    lastState = txt; data = JSON.parse(txt);
  } catch { if (!data) failed = true; }
  renderCount();
  if (current) document.querySelectorAll('[data-live]').forEach(el => el.refresh());
}
const live = fn => {
  const el = h('div', { className: 'stack', 'data-live': '' });
  el.refresh = () => el.replaceChildren(...(data ? fn() : [h('p', {}, t(failed ? 'offline' : 'loading'))]).flat().filter(Boolean));
  el.refresh(); return el;
};
async function post(url, fields) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v != null) f.set(k, v, ...(v instanceof Blob ? [k] : []));
  let r;
  try { r = await fetch(url, { method: 'POST', body: f }); } catch { throw 'e_net'; }
  const out = await r.json().catch(() => ({}));
  if (r.ok) return out;
  // Invite efface par Sam entre-temps : il repart de zero, comme a sa premiere visite
  if (out.error === 'who') { store.vierge(); location.reload(); }
  throw { size: 'e_size', slow: 'e_slow', name: 'e_name', empty: 'e_empty', type: 'e_img', word: 'e_word', words: 'e_words', candles: 'e_candles', email: 'e_email' }[out.error] || 'e_net';
}
const send = (kind, fields) => post('/api/entries', { kind, person: me, ...fields });
// Enregistre un essai et l'annonce, avec un bouton pour reessayer en cas de coupure
function saveScore(fields, onId) {
  const p = h('p', { role: 'status' }), row = h('div', { className: 'row' }, p);
  const again = h('button', { type: 'button', className: 'alt', onclick: () => go() }, t('retry'));
  async function go() {
    p.textContent = t('saving'); again.remove();
    try {
      const r = await post('/api/plays', { person: me, ...await fields() });
      onId?.(r.id); p.textContent = t('saved', r.n); store.set('fait_quiz', '1'); marks(); refresh(); bilan();
    } catch { p.textContent = t('unsaved'); row.append(again); }
  }
  go(); return row;
}

/* ---------- Champs partages ---------- */
function field(label, el, key) {
  if (key) { el.value = drafts[key] ?? el.value; el.addEventListener('input', () => setDraft(key, el.value)); }
  return h('label', {}, label, el);
}
const nameInput = () => {
  const i = h('input', { name: 'name', maxLength: 40, autocomplete: 'name', autocapitalize: 'words', enterKeyHint: 'next', value: store.get('name') || '' });
  // Signer un envoi d'un autre prenom (un enfant, par exemple) ne renomme pas la session
  i.addEventListener('input', () => { if (!me) store.set('name', i.value.trim()); });
  return i;
};
async function shrink(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw 'e_img'; }
  for (const [side, q] of [[1400, .8], [1100, .7], [800, .6]]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size < 450_000) return blob;
  }
  throw 'e_size';
}
// Formulaire commun : prenom, contenu libre, erreur, bouton d'envoi
function makeForm(place, kind, extra, collect, done, room = place) {
  const err = h('p', { className: 'err', role: 'alert' });
  const btn = h('button', { className: 'go', type: 'submit' }, t('send_' + place));
  const name = nameInput(), trap = h('input', { name: 'site', tabIndex: -1, autocomplete: 'off' });
  const form = h('form', { noValidate: true }, h('div', {}, field(t('name'), name), !name.value && h('p', { className: 'note' }, t('name_hint'))), ...extra, h('div', { className: 'trap', 'aria-hidden': 'true' }, trap), err, h('div', { className: 'row' }, btn));
  form.err = k => { err.textContent = k ? t(k) : ''; };
  form.onsubmit = async e => {
    e.preventDefault(); if (btn.disabled) return;
    form.err('');
    if (name.value.trim().length < 2) { form.err('e_name'); return name.focus(); }
    btn.disabled = true; btn.textContent = t('sending');
    try {
      await send(kind, { name: name.value.trim(), site: trap.value, ...await collect() });
      await refresh(); store.set('fait_' + room, '1'); marks(); bilan();
      const here = form.isConnected, said = done?.(); if (here && said !== false) toast(t(typeof said === 'string' ? said : 'ok_' + place));
      askEmail(said === false ? 5000 : 1800);
    } catch (k) { if (typeof k !== 'string') console.error(k); form.err(typeof k === 'string' ? k : 'e_net'); }
    btn.disabled = false; btn.textContent = t('send_' + place);
  };
  return form;
}
function photoPicker(onErr) {
  let blob = null, url = null;
  const input = h('input', { type: 'file', accept: 'image/*', className: 'hide' });
  const prev = h('div', { className: 'prev' });
  const clear = () => { blob = null; if (url) URL.revokeObjectURL(url); url = null; input.value = ''; prev.replaceChildren(); };
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    onErr('');
    try {
      const b = await shrink(f); clear(); blob = b; url = URL.createObjectURL(b);
      prev.replaceChildren(h('div', { className: 'row' }, h('img', { src: url, alt: '' }), h('button', { type: 'button', className: 'alt', onclick: clear }, t('remove'))));
    } catch (k) { clear(); onErr(typeof k === 'string' ? k : 'e_img'); }
  };
  cleanup.push(clear);
  return { button: h('label', { className: 'alt' }, t('photo'), input), prev, clear, get: () => blob };
}
function recorder(onErr) {
  if (!navigator.mediaDevices || !window.MediaRecorder) return null;
  let blob = null, url = null, rec = null, timer, dead = false;
  const btn = h('button', { type: 'button', className: 'alt' }, t('rec')), prev = h('div');
  const clear = () => { blob = null; if (url) URL.revokeObjectURL(url); url = null; prev.replaceChildren(); };
  const stop = () => { if (rec?.state === 'recording') rec.stop(); };
  btn.onclick = async () => {
    if (rec) return stop();
    onErr(''); btn.disabled = true;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { btn.disabled = false; return onErr('nomic'); }
    btn.disabled = false;
    if (dead) return stream.getTracks().forEach(x => x.stop());
    clear();
    const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m));
    const parts = []; let s = 0;
    rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48000 });
    rec.ondataavailable = e => parts.push(e.data);
    rec.onstop = () => {
      clearInterval(timer); stream.getTracks().forEach(x => x.stop());
      const mime = rec.mimeType.split(';')[0]; rec = null; btn.textContent = t('rec');
      if (dead) return;
      blob = new Blob(parts, { type: mime }); url = URL.createObjectURL(blob);
      prev.replaceChildren(h('div', { className: 'row' }, h('audio', { controls: true, src: url }), h('button', { type: 'button', className: 'alt', onclick: clear }, t('remove'))));
    };
    rec.start(); const tick = () => { btn.textContent = `${t('stop')} (${s} s / 60)`; if (s++ >= 60) stop(); };
    tick(); timer = setInterval(tick, 1000);
  };
  cleanup.push(() => { dead = true; stop(); clear(); });
  return { btn, prev, clear, busy: () => !!rec, get: () => blob };
}
// avec : ce qu'on peut deposer ici. Le salon prend le texte, le telephone le vocal, le coffre les trois
function messageForm(place, kind, avec, after) {
  const err = k => form.err(k), big = kind === 'sealed';
  const text = avec.includes('texte') ? h('textarea', { maxLength: big ? 10000 : 500, className: big ? 'long' : '' }) : null, pic = avec.includes('photo') ? photoPicker(err) : null, voice = avec.includes('vocal') ? recorder(err) : null;
  const form = makeForm(place, kind, [text && field(t('msg'), text, place), (pic || voice) && h('div', { className: 'row' }, pic?.button, voice?.btn), pic?.prev, voice?.prev].filter(Boolean),
    () => {
      if (voice?.busy()) { voice.btn.focus(); throw 'e_rec'; }
      if (!text?.value.trim() && !pic?.get() && !voice?.get()) { (text ?? voice?.btn)?.focus(); throw 'e_vide_' + place; }
      return { text: text?.value.trim() ?? '', photo: pic?.get(), audio: voice?.get() };
    },
    () => {
      if (text) { text.value = ''; dropDraft(place); } pic?.clear(); voice?.clear(); return after?.();
    });
  return form;
}
// Onglets : les panneaux restent en place, un brouillon n'est jamais perdu en changeant d'onglet
function onglets(defs) {
  const n = defs.length, mark = h('i', { 'aria-hidden': 'true' }), id = 'o' + Math.random().toString(36).slice(2, 7);
  mark.style.width = `calc((100% - 8px) / ${n})`;
  const btns = defs.map((d, i) => {
    const lab = h('span', { 'data-live': '' }); lab.refresh = () => { lab.textContent = d.label(); }; lab.refresh();
    return h('button', { type: 'button', role: 'tab', id: id + i, 'aria-controls': id + 'p' + i, onclick: () => go(i), onkeydown: e => {
      const m = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (m) { go((i + m + n) % n); btns[(i + m + n) % n].focus(); }
    } }, lab);
  });
  const panes = defs.map((d, i) => h('div', { className: 'stack', role: 'tabpanel', id: id + 'p' + i, 'aria-labelledby': id + i }, d.view));
  let cur = -1;
  function go(i) {
    if (i === cur) return;
    defs[cur]?.leave?.(); cur = i;
    btns.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; panes[k].hidden = k !== i; });
    mark.style.transform = `translateX(${i * 100}%)`;
  }
  go(0);
  return { nodes: [h('div', { className: 'tabs', role: 'tablist' }, mark, btns), ...panes], go };
}
// Un coeur par personne. Le compte s'affiche tout de suite, puis le serveur confirme
const aimes = new Set(JSON.parse(store.get('coeurs') || '[]'));
function coeur(e) {
  const n = h('span'), b = h('button', { type: 'button', className: 'coeur' });
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S3 15 3 8.800A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9 2.300C21 15 12 20.500 12 20.500z"/></svg>'; b.append(n);
  const show = () => { const on = aimes.has(e.id); n.textContent = e.likes || ''; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', t('coeur', e.likes, e.name)); };
  const poser = on => { on ? aimes.add(e.id) : aimes.delete(e.id); store.set('coeurs', JSON.stringify([...aimes])); };
  let busy = false;
  b.onclick = async () => {
    if (busy) return; busy = true;
    const on = !aimes.has(e.id), avant = e.likes;
    poser(on); e.likes = Math.max(0, avant + (on ? 1 : -1)); show();
    if (on && !still.matches) b.firstChild.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    try { e.likes = (await post('/api/likes', { person: me, entry: e.id, on: on ? 1 : 0 })).n; } catch (k) { poser(!on); e.likes = avant; toast(t(typeof k === 'string' ? k : 'e_net')); }
    busy = false; show();
  };
  show(); return b;
}
const pied = e => h('div', { className: 'pied' }, h('b', {}, e.name), coeur(e));
const tilt = id => (parseInt(id.slice(0, 4), 16) % 5 - 2) * .7;
const NOTE = ['#ffe36e', '#ffc2cf', '#b9ecdf', '#d9ccff', '#ffd0a1'];
function postit(e) {
  const p = e.text && h('p', {}, e.text), long = e.text.length > 220 || e.text.split('\n').length > 7;
  if (long) p.className = 'clamp';
  const more = long && h('button', { type: 'button', className: 'link', 'aria-expanded': 'false', onclick: () => { const o = p.classList.toggle('clamp'); more.textContent = t(o ? 'more' : 'less'); more.setAttribute('aria-expanded', !o); } }, t('more'));
  const el = h('article', {}, ...[...media(e), p, more, pied(e)].filter(Boolean));
  el.style.setProperty('--n', NOTE[parseInt(e.id.slice(4, 8), 16) % NOTE.length]); el.style.setProperty('--t', tilt(e.id) + 'deg');
  return el;
}
// Le telephone : on voit combien de vocaux attendent, mais seul Sam peut les ecouter (page privee)
function repondeur() {
  const combine = h('div', { className: 'combine', innerHTML: '<svg viewBox="0 0 300 70" aria-hidden="true"><path d="M20 64q-14 0-14-15Q8 4 150 4t144 45q0 15-14 15h-46q-13 0-13-13v-9q-32-8-71-8t-71 8v9q0 13-13 13z" fill="#e8486b"/><path d="M40 26Q80 13 150 13t110 13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/></svg>' });
  return live(() => { const n = data.vocaux ?? 0; return [h('div', { className: 'phone' }, combine, h('div', { className: 'ecran' }, h('b', {}, String(n).padStart(2, '0')), h('p', {}, t('vm_new', n))))]; });
}
// Classement : le meilleur score de chaque invite, calcule par le serveur
function classement(game, fmt) {
  return live(() => {
    const best = data.boards[game];
    return [h('h3', {}, t('board')), best.length ? h('ol', { className: 'board' }, best.map(e => h('li', {}, h('span', {}, `${1 + best.findIndex(b => b.score === e.score)}. ${e.name}`), h('b', {}, fmt(e.score))))) : h('p', {}, t('none_quiz'))];
  });
}
const slide = el => { if (!still.matches) el.animate([{ opacity: 0, transform: 'translateX(24px)' }, {}], { duration: 220, easing: 'ease-out' }); };
const melange = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quiz() {
  const box = h('div', { className: 'stack' }), top = () => { $('pbody').scrollTop = 0; };
  const go = (k, f, alt) => h('button', { type: 'button', className: alt ? 'alt' : 'go', onclick: f }, t(k));
  const intro = () => box.replaceChildren(h('p', {}, t('quiz_rule', 10, SEUIL)), h('div', { className: 'row' }, go('start', () => debut())), classement('quiz', n => n + '/20'));
  // Chaque partie est enregistree des le depart, puis completee. suite : 1 (juste) ou 0 (faux) par question
  let essai = null, suite = '';
  function debut() { suite = ''; essai = post('/api/plays', { person: me, game: 'quiz' }).then(r => r.id, () => null); partie(AVANT, 0); }
  function partie(qs, base) {
    let i = 0, score = 0; const hard = qs === DUR, avant = qs === AVANT; // avant : la question bonus
    const ask = () => {
      const q = qs[i], out = h('p', { role: 'status' }), title = h('h3', { className: 'big', tabIndex: -1 }, L(q.q));
      const fill = h('i'); fill.style.transform = `scaleX(${i / qs.length})`;
      const next = h('button', { type: 'button', className: 'go', hidden: true, onclick: () => { i++; i < qs.length ? ask() : fin(); } }, t(avant || i + 1 < qs.length ? 'next' : 'end'));
      const opts = melange(q.r).map(r => { const b = h('button', { type: 'button', onclick: () => {
        if (!next.hidden) return;
        const ok = r === q.r[0]; if (ok) score++; suite += ok ? 1 : 0;
        opts.forEach(o => { o.b.setAttribute('aria-disabled', 'true'); if (o.r === q.r[0]) o.b.classList.add('yes'); else if (o.r === r) o.b.classList.add('no'); });
        out.textContent = t(ok ? 'right' : 'wrong') + (q.mot ? ' ' + L(q.mot) : ''); fill.style.transform = `scaleX(${(i + 1) / qs.length})`;
        next.hidden = false; next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
      } }, L(r)); return { b, r }; });
      const body = h('div', { className: 'stack' }, title, h('div', { className: 'opts' }, opts.map(o => o.b)), out, h('div', { className: 'row' }, next));
      box.replaceChildren(h('p', {}, avant ? t('q_bonus') : (hard ? t('hard') + ', ' : '') + (hard ? t('qn', i + 1, qs.length).toLowerCase() : t('qn', i + 1, qs.length))), h('div', { className: 'prog' }, fill), body);
      top(); title.focus({ preventScroll: true }); slide(body);
    };
    const fin = () => {
      // Le bonus est note en tete du detail : b (juste) ou x (faux)
      if (avant) { suite = score ? 'b' : 'x'; return partie(FACILE, score); }
      const pts = base + score, win = !hard && pts >= SEUIL;
      const detail = suite, sauve = saveScore(async () => ({ game: 'quiz', id: await essai, detail }), id => { essai = Promise.resolve(id); });
      box.replaceChildren(h('p', { className: 'big', role: 'status' }, hard ? `${pts}/20` : `${pts}/10`),
        h('p', {}, hard ? t('v_hard', pts) : win ? t('unlocked') : t('locked', SEUIL)), sauve,
        h('div', { className: 'row' }, win && go('go_hard', () => partie(DUR, pts)), go('again', () => debut(), true)),
        classement('quiz', n => n + '/20'));
      top();
    };
    ask();
  }
  intro(); return box;
}
function cacahuetes() {
  const cv = h('canvas', { className: 'jeu', role: 'img', tabIndex: 0, 'aria-label': t('g_canvas') }), pts = h('b', {}, t('pts', 0)), tps = h('b', {}, t('g_time', DUREE)), after = h('div', { className: 'stack' });
  const btn = h('button', { type: 'button', className: 'go' }, t('g_start')), cache = h('div', { className: 'cache' }, btn);
  const jeu = creerJeu(cv, { onScore: n => { pts.textContent = t('pts', n); }, onTime: n => { const v = t('g_time', n); if (tps.textContent !== v) tps.textContent = v; }, onEnd: n => {
    cache.hidden = false; btn.textContent = t('again');
    after.replaceChildren(h('p', { className: 'big', role: 'status' }, t('pts', n)), saveScore(() => ({ game: 'nuts', score: n })));
  } });
  btn.onclick = () => { after.replaceChildren(); cache.hidden = true; jeu.start(); cv.focus({ preventScroll: true }); cv.scrollIntoView({ block: 'center' }); };
  const stop = () => { if (jeu.on) { jeu.stop(); cache.hidden = false; tps.textContent = t('g_time', DUREE); pts.textContent = t('pts', 0); } };
  const vis = () => { if (document.hidden) stop(); }; document.addEventListener('visibilitychange', vis);
  cleanup.push(() => { jeu.stop(); document.removeEventListener('visibilitychange', vis); });
  return { stop, el: h('div', { className: 'stack' }, h('p', {}, t('g_rule')), h('p', {}, t('g_points')), h('div', { className: 'score' }, pts, tps), h('div', { className: 'arene' }, cv, cache), after, classement('nuts', n => t('pts', n))) };
}
const media = e => [
  e.photo && h('img', { src: e.photo, alt: '', loading: 'lazy' }),
];

/* ---------- Les pieces ---------- */
// Le gateau : la derniere bougie s'allume sous les yeux, et toucher une flamme dit a qui elle est
let nbBougies = null;
function gateauVivant(c) {
  const neuves = nbBougies === null ? 0 : Math.max(0, c.length - nbBougies); nbBougies = c.length;
  const { svg, points } = gateau(c.length, neuves), nom = h('span', { className: 'flamme-nom', hidden: true });
  const boite = h('div', { className: 'gateau' }, h('div', { innerHTML: svg }), nom);
  const dire = p => { nom.textContent = c[p.i].name; nom.hidden = false; nom.style.top = p.y * 100 + '%'; nom.style.left = Math.min(82, Math.max(18, p.x * 100)) + '%'; };
  boite.onclick = e => {
    const r = boite.getBoundingClientRect(); let vise = null, d = 30;
    points.forEach(p => { const q = Math.hypot(e.clientX - r.left - p.x * r.width, e.clientY - r.top - p.y * r.height); if (q < d) { d = q; vise = p; } });
    if (vise) dire(vise); else nom.hidden = true;
  };
  if (neuves) dire(points.at(-1));
  return boite;
}
// Un prenom une seule fois, avec son nombre de bougies
function prenoms(c) {
  const m = new Map();
  for (const { name } of c) { const k = name.toLocaleLowerCase(); m.set(k, { name, n: (m.get(k)?.n || 0) + 1 }); }
  return [...m.values()].map(p => p.n > 1 ? `${p.name} ×${p.n}` : p.name).join(', ');
}

// Le message entre dans le coffre, la porte se ferme, la roue tourne, puis le merci
const COFFRE = `<svg class="porte" viewBox="0 0 240 190" aria-hidden="true"><path d="M56 172v14M184 172v14" stroke="#3d4a5c" stroke-width="20"/><rect x="24" y="8" width="192" height="166" rx="10" fill="#3d4a5c"/><rect x="40" y="24" width="160" height="134" rx="4" fill="#24121f"/>
<g class="lettre"><rect x="84" y="70" width="72" height="48" rx="4" fill="#fff6e6"/><path d="M86 73l34 26 34-26" fill="none" stroke="#3a1526" stroke-width="3"/><circle cx="120" cy="99" r="7" fill="#d9203f"/></g>
<g class="battant"><rect x="40" y="24" width="160" height="134" rx="4" fill="#566a82"/><path d="M52 40v24M52 118v24" stroke="#3d4a5c" stroke-width="8"/><g class="roue"><circle cx="120" cy="91" r="36" fill="#ffc62e"/><circle cx="120" cy="91" r="23" fill="#3d4a5c"/><path d="M120 55v72M84 91h72" stroke="#ffc62e" stroke-width="8"/></g></g></svg>`;
function scelle() {
  const titre = h('h3', { tabIndex: -1 }, t('s_title', store.get('name') || ''));
  $('pbody').replaceChildren(h('div', { className: 'scelle' }, h('div', { innerHTML: COFFRE }), h('div', { className: 'merci' }, titre, h('p', {}, t(daysLeft() > 0 ? 's_text' : 's_late')),
    h('button', { type: 'button', className: 'go', onclick: () => panel.close() }, t('s_home')),
    h('button', { type: 'button', className: 'link', onclick: e => open('coffre', e.currentTarget) }, t('s_more')))));
  $('pbody').scrollTop = 0; titre.focus({ preventScroll: true });
}

const VIEWS = {
  livre: () => {
    const form = messageForm('livre', 'message', ['texte'], () => { o.go(1); $('pbody').scrollTop = 0; return 'ok_wall'; });
    const cave = h('div', { className: 'count' }, h('p', {}, t('to_cave')), h('div', { className: 'row' }, h('button', { type: 'button', className: 'alt', onclick: e => open('coffre', e.currentTarget) }, t('go_cave'))));
    const mur = () => list('message').filter(e => e.text || e.photo);
    const o = onglets([
      { label: () => t('tab_write'), view: [form, cave] },
      { label: () => t('tab_wall', mur().length), view: live(() => mur().length ? [h('div', { className: 'mur' }, mur().map(postit))] : [h('p', {}, t('none_livre'))]) },
    ]);
    return o.nodes;
  },
  tel: () => [repondeur(), navigator.mediaDevices && window.MediaRecorder ? messageForm('tel', 'message', ['vocal'], () => { $('pbody').scrollTop = 0; return 'ok_phone'; }) : h('p', {}, t('norec'))],
  coffre: () => [h('p', {}, t('i2_coffre')), live(() => [h('div', { className: 'count' }, h('p', { className: 'big' }, t('sealed', data.sealed)), h('p', {}, daysLeft() > 0 ? countText() : t('opened')))]), messageForm('coffre', 'sealed', ['texte', 'photo', 'vocal'], () => { if (current === 'coffre') scelle(); return false; })],
  mot: () => {
    const w = h('input', { maxLength: 20, autocomplete: 'off', autocapitalize: 'none', enterKeyHint: 'send' });
    const ul = h('ul', { className: 'nuage' }), tot = h('p'), vide = h('p', {}, t('none_mot')), flou = h('p', { className: 'count' }, t('mot_flou')), box = h('div', { className: 'stack', 'data-live': '' }, vide, flou, ul, tot);
    box.refresh = box.shown = () => { const m = list('word'); vide.hidden = m.length > 0; ul.hidden = tot.hidden = !m.length;
      // Le nuage reste flou tant que l'invite n'a pas donne son mot, pour ne pas l'influencer
      const cache = !store.get('fait_mot'); ul.classList.toggle('flou', cache); ul.setAttribute('aria-hidden', cache); flou.hidden = !cache || !m.length; if (m.length) { tot.textContent = t('words', m.length); disposer(ul, compter(m)); } };
    const re = () => box.refresh(); addEventListener('resize', re); document.fonts?.ready.then(() => { if (box.isConnected) re(); }); cleanup.push(() => removeEventListener('resize', re));
    const form = makeForm('mot', 'word', [field(t('word'), w, 'mot')], () => {
      const v = w.value.trim(); if (!/^[\p{L}\p{M}\p{N}'’-]{2,20}$/u.test(v)) { w.focus(); throw 'e_word'; } return { text: v };
    }, () => { w.value = ''; dropDraft('mot'); box.refresh(); document.activeElement?.blur(); box.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); });
    const bas = [form, h('p', { className: 'note' }, t('mot_hint'))];
    return store.get('fait_mot') ? [box, ...bas] : [...bas, box];
  },
  photos: () => {
    const text = h('textarea', { maxLength: 500, className: 'court' }), pic = photoPicker(k => form.err(k));
    const year = h('select', {}, Array.from({ length: 31 }, (_, i) => h('option', { value: 2027 - i }, String(2027 - i))));
    const form = makeForm('photos', 'memory', [h('div', { className: 'row' }, pic.button), pic.prev, field(t('year'), year, 'year'), field(t('memory'), text, 'photos')],
      () => { if (!pic.get()) throw 'e_photo'; return { text: text.value.trim(), num: year.value, photo: pic.get() }; },
      () => { text.value = ''; pic.clear(); dropDraft('photos', 'year'); invites.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); });
    // Deux frises separees : celle de Sam, et celle des souvenirs des invites
    const frise = (annees, contenu, cls = '') => h('ol', { className: 'years' + cls }, annees.map(y => h('li', {},
      h('div', { className: 'fanion' }, h('time', {}, String(y)), h('small', {}, t('age', y - 1997))), h('div', { className: 'stack' }, contenu(y)))));
    const annees = l => [...new Set(l)].sort((a, b) => a - b);
    const carte = f => h('div', { className: f.photo ? 'cadre' : 'mot' }, f.photo && h('button', { type: 'button', 'aria-label': `${t('agrandir')} : ${f.alt ? L(f.alt) : f.an}`, onclick: () => montrer(f.photo, f.alt ? L(f.alt) : '', L(f.t)) }, h('img', { src: f.photo, alt: '', loading: 'lazy' })), h('p', {}, L(f.t)));
    const invites = live(() => {
      const mem = list('memory');
      return mem.length ? [frise(annees(mem.map(m => m.num)), y => mem.filter(m => m.num === y).map(m => h('div', { className: 'mem stack' + (m.photo ? ' pola' : '') }, m.photo && h('button', { type: 'button', className: 'zoom', 'aria-label': `${t('agrandir')} : ${m.name}, ${m.num}`, onclick: () => montrer(m.photo, '', m.text || m.name) }, h('img', { src: m.photo, alt: '', loading: 'lazy' })), m.audio && h('audio', { src: m.audio, controls: true, preload: 'none' }), m.text && h('p', {}, m.text), pied(m))), ' invites')] : [h('p', {}, t('none_photos'))];
    });
    const o = onglets([
      { label: () => t('tab_frise'), view: [EXEMPLES && h('p', { className: 'note' }, t('sample_frise')), live(() => [frise(annees(FRISE.map(f => f.an)), y => FRISE.filter(f => f.an === y).map(carte))]),
        h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onclick: () => { o.go(1); $('pbody').scrollTop = 0; } }, t('partage')))].filter(Boolean) },
      { label: () => t('tab_souvenirs', list('memory').length), view: [h('h3', {}, t('partage')), h('p', {}, t('partage_txt')), form, invites] },
    ]);
    return o.nodes;
  },
  sortie: () => {
    const rien = !fait('livre') && !fait('coffre');
    return [h('div', { className: 'adieu' }, h('div', { innerHTML: NUIT }), h('h3', {}, t('x_title', store.get('name') || '')),
      ['x_p1', 'x_p2', 'x_p3', 'x_p4'].map(k => h('p', {}, t(k))), h('p', { className: 'signe' }, 'Sam')),
    h('div', { className: 'stack' }, rien && h('p', {}, t('x_rien')), h('div', { className: 'row' },
      rien && h('button', { type: 'button', className: 'go', onclick: e => open('livre', e.currentTarget) }, L(ETAPES[0][1])),
      h('button', { type: 'button', className: rien ? 'alt' : 'go', onclick: () => panel.close() }, t('x_stay'))))];
  },
  gateau: () => [live(() => {
    const c = list('candle').reverse();
    return [gateauVivant(c), h('p', { className: 'big' }, t('candles', c.length)), c.length > 0 && h('p', { className: 'note' }, t('candles_aide')), c.length > 0 && h('p', { className: 'names' }, prenoms(c))];
  }), makeForm('gateau', 'candle', [], () => ({}), () => { $('pbody').scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); })],
  quiz: () => {
    const jeu = cacahuetes();
    const o = onglets([{ label: () => t('tab_quiz'), view: quiz() }, { label: () => t('tab_game'), view: jeu.el, leave: jeu.stop }]);
    if (versJeu) o.go(1);
    return o.nodes;
  },
  dessin: () => {
    const cv = h('canvas', { width: 900, height: 600, role: 'img', 'aria-label': t('canvas') }), g = cv.getContext('2d');
    const cols = ['#1b1b1b', '#d9324f', '#f58a1b', '#ffc62e', '#2f8f4e', '#1f6fd0', '#7a5cc9', '#ffffff'];
    const strokes = drafts.strokes ??= []; let col = cols[0], size = 10, line = null;
    const paint = () => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 600); g.lineCap = g.lineJoin = 'round';
      for (const s of strokes) { g.strokeStyle = s.c; g.lineWidth = s.w; g.beginPath(); g.moveTo(...s.p[0]); for (const p of s.p) g.lineTo(...p); g.stroke(); }
    };
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.x) * 900 / r.width, (e.clientY - r.y) * 600 / r.height]; };
    cv.onpointerdown = e => { if (line || e.button) return; cv.setPointerCapture(e.pointerId); line = { c: col, w: size, p: [at(e)], id: e.pointerId }; strokes.push(line); paint(); };
    cv.onpointermove = e => { if (!line || e.pointerId !== line.id) return; for (const m of e.getCoalescedEvents?.() ?? [e]) line.p.push(at(m)); paint(); };
    cv.onpointerup = cv.onpointercancel = () => { line = null; };
    const pick = (els, el) => els.forEach(x => x.setAttribute('aria-pressed', x === el));
    const cb = cols.map(c => { const b = h('button', { type: 'button', 'aria-label': `${t('colour')} ${cols.indexOf(c) + 1}`, onclick: () => { col = c; pick(cb, b); } }); b.style.setProperty('--c', c); return b; });
    const sb = [4, 10, 26].map(w => { const d = h('i'); d.style.width = d.style.height = w * .8 + 'px'; const b = h('button', { type: 'button', className: 'alt size', 'aria-label': `${t('brush')} ${w}`, onclick: () => { size = w; pick(sb, b); } }, d); return b; });
    pick(cb, cb[0]); pick(sb, sb[1]); paint();
    const act = (k, f) => h('button', { type: 'button', className: 'alt', onclick: () => { f(); paint(); } }, t(k));
    let cleared = null;
    const form = makeForm('dessin', 'drawing', [], async () => {
      if (!strokes.length) throw 'e_draw';
      return { photo: await new Promise(r => cv.toBlob(r, 'image/jpeg', .85)) };
    }, () => { strokes.length = 0; paint(); });
    return [h('div', { className: 'stack' }, h('div', { className: 'row pal' }, cb), cv, h('div', { className: 'row' }, sb,
      act('undo', () => { if (!strokes.length && cleared) { strokes.push(...cleared); cleared = null; } else strokes.pop(); }),
      act('clear', () => { if (strokes.length) cleared = strokes.splice(0); }))), form,
    live(() => { const d = list('drawing'); return d.length ? [h('div', { className: 'wall' }, d.map(e => h('figure', {}, h('img', { src: e.photo, alt: '', loading: 'lazy' }), h('figcaption', {}, pied(e)))))] : [h('p', {}, t('none_dessin'))]; })];
  },
};

render();
const montrerDans = creerZoom($('vue'), $('scene'), still);
/* ---------- Le grimpeur de la grue appelle depuis le bord de l'ecran quand il est hors champ ---------- */
function appeler() {
  const el = document.querySelector('[data-s=grue]'), a = $('appel');
  const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, bord = 40;
  const dedans = x > 12 && x < innerWidth - 12 && y > 12 && y < innerHeight - 12;
  a.hidden = !me || dedans || !!store.get('vu_grue') || !!document.querySelector('dialog[open]');
  if (a.hidden) return;
  const ax = Math.max(bord, Math.min(innerWidth - bord, x)), ay = Math.max(96, Math.min(innerHeight - bord, y));
  a.style.left = ax + 'px'; a.style.top = ay + 'px';
  a.style.setProperty('--vers', Math.atan2(y - ay, x - ax) + 'rad');
}
$('appel').onclick = () => {
  const el = document.querySelector('[data-s=grue]');
  montrerDans(el); $('appel').hidden = true;
  // Une fois arrive, la bulle s'ouvre toute seule
  setTimeout(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })), 750);
};
$('appel').hidden = true; setInterval(appeler, 300);
refresh();
bilan();
if (!me) welcome();
else if (drafts.livre || drafts.coffre || drafts.photos) toast(t('draft'));
setInterval(() => { if (!document.hidden) { const playing = [...document.querySelectorAll('audio')].some(a => !a.paused); if (!playing) refresh(); } }, 60000);
