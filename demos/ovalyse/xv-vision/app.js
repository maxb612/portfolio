const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const el = (balise, props = {}, ...enfants) => {
  const n = Object.assign(document.createElement(balise), props);
  n.append(...enfants);
  return n;
};
const ETAPES = {
  attente: 'En attente', depart: 'Démarrage', annulation: 'Arrêt en cours', fiche: 'Recherche de la vidéo', transcript: 'Récupération du commentaire', telechargement: 'Téléchargement de la vidéo', son: 'Écoute du stade', tableau: 'Recherche du tableau de score', score: 'Lecture de l\'horloge',
  chiffres: 'Lecture du score', highlights: 'Téléchargement des highlights', ouverture: 'Claude cherche l\'extrait fort d\'avant l\'intro', refaire: 'Claude a vu un défaut : la vidéo est corrigée et refaite', clips: 'Découpe des clips', montage: 'Montage de la vidéo', journal: 'Claude note tout ce qui se passe dans le match', recherche: 'Claude cherche d\'autres actions', reperage: 'Claude regarde les actions', logos: 'Recherche des logos officiels', controle: 'Claude contrôle la vidéo finie', cadrage: 'Claude suit le ballon pour le cadre vertical', momentum: 'Calcul du momentum', phases: 'Claude cherche les touches et les mêlées', placement: 'Claude place les joueurs sur le terrain', film: 'Tournage de la vidéo verticale, environ une minute', terrain: 'Claude suit le ballon sur le terrain, c\'est le plus long', sens: 'Claude cherche le sens d\'attaque', appuis: 'Claude mesure les touches et les mêlées', sequences: 'Claude cherche ce qui a fait avancer le ballon', verification: 'Claude vérifie les moments choisis', suivi: 'Claude suit le ballon de près', mesure: 'Claude mesure le terrain gagné', conclusion: 'Claude cherche ce qui a fait la victoire', 'film-terrain': 'Tournage de la bataille du terrain, plusieurs minutes', miniature: 'Claude fait la miniature, le titre et la description, une à trois minutes', analyse: 'Claude cherche les facteurs du résultat, compte quelques minutes', redaction: 'Claude écrit le récit, compte quelques minutes',
};
const TYPES = {
  essai: 'Essai', penalite: 'Pénalité', drop: 'Drop', 'tir-manque': 'Tir manqué', occasion: 'Occasion', defense: 'Défense', contact: 'Gros contact', franchissement: 'Franchissement', lancement: 'Lancement de jeu',
  conquete: 'Conquête', jeu: 'Jeu', carton: 'Carton', tmo: 'Arbitrage vidéo (TMO)', blessure: 'Blessure', banc: 'Banc', autre: 'Autre',
};
const TRAVAUX = {
  long: 'Highlight long', court: 'Highlight court', occupation: 'Bataille du terrain', combinaison: 'Vidéo verticale', montage: 'Assemblage des moments cochés', clips: 'Clips des moments cochés',
  analyser: 'Récit du match', refaire: 'Récit du match', momentum: 'Momentum', analyse: 'Analyse détaillée', phases: 'Recherche des touches et des mêlées',
};
const FORCES = ['Équilibre', 'léger avantage', 'nette domination', 'très forte domination'];
const POIDS = ['Sans effet visible', 'Secondaire', 'Important', 'Décisif'];
const video = $('#video');
let match = null;
let suite = null; // moments à enchaîner, ou null
let actif = null;
let coches = new Set(); // moments retenus pour les vidéos
let regle = null; // moment dont on peut régler le début et la fin
let choisie = null; // clé de l'action à transformer en vidéo verticale
let montage = null; // montage à l'écran, ou null pour le match entier
let minuterie;
let annonces = new Set(); // travaux terminés dont la fin a déjà été dite

const horodater = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const ordinal = (minute) => (minute === '1' ? '1re' : minute.includes('+') ? minute : `${minute}e`);
function toast(texte) {
  const t = el('div', { className: 'toast', textContent: texte });
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 7000);
}
async function api(chemin = '', methode = 'GET', corps) {
  let r;
  try { r = await fetch(`/api/vision${chemin}`, { method: methode, ...(corps && { body: JSON.stringify(corps), headers: { 'Content-Type': 'application/json' } }) }); } catch { throw new Error('Ovalyse ne répond plus : relance lancer.cmd.'); }
  const reponse = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(reponse.erreur ?? 'Erreur inconnue');
  // Un serveur lancé avant l'ajout des vidéos verticales ne connaît pas les actions.
  if (reponse.moments && !reponse.actions) Object.assign(reponse, { actions: [], phasesVues: true, ancien: true });
  // De même pour la file : la page reste lisible en attendant qu'Ovalyse soit relancé.
  if (reponse.moments && !reponse.file) Object.assign(reponse, { file: [], passes: [], sansFile: true });
  return reponse;
}

/* ---------- Liste des matchs ---------- */

