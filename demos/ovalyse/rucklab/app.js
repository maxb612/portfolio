import {
  ACTIONS, PAR_ID, PAR_TOUCHE, formatTemps, idYoutube, lireTemps, minuteMatch,
  score, statistiques, trier, versCsv,
} from './logique.js';
import { lecteurChrono, lecteurFichier, lecteurYoutube } from './lecteurs.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const el = (balise, props = {}, ...enfants) => {
  const n = Object.assign(document.createElement(balise), props);
  n.append(...enfants);
  return n;
};
const RECUL = 4; // secondes montrées avant l'action qu'on revoit

let match = null;
let lecteur = null;
let choisie = null; // identifiant de l'action à placer sur le terrain
let ajouts = []; // pour Ctrl + Z : [liste, identifiant]
let vue = 'stats';

/* ---------- Messages ---------- */

function toast(texte, annuler) {
  const t = el('div', { className: 'toast' }, el('span', { textContent: texte }));
  if (annuler) t.append(el('button', { type: 'button', textContent: 'Annuler', onclick: () => { t.remove(); annuler(); } }));
  $('#toasts').append(t);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => t.remove(), annuler ? 8000 : 4500);
}

/* ---------- Sauvegarde : une écriture à la fois, on réessaie en cas d'échec ---------- */

const enAttente = new Map();
let ecriture = null;

function etatSauvegarde(texte, erreur = false) {
  $('#sauvegarde').textContent = texte;
  $('#sauvegarde').classList.toggle('en-erreur', erreur);
}
function sauver() {
  if (!match) return;
  if (lecteur?.pret) match.position = Math.floor(lecteur.temps);
  enAttente.set(match.id, JSON.stringify(match));
  ecriture ??= vider().finally(() => { ecriture = null; });
}
async function vider() {
  while (enAttente.size) {
    const [id, corps] = enAttente.entries().next().value;
    try {
      const r = await fetch(`/api/matchs/${id}`, { method: 'PUT', body: corps, headers: { 'Content-Type': 'application/json' } });
      if (!r.ok) throw new Error((await r.json()).erreur);
      if (enAttente.get(id) === corps) enAttente.delete(id);
      etatSauvegarde('Enregistré');
    } catch {
      etatSauvegarde('Non enregistré : relance Ovalyse', true);
      await new Promise((ok) => setTimeout(ok, 2500));
    }
  }
}
addEventListener('beforeunload', (e) => { if (enAttente.size) e.preventDefault(); });

/* ---------- Accueil ---------- */

