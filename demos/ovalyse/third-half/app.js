const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const el = (balise, props = {}, ...enfants) => {
  const n = Object.assign(document.createElement(balise), props);
  n.append(...enfants);
  return n;
};
const PAGE = 40;
const PERIME = 30 * 60 * 1000;

const SUJETS_VUS = 8;
const PUCES_VUES = 30;

let donnees = { articles: [], sources: [], videos: [], sujets: [], familles: [], releveLe: null };
let vue = 'tout';
let ouvert = null; // { genre: 'sujet' ou 'video', id }, lu dans l'adresse de la page
let combien = PAGE;
let tousSujets = false;
let familleOuverte = 'competition';
let toutesPuces = false;
let hauteur = 0; // où en était la page avant d'ouvrir un sujet
const choix = new Map(); // famille → pastilles choisies

function toast(texte, bouton, action) {
  const t = el('div', { className: 'toast' }, el('span', { textContent: texte }));
  if (bouton) t.append(el('button', { type: 'button', textContent: bouton, onclick: () => { t.remove(); action(); } }));
  $('#toasts').append(t);
  setTimeout(() => t.remove(), bouton ? 12000 : 6000);
}
async function api(methode, chemin = '', corps) {
  let r;
  try {
    r = await fetch(`/api/veille${chemin}`, {
      method: methode,
      ...(corps && { body: JSON.stringify(corps), headers: { 'Content-Type': 'application/json' } }),
    });
  } catch {
    throw new Error('Ovalyse ne répond plus : relance lancer.cmd.');
  }
  const reponse = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(reponse.erreur ?? 'Erreur inconnue');
  return reponse;
}

function ilYA(date) {
  const min = Math.round((Date.now() - Date.parse(date)) / 60000);
  if (min < 1) return 'à l\'instant';
  if (min < 60) return `il y a ${min} min`;
  if (min < 24 * 60) return `il y a ${Math.floor(min / 60)} h`;
  return new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}
const simple = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/* ---------- Affichage ---------- */

function recevoir(d) {
  if (!d.familles) throw new Error('Third-Half a été mis à jour. Ferme toutes les pages d\'Ovalyse, attends 20 secondes, puis relance-la.');
  const avant = new Map(donnees.videos.map((v) => [v.id, v.etape]));
  donnees = d;
  for (const v of d.videos) {
    if (v.etape === 'pret' && avant.has(v.id) && avant.get(v.id) !== 'pret') {
      const n = d.articles.filter((a) => a.video === v.id).length;
      toast(`${v.titre} : ${n} sujet${n > 1 ? 's' : ''} dans le fil`, 'Voir', () => ouvrirVideo(v));
    }
  }
  remplir($('#source'), d.sources.filter((s) => s.active).map((s) => [s.id, s.nom]));
  ouvert = lireAdresse(); // le sujet ouvert peut avoir disparu après un relevé
  toutAfficher();
  afficherSources();
  afficherVideos();
  suivre();
}
function remplir(select, options) {
  const avant = select.value;
  select.replaceChildren(select.options[0], ...options.map(([v, t]) => new Option(t, v)));
  select.value = options.some(([v]) => v === avant) ? avant : '';
}
function toutAfficher() { afficherFiche(); afficherTri(); afficherSujets(); afficherFil(); }

/* ---------- Pastilles ---------- */

const motsCherches = () => simple($('#recherche').value).split(/\s+/).filter(Boolean);
/** Dans une famille, une seule pastille choisie suffit. D'une famille à l'autre, il les faut toutes. */
const convient = (pastilles, sauf) => [...choix].every(([famille, noms]) => famille === sauf || pastilles[famille].some((n) => noms.has(n)));
const contient = (a, mots) => { const t = simple(`${a.titre} ${a.extrait} ${a.categories} ${Object.values(a.pastilles).flat().join(' ')}`); return mots.every((m) => t.includes(m)); };