async function lister() {
  clearTimeout(minuterie);
  let matchs;
  try { ({ matchs } = await api()); } catch (e) { toast(e.message); return; }
  if (location.hash) return;
  $('#vide').hidden = matchs.length > 0;
  $('#matchs').replaceChildren(...matchs.map((m) => {
    const cours = m.etape && m.etape !== 'erreur';
    const lancer = (action) => async () => {
      try { await api(`/${m.id}/${action}`, 'POST'); } catch (e) { toast(e.message); }
      lister();
    };
    const gestes = el('div', { className: 'gestes' });
    const reprendre = (textContent) => el('button', { type: 'button', className: 'btn btn-fort', textContent, onclick: () => ajouter(`https://youtu.be/${m.id}`).catch((e) => toast(e.message)) });
    if (cours) {
      const part = m.etape === 'telechargement' && m.total ? Math.min(100, Math.floor(m.faits / m.total * 100)) : null;
      gestes.append(el('progress', { ariaLabel: 'Travail en cours', ...(part !== null && { max: 100, value: part }) }), `${ETAPES[m.etape] ?? m.etape}${part === null ? '' : ` : ${part}\u00a0%`}`,
        el('button', { type: 'button', className: 'btn', textContent: 'Annuler', ariaLabel: `Annuler : ${m.titre}`, disabled: m.etape === 'annulation', onclick: lancer('annuler') }));
    } else if (!m.telecharge) {
      gestes.append(reprendre('Réessayer'), el('button', { type: 'button', className: 'btn', textContent: 'Retirer', onclick: async () => {
        if (!confirm('Retirer ce match de la liste ? Ce qui a déjà été téléchargé sera effacé.')) return;
        try { await api(`/${m.id}`, 'DELETE'); } catch (e) { toast(e.message); }
        lister();
      } }));
    } else {
      if (m.fait) gestes.append(el('a', { className: 'btn btn-fort', href: `#${m.id}`, textContent: 'Ouvrir' }));
      if (m.transcript) gestes.append(el('button', { type: 'button', className: `btn${m.fait ? '' : ' btn-fort'}`, textContent: m.fait ? 'Réécrire le récit' : 'Analyser', onclick: lancer(m.fait ? 'refaire' : 'analyser') }));
      else gestes.append('Il manque le commentaire', reprendre('Le récupérer'));
    }
    return el('li', {}, el('b', { textContent: m.titre }), gestes, ...(m.erreur ? [el('p', { className: 'erreur', textContent: m.erreur })] : []));
  }));
  if (matchs.some((m) => m.etape && m.etape !== 'erreur')) minuterie = setTimeout(lister, 2500);
}

async function ajouter(url) {
  await api('', 'POST', { url, analyser: $('#analyser-ensuite').checked });
  lister();
}
$('#ajouter').onsubmit = async (e) => {
  e.preventDefault();
  $('#ajout-erreur').textContent = '';
  $('#ajouter-bouton').disabled = true;
  try { await ajouter($('#lien').value); $('#lien').value = ''; } catch (x) { $('#ajout-erreur').textContent = x.message; }
  $('#ajouter-bouton').disabled = false;
};

/* ---------- Un match ---------- */

async function ouvrir(id) {
  clearTimeout(minuterie);
  try { match = await api(`/${id}`); } catch (e) { toast(e.message); location.hash = ''; return; }
  document.title = `${match.equipes.join(' - ')}, XV Vision`;
  actif = null;
  suite = null;
  montrerVideo(null);
  $('#accueil').hidden = true;
  $('#match').hidden = false;
  $('#lieu').textContent = [match.competition, match.lieu].filter(Boolean).join(', ');
  const noms = [...new Set(match.moments.flatMap((m) => m.joueurs))].sort((a, b) => a.localeCompare(b));
  $('#highlights').value = '';
  $('#joueur').replaceChildren(new Option('Tous', ''), ...noms.map((n) => new Option(`${n} (${match.moments.filter((m) => m.joueurs.includes(n)).length})`, n)));
  $('#forts').checked = false;
  $('#travail-erreur').textContent = '';
  $('#action-erreur').textContent = '';
  choisie = null;
  cocherDefaut();
  afficherRecit();
  afficherAnalyse();
  afficherFil();
  afficherMomentum();
  afficherActions();
  afficherMoments();
  suivreVideo();
  montrer('recit');
  direMontages();
  annonces = new Set(match.passes.map((x) => x.no));
  suivreTravaux();
}

const paragraphe = (texte) => el('p', { textContent: texte });
const bloc = (titre, ...contenu) => el('section', {}, el('h2', { textContent: titre }), ...contenu);
function afficherRecit() {
  const v = match;
  const points = v.points.map((p) => el('li', {}, el('button', { type: 'button', onclick: () => { const m = match.moments.find((x) => x.debut === p.t); if (m) jouer(m); else aller(p.t); } },
    el('span', { textContent: p.minute ? ordinal(p.minute) : horodater(p.t) }), el('b', { textContent: `${p.score[0]} - ${p.score[1]}` }),
    el('span', {}, maillot(p.equipe), ` ${p.titre ?? v.equipes[p.equipe]}`))));
  $('#vue-recit').replaceChildren(
    el('p', { className: 'essentiel', textContent: v.essentiel }),
    ...(points.length ? [bloc('Les points', el('ol', { className: 'points' }, ...points))] : []),
    ...(v.momentum.length || v.transcript ? [bloc('Le momentum', ...momentumEcrit(v))] : []),
    ...v.recit.map((r) => bloc(r.titre, paragraphe(r.texte))),
    ...(v.joueurs.length ? [bloc('Les joueurs qui ont pesé', el('ul', { className: 'pesants' }, ...v.joueurs.map((j) => {
      const connu = v.moments.some((m) => m.joueurs.includes(j.nom));
      return el('li', {}, el('h3', {}, maillot(j.equipe), ` ${j.nom}`), paragraphe(j.texte),
        ...(connu ? [el('button', { type: 'button', className: 'btn', textContent: 'Voir ses actions', onclick: () => { $('#joueur').value = j.nom; $('#forts').checked = false; cocherDefaut(); afficherMoments(); montrer('moments'); } })] : []));
    })))] : []),
    ...(v.doutes.length ? [bloc('À vérifier', el('ul', { className: 'doutes' }, ...v.doutes.map((d) => el('li', { textContent: d }))))] : []),
    ...(v.ecrit ? [el('p', { className: 'fichier', textContent: `Ce récit est aussi dans le fichier ${v.fichier}` })] : []),
  );
}
const lettre = (equipe) => (equipe === null ? '' : 'AB'[equipe]);
const maillot = (equipe) => { const i = el('i', { className: 'maillot', title: match.equipes[equipe] ?? '' }); i.dataset.maillot = lettre(equipe); return i; };

/* ---------- Analyse détaillée ---------- */