async function ouvrirAccueil() {
  if (match) { sauver(); await Promise.race([ecriture, new Promise((ok) => setTimeout(ok, 1500))]); }
  lecteur?.detruire();
  lecteur = match = null;
  $('#ecran').replaceChildren();
  $('#analyse').hidden = true;
  $('#accueil').hidden = false;
  document.title = 'RuckLab';
  let matchs;
  try {
    matchs = await (await fetch('/api/matchs')).json();
  } catch {
    toast('Matchs introuvables : relance Ovalyse avec lancer.cmd.');
    return;
  }
  matchs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#aucun-match').hidden = matchs.length > 0;
  $('#liste-matchs').replaceChildren(...matchs.map((m) => {
    const s = score(m);
    const date = m.date ? new Date(`${m.date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const n = m.actions.length;
    return el('li', {}, el('button', { type: 'button', onclick: () => ouvrirMatch(m.id) },
      el('span', { textContent: m.equipes.A.nom }),
      el('b', { textContent: `${s.A} – ${s.B}` }),
      el('span', { textContent: m.equipes.B.nom }),
      el('small', { textContent: [m.competition, date, `${n} action${n > 1 ? 's' : ''}`].filter(Boolean).join(', ') })));
  }));
}

/* ---------- Fiche du match (création et modification) ---------- */

const fiche = $('#fiche');
const form = $('#fiche-form');
let modifie = false;

function ouvrirFiche(m) {
  modifie = !!m;
  form.reset();
  const c = form.elements;
  c.nomA.value = m?.equipes.A.nom ?? '';
  c.nomB.value = m?.equipes.B.nom ?? '';
  c.couleurA.value = m?.equipes.A.couleur ?? '#1f4fa3';
  c.couleurB.value = m?.equipes.B.couleur ?? '#c4302b';
  c.competition.value = m?.competition ?? '';
  c.date.value = m ? m.date : new Date().toLocaleDateString('sv');
  c.source.value = m?.source.type ?? 'fichier';
  c.lien.value = m?.source.lien ?? '';
  $('#fiche-titre').textContent = m ? 'Modifier le match' : 'Nouveau match';
  $('#fiche-valider').textContent = m ? 'Enregistrer' : 'Créer le match';
  $('#fiche-erreur').textContent = '';
  montrerLien();
  fiche.showModal();
}
function montrerLien() { $('#bloc-lien').hidden = form.elements.source.value !== 'youtube'; }
form.addEventListener('change', montrerLien);
$('#fiche-fermer').onclick = () => fiche.close();
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const c = form.elements;
  const type = c.source.value;
  const source = { type };
  const refuser = (texte) => { $('#fiche-erreur').textContent = texte; };
  if (!c.nomA.value.trim() || !c.nomB.value.trim()) return refuser('Donne un nom aux deux équipes.');
  if (type === 'youtube') {
    source.lien = c.lien.value.trim();
    source.video = idYoutube(source.lien);
    if (!source.video) return refuser('Ce lien YouTube n\'est pas reconnu. Copie l\'adresse de la page de la vidéo.');
  }
  const infos = {
    equipes: {
      A: { nom: c.nomA.value.trim(), couleur: c.couleurA.value },
      B: { nom: c.nomB.value.trim(), couleur: c.couleurB.value },
    },
    competition: c.competition.value.trim(),
    date: c.date.value,
  };
  fiche.close();
  if (modifie) {
    const change = match.source.type !== type || match.source.video !== source.video;
    if (change) match.position = 0;
    Object.assign(match, infos, change ? { source } : {});
    if (change) installerLecteur();
    sauver();
    toutAfficher();
  } else {
    afficherMatch({
      version: 1, id: `${infos.date || 'match'}-${crypto.randomUUID().slice(0, 8)}`, ...infos, source,
      reperes: { debut1: null, debut2: null }, inverse: false, position: 0, actions: [], possessions: [],
    });
    sauver();
  }
});

/* ---------- Ouverture d'un match ---------- */

async function ouvrirMatch(id) {
  try {
    // Une version pas encore écrite sur le disque est plus récente que le fichier.
    if (enAttente.has(id)) return afficherMatch(JSON.parse(enAttente.get(id)));
    const r = await fetch(`/api/matchs/${id}`);
    if (!r.ok) throw new Error();
    afficherMatch(await r.json());
  } catch {
    toast('Impossible d\'ouvrir ce match.');
  }
}
function afficherMatch(m) {
  match = m;
  choisie = null;
  ajouts = [];
  etatSauvegarde('');
  $('#accueil').hidden = true;
  $('#analyse').hidden = false;
  installerLecteur();
  toutAfficher();
  montrerVue(vue);
}
function installerLecteur() {
  lecteur?.detruire();
  const { type, video, fichier } = match.source;
  const { position } = match;
  $('#vitesse').value = '1';
  $('#bloc-vitesse').hidden = type === 'chrono';
  $('#caler').hidden = type !== 'chrono';
  if (type === 'youtube') lecteur = lecteurYoutube($('#ecran'), { id: video, position });
  else if (type === 'chrono') lecteur = lecteurChrono($('#ecran'), { position });
  else lecteur = lecteurFichier($('#ecran'), { nom: fichier, choisir: () => $('#fichier').click() });
}
$('#fichier').onchange = (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f || match?.source.type !== 'fichier') return;
  if (match.source.fichier && match.source.fichier !== f.name && match.actions.length) {
    toast('Le nom du fichier a changé : vérifie que les actions tombent au bon moment.');
  }
  match.source.fichier = f.name;
  lecteur.charger(f, match.position);
  sauver();
};

/* ---------- Marquage ---------- */

function maintenant() {
  if (lecteur?.pret) return Math.round(lecteur.temps * 10) / 10;
  toast('Charge d\'abord la vidéo du match.');
  return null;
}
function ajouter(liste, element) {
  match[liste].push(element);
  ajouts.push([liste, element.id]);
  sauver();
  toutAfficher();
}
function marquer(type, equipe) {
  const t = maintenant();
  if (t === null) return;
  choisie = crypto.randomUUID();
  ajouter('actions', { id: choisie, t, equipe, type });
  const bouton = $(`[data-type="${type}"][data-equipe="${equipe}"]`);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    bouton.animate([{ backgroundColor: '#f4bd1a', transform: 'scale(.96)' }, { transform: 'none' }], { duration: 250, easing: 'ease-out' });
  }
}
function ballon(equipe) {
  const t = maintenant();
  if (t === null || (ballonA(t) === equipe)) return;
  ajouter('possessions', { id: crypto.randomUUID(), t, equipe });
}
/** Équipe qui a le ballon au temps t. undefined si rien n'est encore marqué. */
function ballonA(t) {
  const { debut2 } = match.reperes;
  const p = trier(match.possessions).findLast((x) => x.t <= t);
  if (p && debut2 !== null && p.t < debut2 && t >= debut2) return null;
  return p?.equipe;
}
function retirer(liste, id) {
  const i = match[liste].findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [x] = match[liste].splice(i, 1);
  ajouts = ajouts.filter((a) => a[1] !== id);
  if (choisie === id) choisie = null;
  sauver();
  toutAfficher();
  return x;
}
function annuler() {
  const dernier = ajouts.at(-1);
  if (!dernier) return toast('Rien à annuler depuis l\'ouverture du match.');
  const x = retirer(...dernier);
  toast(`Annulé : ${x.type ? PAR_ID.get(x.type).nom : 'possession'} à ${formatTemps(x.t)}`);
}
function supprimer(a) {
  const m = match;
  retirer('actions', a.id);
  toast(`${PAR_ID.get(a.type)?.nom} supprimé de la liste`, () => {
    if (match !== m) return toast('Ce match est fermé : l\'action ne peut plus être remise.');
    match.actions.push(a);
    choisie = a.id;
    sauver();
    toutAfficher();
  });
}
function revoir(a) {
  choisie = a.id;
  // En mode Chrono, le temps suit une vidéo extérieure : on ne le déplace pas.
  if (match.source.type !== 'chrono') {
    if (lecteur.pret) lecteur.aller(a.t - RECUL);
    else toast('Charge d\'abord la vidéo du match.');
  }
  toutAfficher();
}

/* ---------- Affichage ---------- */

function toutAfficher() {
  const s = score(match);
  document.title = `${match.equipes.A.nom} – ${match.equipes.B.nom}, RuckLab`;
  for (const e of ['A', 'B']) {
    document.documentElement.style.setProperty(`--${e}`, match.equipes[e].couleur);
    $$(`[data-nom="${e}"]`).forEach((n) => { n.textContent = match.equipes[e].nom; });
  }
  $('#score').textContent = `${s.A} – ${s.B}`;
  $$('#actions .btn').forEach((b) => {
    const n = match.actions.filter((a) => a.type === b.dataset.type && a.equipe === b.dataset.equipe).length;
    b.textContent = n;
    b.setAttribute('aria-label', `${PAR_ID.get(b.dataset.type).nom}, ${match.equipes[b.dataset.equipe].nom} : ${n}`);
  });
  $$('[data-repere]').forEach((b) => {
    const t = match.reperes[b.dataset.repere];
    b.classList.toggle('pose', t !== null);
    b.textContent = (b.dataset.repere === 'debut1' ? 'Coup d\'envoi' : 'Reprise') + (t === null ? '' : ` à ${formatTemps(t)}`);
    b.title = 'Marque le moment actuel de la vidéo';
  });
  afficherStats();
  afficherJournal();
  afficherTerrain();
  afficherFrise();
  battre();
}
function afficherStats() {
  $('#stats').replaceChildren(...statistiques(match, Number($('#periode').value)).map((l) => {
    const a = el('i');
    const b = el('i');
    a.style.flexGrow = l.A;
    b.style.flexGrow = l.B;
    return el('div', { className: 'stat' },
      el('div', {}, el('span', { textContent: l.texteA }), el('b', { textContent: l.nom }), el('span', { textContent: l.texteB })),
      el('div', { className: 'barre' }, a, b));
  }));
}
function visibles() {
  const f = $('#filtre').value;
  return trier(match.actions).filter((a) => !f || a.type === f);
}
function afficherJournal() {
  const liste = visibles().reverse();
  $('#journal').replaceChildren(...(liste.length ? liste.map((a) => {
    const nom = PAR_ID.get(a.type)?.nom ?? a.type;
    const maillot = el('i', { className: 'maillot' });
    maillot.dataset.maillot = a.equipe;
    return el('li', { className: a.id === choisie ? 'choisie' : '' },
      el('button', { type: 'button', className: 'revoir', ariaLabel: `Revoir ${nom}, ${match.equipes[a.equipe].nom}, ${formatTemps(a.t)}`, onclick: () => revoir(a) },
        el('time', { textContent: minuteMatch(a.t, match.reperes) ?? formatTemps(a.t) }), maillot,
        el('span', { textContent: nom, title: match.equipes[a.equipe].nom }),
        el('small', { textContent: a.x == null ? 'à placer' : '' })),
      el('button', { type: 'button', className: 'suppr', textContent: 'Supprimer', ariaLabel: `Supprimer ${nom} à ${formatTemps(a.t)}`, onclick: () => supprimer(a) }));
  }) : [el('li', { className: 'vide', textContent: 'Aucune action ici. Lance le match et marque la première au clavier.' })]));
}

// Les positions sont rangées avec l'équipe A qui attaque toujours vers x = 100,
// quel que soit le côté affiché : les deux mi-temps restent comparables.
const retourner = ({ x, y }) => (match.inverse ? { x: 100 - x, y: 70 - y } : { x, y });
function afficherTerrain() {
  const a = match.actions.find((x) => x.id === choisie);
  $('#consigne-terrain').textContent = a
    ? `Clique où a eu lieu : ${PAR_ID.get(a.type)?.nom}, ${match.equipes[a.equipe].nom}`
    : 'Marque une action, puis clique sur le terrain pour la placer.';
  $('#camp-gauche').textContent = match.equipes[match.inverse ? 'B' : 'A'].nom;
  $('#camp-droit').textContent = match.equipes[match.inverse ? 'A' : 'B'].nom;
  $('#points').replaceChildren(...visibles().filter((p) => p.x != null).map((p) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    const { x, y } = retourner(p);
    c.setAttribute('cx', x);
    c.setAttribute('cy', y);
    c.setAttribute('r', 1.5);
    c.setAttribute('class', p.equipe + (p.id === choisie ? ' choisie' : ''));
    const titre = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    titre.textContent = `${PAR_ID.get(p.type)?.nom}, ${match.equipes[p.equipe].nom}, ${minuteMatch(p.t, match.reperes) ?? formatTemps(p.t)}`;
    c.append(titre);
    return c;
  }));
}
$('#terrain').addEventListener('click', (e) => {
  const a = match.actions.find((x) => x.id === choisie);
  if (!a) return toast('Marque ou choisis d\'abord une action.');
  const svg = e.currentTarget;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const borne = (v, min, max) => Math.round(Math.max(min, Math.min(max, v)) * 10) / 10;
  Object.assign(a, retourner({ x: borne(p.x, -10, 110), y: borne(p.y, 0, 70) }));
  sauver();
  toutAfficher();
});

const echelle = () => lecteur.duree
  || Math.max(60, lecteur.temps, ...match.actions.map((a) => a.t), ...Object.values(match.reperes).map((t) => t ?? 0));
let derniereEchelle = 0;
function afficherFrise() {
  derniereEchelle = echelle();
  const trait = (classe, t) => {
    const i = el('i', { className: classe });
    i.style.left = `${(100 * t) / derniereEchelle}%`;
    return i;
  };
  $('#marques').replaceChildren(
    ...Object.values(match.reperes).filter((t) => t !== null).map((t) => trait('repere', t)),
    ...match.actions.map((a) => trait(`marque ${a.equipe}`, a.t)));
}
$('#frise').addEventListener('click', (e) => {
  if (match.source.type === 'chrono') return toast('Le chrono suit ta vidéo : règle-le avec « Chrono à ».');
  const r = e.currentTarget.getBoundingClientRect();
  lecteur.aller(((e.clientX - r.left) / r.width) * echelle());
});

function battre() {
  if (!match || !lecteur) return;
  const t = lecteur.temps;
  if (echelle() !== derniereEchelle) afficherFrise();
  $('#temps').textContent = formatTemps(t);
  $('#minute').textContent = minuteMatch(t, match.reperes) ?? '';
  $('#tete').style.left = `${Math.min(100, (100 * t) / derniereEchelle)}%`;
  const libelle = lecteur.enLecture ? 'Pause' : 'Lecture';
  if ($('#lecture').textContent !== libelle) $('#lecture').textContent = libelle;
  const b = ballonA(t);
  $$('[data-ballon]').forEach((x) => x.setAttribute('aria-pressed', String(b !== undefined && (x.dataset.ballon || null) === b)));
}
setInterval(battre, 200);
// Retient où on en est, même sans rien marquer.
setInterval(() => { if (lecteur?.enLecture) sauver(); }, 15000);

function montrerVue(v) {
  vue = v;
  $('#stats').hidden = $('#bloc-periode').hidden = v !== 'stats';
  $('#journal').hidden = $('#bloc-filtre').hidden = v !== 'journal';
  if (v === 'stats') $('#filtre').value = '';
  $$('[data-vue]').forEach((b) => {
    const actif = b.dataset.vue === v;
    b.setAttribute('aria-pressed', String(actif));
    if (actif) $('.glisse').style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`;
  });
  afficherJournal();
  afficherTerrain();
}

/* ---------- Boutons ---------- */

for (const groupe of Map.groupBy(ACTIONS, (a) => a.groupe).values()) {
  $('#actions').append(el('div', { className: 'groupe' }, ...groupe.map((a) => {
    const bouton = (equipe) => {
      const b = el('button', { type: 'button', className: 'btn', onclick: () => marquer(a.id, equipe) });
      Object.assign(b.dataset, { type: a.id, equipe });
      return b;
    };
    return el('div', { className: 'action' }, bouton('A'),
      el('span', {}, `${a.nom} `, el('kbd', { textContent: a.touche.toUpperCase() })), bouton('B'));
  })));
}
$('#filtre').append(...ACTIONS.map((a) => new Option(a.nom, a.id)));

$('#nouveau').onclick = () => ouvrirFiche(null);
$('#modifier').onclick = () => ouvrirFiche(match);
$('#retour').onclick = ouvrirAccueil;
$('#lecture').onclick = () => { if (maintenant() !== null) lecteur.basculer(); };
$('#vitesse').onchange = (e) => lecteur.vitesse(Number(e.target.value));
$('#periode').onchange = afficherStats;
$('#filtre').onchange = () => { afficherJournal(); afficherTerrain(); };
$$('[data-saut]').forEach((b) => { b.onclick = () => lecteur.aller(lecteur.temps + Number(b.dataset.saut)); });
$$('[data-vue]').forEach((b) => { b.onclick = () => montrerVue(b.dataset.vue); });
$$('[data-ballon]').forEach((b) => { b.onclick = () => ballon(b.dataset.ballon || null); });
$$('[data-repere]').forEach((b) => {
  b.onclick = () => {
    const t = maintenant();
    if (t === null) return;
    const cle = b.dataset.repere;
    const { debut1, debut2 } = match.reperes;
    if ((cle === 'debut2' && debut1 !== null && t <= debut1) || (cle === 'debut1' && debut2 !== null && t >= debut2)) {
      return toast('La reprise doit venir après le coup d\'envoi.');
    }
    const avant = match.reperes[cle];
    const m = match;
    const poser = (v) => { m.reperes[cle] = v; if (match === m) { sauver(); toutAfficher(); } };
    poser(t);
    toast(`${cle === 'debut1' ? 'Coup d\'envoi' : 'Reprise'} à ${formatTemps(t)}`, () => poser(avant));
  };
});
$('#caler').onsubmit = (e) => {
  e.preventDefault();
  const t = lireTemps($('#caler-temps').value);
  if (t === null) return toast('Écris le temps comme 12:30 ou 1:02:30.');
  lecteur.aller(t);
  $('#caler-temps').value = '';
  $('#caler-temps').blur();
  sauver();
  battre();
};
$('#inverser').onclick = () => { match.inverse = !match.inverse; sauver(); afficherTerrain(); };
$('#exporter').onclick = () => {
  const url = URL.createObjectURL(new Blob([versCsv(match)], { type: 'text/csv;charset=utf-8' }));
  const nom = `${match.date} ${match.equipes.A.nom} - ${match.equipes.B.nom}`.replace(/[^\p{L}\p{N} .-]/gu, '').trim();
  el('a', { href: url, download: `${nom}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/* ---------- Clavier ---------- */

// Un bouton cliqué à la souris ne garde pas le focus, sinon Espace le relancerait.
addEventListener('click', (e) => { if (e.detail > 0) e.target.closest?.('button')?.blur(); });
$$('select').forEach((s) => s.addEventListener('change', () => s.blur()));
// Cliquer dans la vidéo YouTube lui donne le clavier : on le reprend.
addEventListener('blur', () => setTimeout(() => {
  if (match && document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); }
}, 100));

addEventListener('keydown', (e) => {
  if (!match || fiche.open || e.altKey || e.target.closest?.('input, select, textarea')) return;
  const touche = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (touche === 'z' && !e.shiftKey) { e.preventDefault(); annuler(); }
    return;
  }
  if (e.key === ' ') {
    if (e.target.closest?.('button')) return;
    e.preventDefault();
    if (!e.repeat && maintenant() !== null) lecteur.basculer();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    lecteur.aller(lecteur.temps + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 5));
  } else if (e.repeat) {
    return;
  } else if (/^(Digit|Numpad)[012]$/.test(e.code)) {
    // e.code : sur un clavier AZERTY, 1 et 2 sans Maj donnent & et é.
    ballon({ 0: null, 1: 'A', 2: 'B' }[e.code.at(-1)]);
  } else if (PAR_TOUCHE.has(touche)) {
    marquer(PAR_TOUCHE.get(touche).id, e.shiftKey ? 'B' : 'A');
  }
});

ouvrirAccueil();