function basculer(famille, nom) {
  if (ouvert) {
    choix.clear();
    choix.set(famille, new Set([nom]));
    hauteur = 0;
    location.hash = '';
    return;
  }
  const noms = choix.get(famille) ?? new Set();
  if (!noms.delete(nom)) noms.add(nom);
  if (noms.size) choix.set(famille, noms); else choix.delete(famille);
  combien = PAGE;
  tousSujets = false;
  toutAfficher();
}
const nomFamille = (famille) => donnees.familles.find(([f]) => f === famille)[1];
function puce(famille, nom, n) {
  const b = el('button', { type: 'button', className: 'puce', title: nomFamille(famille), ariaPressed: String(!ouvert && !!choix.get(famille)?.has(nom)) }, nom);
  if (n !== undefined) b.append(el('small', { textContent: n }));
  b.dataset.famille = famille;
  b.dataset.nom = nom;
  b.onclick = () => {
    const zone = b.closest('#choix-famille, #choisies')?.id;
    basculer(famille, nom);
    // La liste est redessinée : le clavier doit retrouver sa place.
    if (zone) ($(`#${zone} [data-famille="${famille}"][data-nom="${CSS.escape(nom)}"]`) ?? $(`#familles [data-famille="${famille}"]`)).focus({ focusVisible: false });
  };
  return b;
}
const puces = (pastilles) => el('div', { className: 'puces' }, ...donnees.familles.flatMap(([f]) => pastilles[f].map((nom) => puce(f, nom))));

function afficherTri() {
  $('#tri').hidden = !!ouvert || !donnees.articles.length;
  $('#familles').replaceChildren(...donnees.familles.map(([famille, nom]) => {
    const n = choix.get(famille)?.size;
    const b = el('button', { type: 'button', className: 'btn', textContent: n ? `${nom} (${n})` : nom, ariaExpanded: String(famille === familleOuverte), onclick: () => {
      familleOuverte = familleOuverte === famille ? null : famille;
      toutesPuces = false;
      afficherTri();
      $(`#familles [data-famille="${famille}"]`).focus({ focusVisible: false });
    } });
    b.setAttribute('aria-controls', 'choix-famille');
    b.dataset.famille = famille;
    return b;
  }));
  $('#choix-famille').hidden = !familleOuverte;
  if (familleOuverte) {
    // Le nombre annonce ce qu'on verra en cliquant, avec les autres choix déjà faits.
    const mots = motsCherches();
    const compte = new Map([...choix.get(familleOuverte) ?? []].map((nom) => [nom, 0]));
    for (const a of donnees.articles) {
      if ((a.court && !$('#courts').checked) || !convient(a.pastilles, familleOuverte) || !contient(a, mots)) continue;
      for (const nom of a.pastilles[familleOuverte]) compte.set(nom, (compte.get(nom) ?? 0) + 1);
    }
    const liste = [...compte].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const vues = toutesPuces ? liste : liste.filter(([nom], i) => i < PUCES_VUES || choix.get(familleOuverte)?.has(nom));
    $('#choix-famille').replaceChildren(...vues.map(([nom, n]) => puce(familleOuverte, nom, n)),
      ...(vues.length < liste.length ? [el('button', { type: 'button', className: 'btn', textContent: `Voir les ${liste.length - vues.length} autres`, onclick: () => { toutesPuces = true; afficherTri(); $('#choix-famille').children[vues.length].focus({ focusVisible: false }); } })] : []),
      ...(liste.length ? [] : ['Aucune pastille de ce type avec les choix actuels.']));
  }
  $('#choisies').hidden = !choix.size;
  $('#choisies').replaceChildren('Tri actif :', ...[...choix].flatMap(([f, noms]) => [...noms].map((nom) => puce(f, nom))),
    el('button', { type: 'button', className: 'btn', textContent: 'Tout enlever', onclick: () => { choix.clear(); combien = PAGE; toutAfficher(); $('#recherche').focus({ focusVisible: false }); } }));
}

/* ---------- Sujets ---------- */