function afficherAnalyse() {
  const a = match.analyse;
  $('[data-vue="analyse"]').hidden = !match.analysable;
  const lancer = el('button', { type: 'button', className: `btn${a ? '' : ' btn-fort'}`, id: 'calcul-analyse', onclick: fabriquer('analyse') });
  const zone = $('#vue-analyse');
  if (!a) {
    zone.replaceChildren(el('p', { className: 'essentiel', textContent: 'Pas encore d\'analyse détaillée pour ce match.' }),
      paragraphe('Claude cherche ce qui a fait gagner une équipe et perdre l\'autre, facteur par facteur. Ton récit et tes réglages ne changent pas.'), el('div', { className: 'gestes suite' }, lancer));
    direAnalyse();
    return;
  }
  const situe = (x, ...contenu) => el('li', {}, el('button', { type: 'button', onclick: () => aller(x.t) }, el('span', { textContent: x.minute ? ordinal(x.minute) : horodater(x.t) }), el('span', {}, ...contenu)));
  const situes = (liste, contenu) => el('ol', { className: 'points situes' }, ...liste.map((x) => situe(x, ...contenu(x))));
  const puces = (liste) => el('ul', { className: 'doutes' }, ...liste.map((x) => el('li', { textContent: x })));
  const facteur = (f) => {
    const li = el('li', {}, el('h3', { textContent: f.nom }),
      el('p', { className: 'type' }, el('b', { textContent: POIDS[f.poids] }), ...(f.avantage === null ? [', pas d\'avantage net'] : [', avantage ', maillot(f.avantage), ` ${a.equipes[f.avantage]}`]), ...(f.confiance === 1 ? [', peu d\'indices'] : [])),
      paragraphe(f.texte), ...(f.preuves.length ? [situes(f.preuves, (p) => [p.texte])] : []));
    li.dataset.poids = f.poids;
    return li;
  };
  zone.replaceChildren(
    el('p', { className: 'essentiel', textContent: a.verdict }),
    bloc(a.titres[0], ...a.victoire.map(paragraphe)),
    bloc(a.titres[1], ...a.defaite.map(paragraphe)),
    bloc('Les chiffres', el('table', { className: 'chiffres' },
      el('thead', {}, el('tr', {}, el('td'), ...[0, 1].map((e) => el('th', { scope: 'col' }, maillot(e), ` ${a.equipes[e]}`)))),
      el('tbody', {}, ...a.lignes.map(([nom, valeurs]) => el('tr', {}, el('th', { scope: 'row', textContent: nom }), ...valeurs.map((x) => el('td', { textContent: x }))))))),
    bloc('Les facteurs', el('ul', { className: 'pesants facteurs' }, ...a.facteurs.map(facteur))),
    ...(a.tournants.length ? [bloc('Les tournants', situes(a.tournants, (x) => [el('b', { textContent: x.titre }), el('span', { className: 'detail', textContent: x.texte })]))] : []),
    ...(a.bascules.length ? [bloc('Ce qui aurait pu tout changer', situes(a.bascules, (x) => [x.texte]))] : []),
    ...(a.pistes.length ? [bloc('À vérifier sur d\'autres matchs', paragraphe('Un seul match ne prouve rien. Ce sont des idées à comparer.'), puces(a.pistes))] : []),
    bloc('Limites', paragraphe('Analyse écrite par Claude d\'après le commentaire et le score lu à l\'image. Ce ne sont pas des statistiques officielles.'), puces(a.limites)),
    el('div', { className: 'gestes suite' }, el('button', { type: 'button', className: 'btn', textContent: 'Ouvrir le fichier texte', onclick: () => api(`/${match.id}/fichier-analyse`, 'POST').catch((e) => toast(e.message)) }), lancer),
    el('p', { className: 'fichier', textContent: `Cette analyse est dans le fichier ${a.chemin}` }),
  );
  direAnalyse();
}
function direAnalyse() {
  const b = $('#calcul-analyse');
  if (!b) return;
  const d = demande('analyse');
  b.disabled = !!d;
  b.textContent = d ? attente(d, 'Analyse en cours, quelques minutes') : match.analyse ? 'Refaire l\'analyse' : 'Écrire l\'analyse détaillée';
}

/** Le match en une bande : la couleur est celle de l'équipe qui mène, les repères sont les temps forts. */
function afficherFil() {
  const pc = (t) => `${(t / match.duree) * 100}%`;
  const etapes = [{ vu: 0, score: [0, 0] }, ...match.points];
  const bandes = etapes.map((p, i) => {
    const fin = etapes[i + 1]?.vu ?? match.duree;
    const [a, b] = p.score;
    const s = el('span', { className: 'bande', textContent: (fin - p.vu) / match.duree > 0.06 ? `${a}-${b}` : '' });
    s.dataset.mene = a === b ? '' : a > b ? 'A' : 'B';
    s.style.left = pc(p.vu);
    s.style.width = pc(fin - p.vu);
    return s;
  });
  const reperes = match.moments.filter((m) => m.importance === 3).map((m) => {
    const b = el('button', { type: 'button', className: 'repere', title: `${m.minute ? `${ordinal(m.minute)} : ` : ''}${m.titre}`, ariaLabel: m.titre, onclick: () => jouer(m) });
    b.style.left = pc(m.debut);
    return b;
  });
  const mi = el('span', { className: 'mi-temps', title: 'Mi-temps' });
  mi.style.left = pc(match.reprise ?? 0);
  $('#fil').replaceChildren(...bandes, ...(match.reprise ? [mi] : []), ...reperes, el('span', { className: 'tete-lecture' }));
}

/* ---------- Momentum ---------- */

const direPhase = (p) => (p.equipe === null ? FORCES[0] : `${match.equipes[p.equipe]}, ${FORCES[p.force]}`);
const minutes = (p) => (!p.minute ? horodater(p.debut) : p.minuteFin && p.minuteFin !== p.minute ? `${ordinal(p.minute)} à ${ordinal(p.minuteFin)}` : ordinal(p.minute));
function momentumEcrit(v) {
  if (!v.momentum.length) {
    return [paragraphe('Pas encore calculé pour ce match. Claude relit le commentaire pour dire qui domine, phase par phase. Ton récit et tes réglages ne changent pas.'),
      el('button', { type: 'button', className: 'btn', id: 'calcul-momentum', textContent: 'Calculer le momentum', onclick: fabriquer('momentum') })];
  }
  return [el('p', { className: 'type', textContent: 'Qui domine, phase par phase. C\'est une estimation d\'après le commentaire, pas une statistique officielle.' }),
    el('ol', { className: 'points phases' }, ...v.momentum.map((p) => el('li', {}, el('button', { type: 'button', onclick: () => aller(p.debut) },
      el('span', { textContent: minutes(p) }), el('span', {}, el('b', {}, ...(p.equipe === null ? [] : [maillot(p.equipe), ' ']), direPhase(p)), el('span', { className: 'detail', textContent: p.texte }))))))];
}
/** Au-dessus de la ligne, la première équipe domine ; en dessous, la seconde. Même échelle de temps que le fil du match. */
function afficherMomentum() {
  const phases = match.momentum;
  $('#momentum').hidden = $('#dynamique').hidden = !phases.length || !!montage;
  $('#momentum').replaceChildren(...phases.map((p) => {
    const montrerPhase = () => direDynamique(p);
    const b = el('button', { type: 'button', className: 'phase', ariaLabel: `${minutes(p)} : ${direPhase(p)}`, onclick: () => aller(p.debut), onmouseenter: montrerPhase, onfocus: montrerPhase, onmouseleave: () => direDynamique(), onblur: () => direDynamique() }, el('i'));
    b.dataset.mene = lettre(p.equipe);
    b.dataset.force = p.force;
    b.style.left = `${(p.debut / match.duree) * 100}%`;
    b.style.width = `${((p.fin - p.debut) / match.duree) * 100}%`;
    return b;
  }), el('span', { className: 'tete-lecture' }));
  direDynamique();
}
/** La phase survolée, sinon celle que la vidéo montre. */
function direDynamique(survol) {
  const p = survol ?? match?.momentum.filter((x) => x.debut <= video.currentTime).at(-1) ?? match?.momentum[0];
  const zone = $('#dynamique');
  if (!p || zone.dataset.phase === `${match.id}-${p.debut}`) return;
  zone.dataset.phase = `${match.id}-${p.debut}`;
  zone.replaceChildren(el('b', {}, `Momentum, ${minutes(p)} : `, ...(p.equipe === null ? [] : [maillot(p.equipe), ' ']), direPhase(p)), `. ${p.texte}`);
}

/* ---------- Vidéo verticale d'une action ---------- */

const GENRES = { touche: ['Touche', 'Touches'], melee: ['Mêlée', 'Mêlées'], essai: ['Essai', 'Essais'] };
const marqueur = (type) => { const i = el('i', { className: 'marqueur' }); i.dataset.type = type; return i; };
const quandAction = (a) => (a.minute ? `${ordinal(a.minute)} minute` : horodater(a.t));
/** Une ligne par genre : touches, mêlées, essais. Même échelle de temps que le fil et le momentum. */
function afficherActions() {
  if (!match.actions.some((a) => a.cle === choisie)) choisie = null;
  $('#actions').hidden = !match.actions.length || !!montage;
  $('#actions').replaceChildren(...match.actions.map((a) => {
    const nom = `${quandAction(a)} : ${a.titre}`;
    const b = el('button', { type: 'button', className: 'action', title: nom, ariaLabel: nom, onclick: () => choisir(a) }, marqueur(a.type));
    Object.assign(b.dataset, { type: a.type, cle: a.cle, equipe: lettre(a.equipe) });
    b.style.left = `${(a.t / match.duree) * 100}%`;
    return b;
  }), el('span', { className: 'tete-lecture' }));
  direAction();
}
function choisir(a) {
  choisie = a.cle;
  $('#action-erreur').textContent = '';
  aller(Math.max(0, a.type === 'essai' ? a.debut : a.t - 2));
  direAction();
}
function direAction() {
  const a = match.actions.find((x) => x.cle === choisie);
  const rang = match.actions.indexOf(a);
  const nombre = (type) => match.actions.filter((x) => x.type === type).length;
  for (const b of $$('.action')) b.setAttribute('aria-pressed', String(b.dataset.cle === choisie));
  $('#verticale').hidden = !!montage || !!match.ancien;
  $('#legende').replaceChildren(...Object.keys(GENRES).filter((t) => t === 'essai' || match.phasesVues).map((t) => el('span', {}, marqueur(t), ` ${GENRES[t][nombre(t) > 1 ? 1 : 0]} : ${nombre(t)}`)));
  $('#choix').hidden = !match.actions.length;
  $('#action-titre').textContent = a ? a.titre : 'Choisis une action sur la frise';
  $('#action-detail').textContent = a ? `${GENRES[a.type][0]}, ${quandAction(a)}` : 'Clique sur une marque, ou passe de l\'une à l\'autre avec les flèches';
  $('#action-avant').disabled = rang === 0 || !match.actions.length;
  $('#action-apres').disabled = rang === match.actions.length - 1;
  $('#action-regarder').hidden = !a?.video;
  $('#action-creer').hidden = !a;
  const creation = a && demande('combinaison', a.cle), recherche = demande('phases');
  $('#action-creer').className = `btn${a?.video ? '' : ' btn-fort'}`;
  $('#action-creer').textContent = creation ? attente(creation, 'Création en cours') : a?.video ? 'En créer une autre' : 'Créer la vidéo verticale';
  $('#chercher-phases').hidden = match.phasesVues;
  $('#chercher-phases').textContent = recherche ? attente(recherche, 'Recherche en cours') : 'Trouver les touches et les mêlées';
  $('#action-creer').disabled = !!creation;
  $('#chercher-phases').disabled = !!recherche;
  const bilan = a && match.bilanAction?.cle === a.cle ? match.bilanAction : null;
  $('#action-note').textContent = bilan ? bilan.note : a && !a.video ? 'Compte 3 à 5 minutes. Claude place les joueurs d\'après les images : regarde le résultat avant de le partager.' : !match.phasesVues ? 'Claude regarde tout le match une seule fois, compte quelques minutes.' : '';
}
const voisine = (pas) => () => {
  const rang = match.actions.findIndex((a) => a.cle === choisie);
  // Sans choix, les flèches partent de l'endroit où en est la vidéo.
  const suivante = rang >= 0 ? match.actions[rang + pas] : pas > 0 ? match.actions.find((a) => a.t >= video.currentTime) ?? match.actions.at(-1) : match.actions.findLast((a) => a.t <= video.currentTime) ?? match.actions[0];
  if (suivante) choisir(suivante);
};
$('#action-avant').onclick = voisine(-1);
$('#action-apres').onclick = voisine(1);
$('#action-regarder').onclick = () => { montrerVideo(match.actions.find((a) => a.cle === choisie).video); video.play().catch(() => {}); };