const parId = () => new Map(donnees.articles.map((a) => [a.id, a]));
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
function titreDe(s, articles) {
  // Sans résumé : un titre français, récent, de longueur moyenne et qui ne commence pas par une citation.
  const defaut = (a) => (a.langue === 'en' ? 1000 : 0) + (/^["'«“‘]/.test(a.titre) ? 40 : 0) + Math.abs(a.titre.length - 80) + (Date.parse(s.date) - Date.parse(a.date)) / 3600000;
  return s.resume?.titre ?? [...articles].sort((a, b) => defaut(a) - defaut(b))[0].titre;
}
function afficherSujets() {
  const par = parId();
  const mots = motsCherches();
  $('#bloc-sujets').hidden = !!ouvert || donnees.sujets.length === 0;
  const recent = (s) => Date.now() - Date.parse(s.date) < 4 * 24 * 3600 * 1000;
  // D'abord l'actualité, du sujet le plus repris au moins repris, puis les plus anciens par date.
  const liste = donnees.sujets
    .filter((s) => convient(s.pastilles) && (!mots.length || s.ids.some((id) => contient(par.get(id), mots))))
    .sort((a, b) => recent(b) - recent(a) || (recent(a) ? b.sources.length - a.sources.length || b.ids.length - a.ids.length : 0) || b.date.localeCompare(a.date));
  $('#titre-sujets').textContent = `Sujets (${liste.length})`;
  $('#sujets-vide').hidden = liste.length > 0;
  $('#plus-sujets').hidden = liste.length <= SUJETS_VUS;
  $('#plus-sujets').textContent = tousSujets ? 'Réduire' : `Voir les ${liste.length} sujets`;
  $('#sujets').replaceChildren(...(tousSujets ? liste : liste.slice(0, SUJETS_VUS)).map((s) => {
    const articles = s.ids.map((id) => par.get(id));
    return el('li', {},
      el('a', { className: 'sujet', href: `#sujet-${s.id}` }, el('b', { textContent: titreDe(s, articles) }),
        el('small', {}, `${s.resume ? 'Résumé prêt. ' : ''}${pluriel(articles.length, 'publication')}, ${ilYA(s.date)} : `, ...s.sources.flatMap((nom, i) => [
          i ? ', ' : '', nom, ...(articles.some((a) => a.source === nom && a.youtube) ? [pastille()] : [])]))),
      puces(s.pastilles));
  }));
}

function afficherFiche() {
  const fiche = $('#fiche');
  fiche.hidden = !ouvert;
  $('.filtres').hidden = !!ouvert;
  if (!ouvert) return fiche.replaceChildren();
  const retour = el('a', { className: 'btn', href: '#', textContent: 'Tous les sujets' });
  if (ouvert.genre === 'video') {
    const v = donnees.videos.find((x) => x.id === ouvert.id);
    const n = donnees.articles.filter((a) => a.video === v.id).length;
    return fiche.replaceChildren(retour, el('h2', { textContent: v.titre }), el('p', { className: 'infos', textContent: `${v.chaine}, ${pluriel(n, 'sujet')} dans cette vidéo` }));
  }
  const s = donnees.sujets.find((x) => x.id === ouvert.id);
  const par = parId();
  const articles = s.ids.map((id) => par.get(id));
  const jour = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const [debut, fin] = [jour(articles.at(-1).date), jour(articles[0].date)];
  fiche.replaceChildren(retour, el('h2', { textContent: titreDe(s, articles) }),
    el('p', { className: 'infos', textContent: `${pluriel(articles.length, 'publication')}, ${pluriel(s.sources.length, 'source')}, ${debut === fin ? `le ${fin}` : `du ${debut} au ${fin}`}` }),
    puces(s.pastilles), blocResume(s, articles, par));
}
function blocResume(s, articles, par) {
  const bouton = (texte, fort) => el('button', { type: 'button', className: `btn${fort ? ' btn-fort' : ''}`, textContent: texte, onclick: async (e) => {
    e.target.disabled = true;
    try { recevoir(await api('POST', `/sujets/${s.id}/resumer`)); } catch (err) { toast(err.message); e.target.disabled = false; }
  } });
  const bloc = el('section', { className: 'resume', ariaLabel: 'Résumé' });
  const r = s.resume;
  if (r) {
    // Chaque phrase renvoie aux articles qui la disent.
    const ligneResume = (l) => el('li', {}, ...(l.qui ? [el('b', { textContent: `${l.qui} : ` })] : []), `${l.texte} `,
      ...l.ids.map((id) => par.get(id)).filter(Boolean).flatMap((a, i) => [i ? ', ' : '', el('a', { href: a.lien, target: '_blank', rel: 'noopener noreferrer', textContent: a.source, title: a.titre })]));
    bloc.append(el('p', { className: 'essentiel', textContent: r.essentiel }));
    for (const [titre, liste] of [['Les faits', r.faits], ['Les avis', r.avis]]) if (liste.length) bloc.append(el('h3', { textContent: titre }), el('ul', {}, ...liste.map(ligneResume)));
  }
  const pied = el('div', { className: 'pied', role: 'status' });
  const neuves = r ? articles.filter((a) => !r.lus.includes(a.id)).length : 0;
  if (s.etape) pied.append(`Claude écrit le résumé (${pluriel(articles.length, 'publication')})…`, el('progress', { ariaLabel: 'Résumé en cours' }));
  else if (s.erreur) pied.append(el('span', { className: 'erreur', textContent: `${s.erreur}.` }), bouton('Réessayer'));
  else if (!r) pied.append(bouton(`Résumer ${articles.length > 1 ? `les ${articles.length} publications` : 'la publication'}`, true), 'Claude lit les titres et extraits, pas les articles entiers.');
  else {
    pied.append(`Écrit par Claude ${ilYA(r.le)}, avec les titres et extraits seulement.`);
    if (neuves) pied.append(bouton(`Mettre à jour (${neuves > 1 ? `${neuves} nouvelles` : '1 nouvelle'})`, true));
  }
  bloc.append(pied);
  return bloc;
}

/** L'adresse dit ce qui est ouvert : le bouton Retour du navigateur marche. */
function lireAdresse() {
  const [, genre, id] = /^#(sujet|video)-([\w-]+)$/.exec(location.hash) ?? [];
  const existe = genre === 'sujet' ? donnees.sujets.some((s) => s.id === id) : donnees.videos.some((v) => v.id === id && v.etape === 'pret');
  return existe ? { genre, id } : null;
}
addEventListener('hashchange', () => {
  const avant = ouvert;
  ouvert = lireAdresse();
  if (!avant && !ouvert) return;
  if (!avant) hauteur = scrollY;
  combien = PAGE;
  toutAfficher();
  if (!ouvert) montrerVue(vue);
  scrollTo({ top: ouvert ? 0 : hauteur });
  if (ouvert) $('#fiche a').focus({ preventScroll: true, focusVisible: false });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('main').animate([{ opacity: 0, transform: `translateX(${ouvert ? 24 : -24}px)` }, { opacity: 1, transform: 'none' }], { duration: 250, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
});

const pastille = () => el('span', { className: 'pastille', textContent: 'YT', title: 'YouTube' });
const duree = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function ouvrirVideo(v) {
  $('#videos').close();
  location.hash = `video-${v.id}`;
}

function choisis() {
  if (ouvert?.genre === 'video') return donnees.articles.filter((a) => a.video === ouvert.id).sort((a, b) => a.debut - b.debut);
  if (ouvert) {
    const ids = new Set(donnees.sujets.find((s) => s.id === ouvert.id).ids);
    return donnees.articles.filter((a) => ids.has(a.id));
  }
  const source = $('#source').value;
  const mots = motsCherches();
  const nonLus = $('#non-lus').checked;
  const courts = $('#courts').checked;
  return donnees.articles.filter((a) => (vue === 'tout' || (vue === 'video' ? a.type === 'video' : a[vue]))
    && convient(a.pastilles)
    && (!source || a.sourceId === source)
    && (!nonLus || !a.lu)
    && (courts || !a.court || vue === 'garde')
    && contient(a, mots));
}
function afficherFil() {
  const liste = choisis();
  $('#fil').replaceChildren(...liste.slice(0, combien).map(ligne));
  $('#plus').hidden = liste.length <= combien;
  $('#vide').hidden = liste.length > 0;
  $('#vide').textContent = donnees.articles.length === 0
    ? 'Rien pour l\'instant. Clique sur Actualiser pour lire tes sources.'
    : vue === 'garde' && !donnees.articles.some((a) => a.garde)
      ? 'Tu n\'as rien gardé. Le bouton Garder met une publication de côté, sans limite de temps.'
      : 'Aucune publication avec ces filtres. Enlève une pastille ou élargis la recherche.';
}
function ligne(a) {
  const li = el('li', { className: a.lu ? 'lu' : '' });
  const changer = async (cle, valeur) => {
    a[cle] = valeur;
    const neuve = ligne(a);
    const focus = document.activeElement?.dataset.geste;
    li.replaceWith(neuve);
    if (focus) neuve.querySelector(`[data-geste="${focus}"]`)?.focus({ focusVisible: false });
    try { await api('PUT', `/articles/${a.id}`, { [cle]: valeur }); } catch (e) { a[cle] = !valeur; neuve.replaceWith(ligne(a)); toast(e.message); }
  };
  const geste = (cle, texte) => {
    const b = el('button', { type: 'button', className: 'btn', textContent: texte, ariaPressed: String(a[cle]), onclick: () => changer(cle, !a[cle]) });
    b.dataset.geste = cle;
    return b;
  };
  const lien = el('a', { href: a.lien, target: '_blank', rel: 'noopener noreferrer', textContent: a.titre, lang: a.langue });
  const marquerLu = () => { if (!a.lu) changer('lu', true); };
  lien.addEventListener('click', marquerLu);
  lien.addEventListener('auxclick', (e) => { if (e.button === 1) marquerLu(); });
  li.append(
    el('div', { className: 'origine' }, el('b', {}, a.source, ...(a.youtube ? [pastille()] : [])), el('time', { dateTime: a.date, textContent: ilYA(a.date) })),
    el('div', {}, lien, el('p', { textContent: a.extrait, lang: a.langue }),
      ...(a.video ? [el('p', { className: 'dans', textContent: `À ${duree(a.debut)} dans la vidéo : ${a.videoTitre}` })] : []),
      ...(ouvert?.genre === 'sujet' ? [] : [puces(a.pastilles)])),
    el('div', { className: 'gestes' }, ...(resumable(a) ? [el('button', { type: 'button', className: 'btn', textContent: 'Résumer', onclick: () => proposerVideo(a.lien) })] : []),
      geste('lu', 'Lu'), geste('garde', a.garde ? 'Gardé' : 'Garder')));
  return li;
}
function montrerVue(v) {
  if (vue !== v) combien = PAGE;
  vue = v;
  for (const b of $$('[data-vue]')) {
    b.setAttribute('aria-pressed', String(b.dataset.vue === v));
    if (b.dataset.vue === v) $('.glisse').style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`;
  }
  afficherFil();
}
addEventListener('resize', () => montrerVue(vue));

/* ---------- Relevé ---------- */

async function relever() {
  $('#actualiser').disabled = true;
  $('#releve').textContent = 'Lecture des sources…';
  try {
    recevoir(await api('POST', '/relever'));
    const pannes = donnees.sources.filter((s) => s.active && s.erreur);
    if (pannes.length) toast(`Sans réponse : ${pannes.map((s) => s.nom).join(', ')}. Détails dans Sources.`);
  } catch (e) {
    toast(e.message);
  }
  $('#actualiser').disabled = false;
  direReleve();
}
function direReleve() {
  if (!$('#actualiser').disabled) $('#releve').textContent = donnees.releveLe ? `À jour ${ilYA(donnees.releveLe)}` : '';
}
setInterval(direReleve, 60000);

/* ---------- Vidéos ---------- */

const ETAPES = { attente: 'En attente', fiche: 'Lecture de la fiche', transcript: 'Récupération du texte', telechargement: 'Téléchargement de la vidéo', analyse: 'Rédaction des résumés' };
const enCours = (v) => v.etape in ETAPES;
const resumable = (a) => a.youtube && !a.video && !a.court && !donnees.videos.some((v) => v.id === a.youtube);

function proposerVideo(lien) {
  $('#lien-video').value = lien;
  $('#video-erreur').textContent = '';
  $('#videos').showModal();
  $('#video-bouton').focus();
}
async function agirVideo(methode, chemin) {
  try { recevoir(await api(methode, chemin)); } catch (e) { toast(e.message); }
}
function afficherVideos() {
  const reste = donnees.videos.filter((v) => v.etape !== 'pret');
  $('#videos-cours').hidden = !reste.length;
  $('#videos-cours').replaceChildren(...reste.map((v) => el('li', {}, el('b', { textContent: v.titre }),
    ...(enCours(v)
      ? [el('span', { className: 'avance' }, ETAPES[v.etape], el('progress', { max: 5, value: Object.keys(ETAPES).indexOf(v.etape) + 0.5, ariaLabel: ETAPES[v.etape] }))]
      : [el('span', { className: 'avance' },
        el('button', { type: 'button', className: 'btn', textContent: 'Réessayer', onclick: () => agirVideo('POST', `/videos/${v.id}/refaire`) }),
        el('button', { type: 'button', className: 'btn', textContent: 'Retirer', onclick: () => agirVideo('DELETE', `/videos/${v.id}`) })),
      el('span', { className: 'erreur', textContent: `${v.erreur}.` })]))));
  const pretes = donnees.videos.filter((v) => v.etape === 'pret').reverse();
  $('#liste-videos').replaceChildren(...pretes.map((v) => {
    const n = donnees.articles.filter((a) => a.video === v.id).length;
    const geste = (textContent, onclick) => el('button', { type: 'button', className: 'btn', textContent, ariaLabel: `${textContent} : ${v.titre}`, onclick });
    return el('li', {}, el('span', { className: 'video-nom' }, v.titre, el('small', { textContent: `${v.chaine}, ${n} sujet${n > 1 ? 's' : ''}` })),
      el('span', { className: 'video-gestes' },
        geste('Voir', () => ouvrirVideo(v)),
        geste('Refaire', () => { $('#videos').close(); agirVideo('POST', `/videos/${v.id}/refaire`); }),
        geste('Retirer', () => {
          if (confirm('Retirer ses sujets du fil, sauf ceux que tu as gardés ? Le fichier vidéo reste sur ton PC.')) agirVideo('DELETE', `/videos/${v.id}`);
        })));
  }));
}
let suivi = null;
function suivre() {
  clearTimeout(suivi);
  if (!donnees.videos.some(enCours) && !donnees.sujets.some((s) => s.etape)) return;
  suivi = setTimeout(async () => {
    try {
      const d = await api('GET');
      // Ne redessine tout que si une étape a changé : la lecture n'est pas dérangée.
      const etat = (x) => JSON.stringify([x.videos, x.sujets.map((s) => [s.id, s.etape, s.erreur])]);
      if (etat(d) !== etat(donnees)) return recevoir(d);
    } catch { /* on réessaie au tour suivant */ }
    suivre();
  }, 1500);
}
$('#ajouter-video').onsubmit = async (e) => {
  e.preventDefault();
  $('#video-erreur').textContent = '';
  $('#video-bouton').disabled = true;
  try {
    recevoir(await api('POST', '/videos', { url: $('#lien-video').value, garder: $('#garder-video').checked }));
    $('#lien-video').value = '';
    $('#videos').close();
    scrollTo({ top: 0 });
  } catch (err) {
    $('#video-erreur').textContent = `${err.message}.`;
  }
  $('#video-bouton').disabled = false;
};

/* ---------- Sources ---------- */

function afficherSources() {
  $('#liste-sources').replaceChildren(...donnees.sources.map((s) => {
    const n = donnees.articles.filter((a) => a.sourceId === s.id).length;
    const agir = async (promesse) => { try { recevoir(await promesse); } catch (e) { toast(e.message); afficherSources(); } };
    const label = el('label', {},
      el('input', { type: 'checkbox', checked: s.active, onchange: (e) => agir(api('PUT', `/sources/${s.id}`, { active: e.target.checked })) }),
      el('span', {}, `${s.nom} `, s.active && s.erreur
        ? el('span', { className: 'erreur', textContent: s.erreur })
        : el('small', { textContent: s.active ? `${n} publications` : 'en pause' })));
    return el('li', {}, label, el('button', { type: 'button', className: 'btn', textContent: 'Retirer', ariaLabel: `Retirer ${s.nom}`, onclick: () => {
      if (confirm(`Retirer ${s.nom} ? Ses publications partiront, sauf celles que tu as gardées.`)) agir(api('DELETE', `/sources/${s.id}`));
    } }));
  }));
}
$('#ajouter').onsubmit = async (e) => {
  e.preventDefault();
  $('#ajouter-erreur').textContent = '';
  $('#ajouter-bouton').disabled = true;
  try {
    recevoir(await api('POST', '/sources', { url: $('#adresse').value }));
    $('#adresse').value = '';
    toast(`${donnees.sources.at(-1).nom} ajouté aux sources`);
  } catch (err) {
    $('#ajouter-erreur').textContent = `${err.message}.`;
  }
  $('#ajouter-bouton').disabled = false;
};

/* ---------- Boutons ---------- */

$('#actualiser').onclick = relever;
$('#ouvrir-sources').onclick = () => $('#sources').showModal();
$('#ouvrir-videos').onclick = () => $('#videos').showModal();
$('#fermer-videos').onclick = () => $('#videos').close();
$('#fermer-sources').onclick = () => $('#sources').close();
$('#plus').onclick = () => { combien += PAGE; afficherFil(); };
for (const b of $$('[data-vue]')) b.onclick = () => montrerVue(b.dataset.vue);
$('#plus-sujets').onclick = () => { tousSujets = !tousSujets; afficherSujets(); if (!tousSujets) $('#bloc-sujets').scrollIntoView({ block: 'nearest' }); };
for (const s of ['#source', '#non-lus', '#courts']) $(s).onchange = () => { combien = PAGE; afficherTri(); afficherFil(); };
$('#recherche').oninput = () => { combien = PAGE; tousSujets = false; afficherTri(); afficherSujets(); afficherFil(); };

try {
  recevoir(await api('GET'));
} catch (e) {
  $('#vide').hidden = false;
  $('#vide').textContent = e.message;
  throw e; // rien d'autre ne peut marcher sans les données
}
montrerVue('tout');
direReleve();
if (!donnees.releveLe || Date.now() - Date.parse(donnees.releveLe) > PERIME) relever();