const cle = (m) => `${m.debut}-${m.fin}`;
const JOUEUR_MAX = 5 * 60; // secondes
/** Pour le match, tous les temps forts. Pour un joueur, ses actions les plus importantes, 5 minutes au plus. */
function cocherDefaut() {
  const joueur = $('#joueur').value;
  if (!joueur) { coches = new Set(match.moments.filter((m) => m.importance === 3).map(cle)); return; }
  coches = new Set();
  let total = 0;
  for (const m of match.moments.filter((x) => x.joueurs.includes(joueur)).sort((x, y) => y.importance - x.importance)) {
    if (total + m.fin - m.debut > JOUEUR_MAX) continue;
    coches.add(cle(m));
    total += m.fin - m.debut;
  }
}
const retenus = () => choisis().filter((m) => coches.has(cle(m)));
const choisis = () => match.moments.filter((m) => (!$('#joueur').value || m.joueurs.includes($('#joueur').value)) && (!$('#forts').checked || m.importance === 3));
function afficherMoments() {
  suite = null;
  direSuite();
  const liste = choisis();
  $('#moments').replaceChildren(...(liste.length ? liste.map((m) => {
    const coche = el('input', { type: 'checkbox', checked: coches.has(cle(m)), ariaLabel: `Retenir : ${m.titre}`, onchange: () => {
      if (coche.checked) coches.add(cle(m)); else coches.delete(cle(m));
      suite = null;
      direSuite();
      direSelection();
    } });
    const li = el('li', { className: `rang-${m.importance}` }, el('label', { className: 'coche' }, coche), el('button', { type: 'button', onclick: () => { suite = null; direSuite(); jouer(m); } },
      el('span', { className: 'minute', textContent: m.minute ? ordinal(m.minute) : horodater(m.debut) }),
      el('span', { className: 'corps' }, el('b', { textContent: m.titre }), el('span', { className: 'detail', textContent: m.texte }),
        ...(m.type === 'tmo' ? [el('span', { className: 'decision', textContent: `Décision : ${m.decision || 'non entendue'}` })] : []),
        el('span', { className: 'type' }, ...(m.equipe === null ? [] : [maillot(m.equipe), ' ']), TYPES[m.type]))));
    li.dataset.debut = m.debut;
    return li;
  }) : [el('li', { className: 'vide', textContent: 'Aucun moment avec ces filtres.' })]));
  direSelection();
  marquerActif();
}
function direSelection() {
  const liste = retenus();
  const s = Math.round(liste.reduce((n, m) => n + m.fin - m.debut, 0));
  $('#selection').textContent = liste.length ? `${liste.length} moment${liste.length > 1 ? 's' : ''} coché${liste.length > 1 ? 's' : ''}, ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : 'Aucun moment coché';
  $('#cocher').textContent = liste.length === choisis().length ? 'Tout décocher' : 'Tout cocher';
  $('#enchainer').disabled = !liste.length;
  $('#faire-clips').disabled = !liste.length;
  $('#faire-montage').disabled = !liste.length;
}
$('#cocher').onclick = () => {
  const tout = retenus().length === choisis().length;
  for (const m of choisis()) if (tout) coches.delete(cle(m)); else coches.add(cle(m));
  afficherMoments();
};

/* ---------- Clips et highlights ---------- */

/** Une demande de ce match encore dans la file : on ne la fait pas deux fois. */
const demande = (action, cle) => match.file.find((x) => x.match.id === match.id && x.action === action && x.etat !== 'annulation' && (!cle || x.cle === `${action} ${cle}`));
const attente = (d, enCours) => (d.etat === 'attente' ? 'En attente' : enCours);
const fabriquer = (action) => async () => {
  $('#travail-erreur').textContent = $('#action-erreur').textContent = '';
  const verticale = ['phases', 'combinaison'].includes(action);
  if (match.sansFile) { direErreur('Ovalyse a été mis à jour. Ferme toutes ses pages, attends 20 secondes, puis relance lancer.cmd.', verticale); return; }
  const id = match.id, avant = match.file.length;
  try {
    await api(`/${id}/${action}`, 'POST', action === 'combinaison' ? { action: choisie } : { moments: retenus().map(cle), joueur: $('#joueur').value, ...(action === 'occupation' && { highlights: $('#highlights').value.trim() }) });
    if (match?.id !== id) return;
    if (avant) toast(`${TRAVAUX[action]} : ajouté à la file`);
    await rafraichir();
  } catch (e) { if (match?.id === id) direErreur(e.message, verticale); }
};
/** L'erreur s'affiche près des boutons de clips, ou en bas de l'écran si on lit le récit. */
function direErreur(texte, verticale) { if (verticale) $('#action-erreur').textContent = texte; else if ($('#vue-moments').hidden) toast(texte); else $('#travail-erreur').textContent = texte; }
for (const b of $$('[data-fabrique]')) b.onclick = fabriquer(b.dataset.fabrique);
$('#faire-clips').onclick = fabriquer('clips');
$('#action-creer').onclick = fabriquer('combinaison');
$('#chercher-phases').onclick = fabriquer('phases');
$('#faire-montage').onclick = fabriquer('montage');

/** Met à jour tout ce qui dépend de la file : boutons, barre du bas, onglet. */
function direTravaux() {
  const miens = match.file.filter((x) => x.match.id === match.id);
  const t = miens.find((x) => x.etat !== 'attente') ?? miens[0];
  $('#compte').hidden = !miens.length;
  $('#compte').textContent = miens.length;
  $('#compte').ariaLabel = `, ${miens.length} en cours ou en attente`;
  placerGlisse();
  $('#travail').hidden = !t || !$('#vue-fabrication').hidden;
  if (t) {
    $('#annuler').disabled = t.etat === 'annulation';
    $('#annuler').dataset.no = t.no;
    avancer($('#avance'), t);
    const reste = miens.length - 1;
    $('#travail span').textContent = `${TRAVAUX[t.action]} : ${direEtape(t)}${reste ? `. Encore ${reste} en attente` : ''}`;
  }
  const calcul = $('#calcul-momentum'), d = demande('momentum');
  if (calcul) {
    calcul.disabled = !!d;
    calcul.textContent = d ? attente(d, 'Calcul en cours, environ une minute') : 'Calculer le momentum';
  }
  for (const b of $$('[data-fabrique]')) {
    const x = demande(b.dataset.fabrique);
    b.dataset.nom ??= b.textContent;
    b.disabled = !!x;
    b.textContent = x ? attente(x, 'En cours') : b.dataset.nom;
  }
  direAnalyse();
  direAction();
  afficherFabrication();
}
const etapeDe = (t) => t.etapes.find((e) => e.etat === 'cours');
const compte = (e) => (!e?.total ? '' : e.nom === 'highlights' ? `${Math.min(100, Math.floor(e.faits / e.total * 100))}\u00a0%` : `${e.faits} sur ${e.total}`);
const direEtape = (t) => (t.etat !== 'cours' ? ETAPES[t.etat] : [ETAPES[etapeDe(t)?.nom ?? 'depart'] ?? etapeDe(t).nom, compte(etapeDe(t))].filter(Boolean).join(' : '));
function avancer(p, t) { const e = etapeDe(t); if (e?.total) { p.max = e.total; p.value = e.faits; } else p.removeAttribute('value'); }
$('#voir-etapes').onclick = () => { montrer('fabrication'); $('[data-vue="fabrication"]').focus(); };
$('#annuler').onclick = () => arreter(Number($('#annuler').dataset.no));
async function arreter(no) {
  const t = match.file.find((x) => x.no === no);
  try {
    await api(`/${t?.match.id ?? match.id}/annuler/${no}`, 'POST');
    if (t?.etat === 'attente') toast(`${TRAVAUX[t.action]} : retiré de la file`);
  } catch (e) { toast(e.message); }
  await rafraichir().catch(() => {});
}

const FINIS = { momentum: 'Le momentum est prêt', analyse: 'L\'analyse détaillée est prête', phases: 'Les touches et les mêlées sont sur la frise', analyser: 'Le récit est prêt, recharge la page pour le lire', refaire: 'Le récit est prêt, recharge la page pour le lire' };
async function rafraichir() {
  const id = match.id;
  const neuf = await api(`/${id}`);
  if (match?.id !== id) return;
  for (const c of ['travail', 'file', 'passes', 'montages', 'miniatures', 'bilanAction']) match[c] = neuf[c];
  if (JSON.stringify(neuf.actions) !== JSON.stringify(match.actions) || neuf.phasesVues !== match.phasesVues) { Object.assign(match, { actions: neuf.actions, phasesVues: neuf.phasesVues }); afficherActions(); }
  if (neuf.moments.length !== match.moments.length) {
    // Les nouvelles actions ne sont pas cochées : la sélection reste celle de l'utilisateur.
    Object.assign(match, { moments: neuf.moments, complete: neuf.complete });
    afficherFil();
    afficherMoments();
  }
  if (JSON.stringify(neuf.analyse) !== JSON.stringify(match.analyse)) { match.analyse = neuf.analyse; afficherAnalyse(); }
  if (neuf.momentum.length !== match.momentum.length) {
    match.momentum = neuf.momentum;
    afficherRecit();
    afficherMomentum();
  }
  for (const x of match.passes.filter((p) => !annonces.has(p.no)).reverse()) {
    annonces.add(x.no);
    direMontages();
    if (x.etat === 'rate') direErreur(`${TRAVAUX[x.action]} : ${x.erreur}`, ['phases', 'combinaison'].includes(x.action));
    else toast(x.etat === 'annule' ? `${TRAVAUX[x.action]} : annulé` : FINIS[x.action] ?? `${TRAVAUX[x.action]} : étapes terminées. La démo ne fabrique pas de vidéo.`);
  }
  suivreTravaux();
}
/** Regarde la file tant qu'elle n'est pas vide, y compris quand c'est un autre match qui passe avant. */
function suivreTravaux() {
  clearTimeout(minuterie);
  direTravaux();
  const id = match.id;
  if (match.file.length) minuterie = setTimeout(() => { if (match?.id === id) rafraichir().catch((e) => { if (match?.id !== id) return; $('#travail-erreur').textContent = e.message; match.file = []; direTravaux(); }); }, 1000);
}

/* ---------- Fabrication : ce qui est fait, en cours et à venir ---------- */

const duree = (s) => (s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, '0')}` : ''}` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`);
const quand = (ms) => { const d = new Date(ms), h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `aujourd'hui à ${h}` : `le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${h}`; };
const tokens = (n) => (!n ? '' : n < 1000 ? `${n} tokens` : n < 1e6 ? `${Math.round(n / 1000)} k tokens` : `${(n / 1e6).toFixed(1).replace('.', ',')} M tokens`);
const DIRE = { avenir: 'à venir', arretee: 'arrêté ici' };
const intitule = (t) => el('div', {}, el('h3', { textContent: TRAVAUX[t.action] ?? t.action }), ...[t.detail, t.match.id === match.id ? '' : `Autre match : ${t.match.titre}`].filter(Boolean).map((x) => el('p', { className: 'type', textContent: x })));
const etapes = (t) => el('ol', { className: 'etapes' }, ...t.etapes.map((e) => {
  const li = el('li', {}, el('span', { textContent: ETAPES[e.nom] ?? e.nom }), el('span', { className: 'type', textContent: e.etat === 'cours' ? '' : e.etat === 'faite' ? [tokens(e.tokens), duree(e.secondes)].filter(Boolean).join(', ') : t.fin && e.etat === 'avenir' ? 'pas fait' : [tokens(e.tokens), DIRE[e.etat]].filter(Boolean).join(', ') }), ...(e.etat === 'cours' ? [el('progress', { ariaLabel: 'Avancement de cette étape' })] : []));
  li.dataset.etat = e.etat;
  if (e.etat === 'cours') li.ariaCurrent = 'step';
  return li;
}));
const depliees = new Set();
const deplier = (t, texte) => { const d = el('details', { open: depliees.has(t.no), ontoggle: () => { if (d.open) depliees.add(t.no); else depliees.delete(t.no); } }, el('summary', { textContent: texte }), etapes(t)); return d; };
const stopper = (t, texte) => { const b = el('button', { type: 'button', className: 'btn', textContent: texte, ariaLabel: `${texte} : ${TRAVAUX[t.action]}`, disabled: t.etat === 'annulation', onclick: () => { b.disabled = true; arreter(t.no); } }); b.dataset.no = t.no; return b; };
let dessin = '';
function afficherFabrication() {
  const zone = $('#vue-fabrication');
  const actuel = match.file.find((x) => x.etat !== 'attente'), suivants = match.file.filter((x) => x.etat === 'attente');
  // Redessiné seulement quand une étape change : un bouton ne disparaît pas sous le clic.
  const forme = JSON.stringify([match.id, match.sansFile, match.montages, match.file.map((x) => [x.no, x.etat, x.etapes.map((e) => [e.nom, e.etat])]), match.passes.map((x) => x.no)]);
  if (forme !== dessin) {
    dessin = forme;
    const focus = zone.contains(document.activeElement) ? document.activeElement.dataset.no : null;
    const passe = (t) => {
      const li = el('li', {}, intitule(t), el('p', { className: 'issue', textContent: `${{ fini: 'Terminé', annule: 'Annulé', rate: 'Raté' }[t.etat]} ${quand(t.fin)}, en ${duree(t.secondes)}${t.tokens ? `, ${tokens(t.tokens)}` : ''}` }));
      li.dataset.etat = t.etat;
      if (t.erreur) li.append(el('p', { className: 'erreur', textContent: t.erreur }));
      if (t.notes) li.append(el('ul', { className: 'doutes' }, ...t.notes.map((n) => el('li', { textContent: n }))));
      if (match.montages.includes(t.video)) li.append(el('button', { type: 'button', className: 'btn', textContent: 'Regarder la vidéo', onclick: () => { montrerVideo(t.video); video.play().catch(() => {}); } }));
      if (t.etapes.length) li.append(deplier(t, 'Étapes'));
      return li;
    };
    zone.replaceChildren(
      bloc('En cours', actuel ? el('div', { className: 'atelier' }, el('div', { className: 'tete-travail' }, intitule(actuel), stopper(actuel, 'Annuler')), el('p', { className: 'type', id: 'depuis' }), etapes(actuel))
        : el('p', { className: 'vide', textContent: match.sansFile ? 'Ovalyse a été mis à jour. Ferme toutes ses pages, attends 20 secondes, puis relance lancer.cmd.' : suivants.length ? 'La suivante démarre.' : 'Rien en ce moment. Demande une vidéo dans l\'onglet Moments : ses étapes s\'affichent ici.' })),
      ...(suivants.length ? [bloc('Ensuite', el('p', { className: 'type', textContent: 'Une seule à la fois, dans cet ordre.' }), el('ol', { className: 'travaux' }, ...suivants.map((t) => el('li', {}, el('div', { className: 'tete-travail' }, intitule(t), stopper(t, 'Retirer')), deplier(t, 'Étapes prévues')))))] : []),
      ...(match.passes.length ? [bloc('Terminé', el('ol', { className: 'travaux' }, ...match.passes.map(passe)))] : []),
    );
    if (focus) (zone.querySelector(`button[data-no="${focus}"]:not(:disabled)`) ?? $('[data-vue="fabrication"]')).focus();
  }
  if (!actuel) return;
  $('#depuis').textContent = actuel.etat === 'annulation' ? ETAPES.annulation : `Commencé il y a ${duree(actuel.secondes)}${actuel.tokens ? `, ${tokens(actuel.tokens)} utilisés` : ''}`;
  const ici = etapeDe(actuel), li = $('#vue-fabrication [aria-current="step"]');
  if (ici && li) { li.querySelector('.type').textContent = [compte(ici), tokens(ici.tokens), duree(ici.secondes)].filter(Boolean).join(', '); avancer(li.querySelector('progress'), actuel); }
}
function direMontages() {
  $('#montages').hidden = false;
  $('#montages').replaceChildren(...match.montages.map((nom) => el('button', { type: 'button', className: 'btn', textContent: `Regarder ${nom.replace(/\.mp4$/, '')}`, onclick: () => { montrerVideo(nom); video.play().catch(() => {}); } })),
    el('button', { type: 'button', className: 'btn', textContent: 'Ouvrir le dossier', onclick: () => api(`/${match.id}/dossier`, 'POST').catch((e) => toast(e.message)) }),
    ...(match.miniatures ? [el('button', { type: 'button', className: 'btn', textContent: 'Ouvrir les miniatures et les textes', onclick: () => api(`/${match.id}/dossier-miniatures`, 'POST').catch((e) => toast(e.message)) })] : []));
}
function montrerVideo(nom) {
  montage = nom;
  regle = null;
  $('#reglage').hidden = true;
  suite = null;
  direSuite();
  video.src = '../match-demo.mp4';
  $('#revenir').hidden = !nom;
  $('#marque').hidden = !!nom;
  $('#fil').hidden = !!nom;
  $('#momentum').hidden = $('#dynamique').hidden = !!nom || !match.momentum.length;
  $('#actions').hidden = !!nom || !match.actions.length;
  $('#verticale').hidden = !!nom || !!match.ancien;
  actif = null;
  $('#en-cours').textContent = nom ? nom.replace(/\.mp4$/, '') : '';
}
$('#revenir').onclick = () => montrerVideo(null);

/* ---------- Vidéo ---------- */

function aller(t) { if (montage) montrerVideo(null); video.currentTime = t; video.play().catch(() => {}); }
function jouer(m) { aller(m.debut); regle = m; direReglage(); }

/* ---------- Réglage d'un clip ---------- */

const precis = (s) => `${horodater(s)}${s % 1 ? `,${Math.round((s % 1) * 10)}` : ''}`;
function direReglage() {
  $('#reglage').hidden = !regle;
  if (regle) {
    $('#reglage-titre').textContent = `${regle.minute ? `${ordinal(regle.minute)} : ` : ''}${regle.titre}`;
    $('#reglage-bornes').textContent = `Clip de ${precis(regle.debut)} à ${precis(regle.fin)}, ${Math.round(regle.fin - regle.debut)} s`;
    $('#retablir').hidden = !regle.regle;
  }
  marquerActif();
}
async function regler(changement) {
  const ancien = cle(regle);
  const boutons = $$('#reglage button');
  for (const b of boutons) b.disabled = true;
  try {
    const neuf = await api(`/${match.id}/moment`, 'POST', { moment: ancien, ...changement });
    if (match?.id !== neuf.id) return;
    match = neuf;
    suivreTravaux();
    if (coches.delete(ancien)) coches.add(neuf.reglage);
    regle = match.moments.find((m) => cle(m) === neuf.reglage);
    actif = null;
    afficherRecit();
    afficherFil();
    afficherActions();
    afficherMoments();
    direReglage();
    suivreVideo();
  } catch (e) { toast(e.message); } finally { for (const b of boutons) b.disabled = false; }
}
const ici = () => Math.round(video.currentTime * 10) / 10;
$('#debut-ici').onclick = () => regler({ debut: ici() });
$('#fin-ici').onclick = () => { video.pause(); regler({ fin: ici() }); };
$('#retablir').onclick = () => regler({ retablir: true });
$('#revoir').onclick = () => { suite = [regle]; jouer(regle); direSuite(); };
$('#moins').onclick = () => { video.pause(); video.currentTime -= 1; };
$('#plus').onclick = () => { video.pause(); video.currentTime += 1; };
function direSuite() { $('#enchainer').textContent = suite ? 'Arrêter' : 'Enchaîner'; }
$('#enchainer').onclick = () => {
  if (suite) { suite = null; video.pause(); } else {
    suite = retenus();
    if (!suite.length) { suite = null; return; }
    if (montage) { const garde = suite; montrerVideo(null); suite = garde; }
    jouer(suite[0]);
  }
  direSuite();
};
function suivreVideo() {
  const t = video.currentTime;
  if (!match || montage) return;
  if (suite && !video.seeking && t >= suite[0].fin) {
    suite = suite.slice(1);
    if (suite.length) jouer(suite[0]);
    else { suite = null; video.pause(); }
    direSuite();
  }
  for (const tete of $$('.tete-lecture')) tete.style.left = `${(t / match.duree) * 100}%`;
  if (!$('.phase:hover, .phase:focus-visible')) direDynamique();
  const score = match.points.filter((p) => p.vu <= t).at(-1)?.score ?? [0, 0];
  const etat = match.id + score.join('-');
  if ($('#marque').dataset.etat !== etat) {
    $('#marque').dataset.etat = etat;
    $('#marque').replaceChildren(el('span', {}, maillot(0), ` ${match.equipes[0]}`), el('b', { textContent: match.points.length ? `${score[0]} - ${score[1]}` : 'contre' }), el('span', {}, `${match.equipes[1]} `, maillot(1)));
  }
  const m = match.moments.filter((x) => x.debut <= t && t < x.fin).at(-1) ?? null;
  if (m !== actif) { actif = m; marquerActif(); }
}
function marquerActif() {
  $('#en-cours').textContent = actif && actif !== regle ? `${actif.minute ? `${ordinal(actif.minute)} : ` : ''}${actif.titre}` : '';
  for (const li of $$('#moments li')) {
    const oui = actif !== null && Number(li.dataset.debut) === actif.debut;
    if (oui) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
  }
}
video.addEventListener('loadedmetadata', () => video.classList.toggle('haute', video.videoHeight > video.videoWidth));
video.addEventListener('timeupdate', suivreVideo);
video.addEventListener('seeked', suivreVideo);
video.addEventListener('error', () => { if (match) toast('La vidéo ne se lit pas ici. Le récit reste disponible.'); });

/** Le Monteur, dans la conversation, a pu changer des moments pendant que la page était ouverte. */
addEventListener('focus', async () => {
  if (!match || match.file.length) return;
  const id = match.id;
  const neuf = await api(`/${id}`).catch(() => null);
  if (!neuf || match?.id !== id) return;
  const pareil = JSON.stringify([neuf.moments, neuf.montages, neuf.momentum, neuf.analyse, neuf.actions, neuf.passes, neuf.file]) === JSON.stringify([match.moments, match.montages, match.momentum, match.analyse, match.actions, match.passes, match.file]);
  if (pareil) return;
  const connus = new Map(match.moments.map((m) => [m.titre, coches.has(cle(m))]));
  const titre = regle?.titre;
  const joueur = $('#joueur').value;
  match = neuf;
  coches = new Set(match.moments.filter((m) => connus.get(m.titre) ?? (!joueur && m.importance === 3)).map(cle));
  regle = match.moments.find((m) => m.titre === titre) ?? null;
  actif = null;
  suite = null;
  afficherRecit();
  afficherAnalyse();
  afficherFil();
  afficherMomentum();
  afficherActions();
  afficherMoments();
  direReglage();
  direMontages();
  suivreTravaux();
  toast('Les moments ont été mis à jour');
});

/* ---------- Navigation ---------- */

function placerGlisse() {
  const b = $('[data-vue][aria-pressed="true"]');
  if (b) $('.glisse').style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`;
}
function montrer(vue) {
  for (const b of $$('[data-vue]')) {
    b.setAttribute('aria-pressed', String(b.dataset.vue === vue));
    $(`#vue-${b.dataset.vue}`).hidden = b.dataset.vue !== vue;
  }
  placerGlisse();
  if (match) $('#travail').hidden = vue === 'fabrication' || !match.file.some((x) => x.match.id === match.id);
}
for (const b of $$('[data-vue]')) b.onclick = () => montrer(b.dataset.vue);
$('#joueur').onchange = () => { cocherDefaut(); afficherMoments(); };
$('#forts').onchange = afficherMoments;
function router() {
  const id = location.hash.slice(1);
  $('#retour').textContent = id ? 'Tous les matchs' : 'Ovalyse';
  $('#retour').href = id ? '#' : '../index.html';
  if (id) { ouvrir(id); return; }
  match = null;
  montage = null;
  video.pause();
  video.removeAttribute('src');
  video.load();
  document.title = 'XV Vision';
  $('#match').hidden = true;
  $('#accueil').hidden = false;
  lister();
}
addEventListener('hashchange', router);
router();
