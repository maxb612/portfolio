// Logique pure : aucune dépendance au navigateur, testée par test/logique.test.mjs.
// Les temps sont en secondes, dans le temps de la vidéo (ou du chrono).

export const ACTIONS = [
  { id: 'essai', touche: 'e', nom: 'Essai', groupe: 'Points', points: 5 },
  { id: 'transformation', touche: 't', nom: 'Transformation', groupe: 'Points', points: 2 },
  { id: 'but-penalite', touche: 'b', nom: 'But de pénalité', groupe: 'Points', points: 3 },
  { id: 'drop', touche: 'd', nom: 'Drop', groupe: 'Points', points: 3 },
  { id: 'essai-penalite', touche: 'z', nom: 'Essai de pénalité', groupe: 'Points', points: 7 },
  { id: 'tir-manque', touche: 'h', nom: 'Tir au but manqué', groupe: 'Points' },
  { id: 'ruck-gagne', touche: 'r', nom: 'Ruck gagné', groupe: 'Jeu' },
  { id: 'franchissement', touche: 'f', nom: 'Franchissement', groupe: 'Jeu' },
  { id: 'jeu-au-pied', touche: 'j', nom: 'Jeu au pied', groupe: 'Jeu' },
  { id: 'en-avant', touche: 'a', nom: 'En-avant', groupe: 'Jeu' },
  { id: 'plaquage', touche: 'p', nom: 'Plaquage réussi', groupe: 'Défense' },
  { id: 'plaquage-manque', touche: 'm', nom: 'Plaquage manqué', groupe: 'Défense' },
  { id: 'ballon-recupere', touche: 'g', nom: 'Ballon récupéré', groupe: 'Défense' },
  { id: 'touche-gagnee', touche: 'l', nom: 'Touche gagnée', groupe: 'Conquête' },
  { id: 'touche-perdue', touche: 'k', nom: 'Touche perdue', groupe: 'Conquête' },
  { id: 'melee-gagnee', touche: 's', nom: 'Mêlée gagnée', groupe: 'Conquête' },
  { id: 'melee-perdue', touche: 'q', nom: 'Mêlée perdue', groupe: 'Conquête' },
  { id: 'penalite-concedee', touche: 'c', nom: 'Pénalité concédée', groupe: 'Discipline' },
  { id: 'carton-jaune', touche: 'y', nom: 'Carton jaune', groupe: 'Discipline' },
  { id: 'carton-rouge', touche: 'x', nom: 'Carton rouge', groupe: 'Discipline' },
];
export const PAR_ID = new Map(ACTIONS.map((a) => [a.id, a]));
export const PAR_TOUCHE = new Map(ACTIONS.map((a) => [a.touche, a]));

// Démo : le match est rejoué en accéléré, une seconde de vidéo vaut 20 secondes de jeu.
const RYTHME = 20;
const deux = (n) => String(n).padStart(2, '0');

export function formatTemps(s) {
  const t = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h ? `${h}:${deux(m)}:${deux(t % 60)}` : `${m}:${deux(t % 60)}`;
}

/** « 75:30 », « 1:15:30 » ou « 90 » (secondes). null si illisible. */
export function lireTemps(texte) {
  const m = /^(?:(\d+):)?(?:(\d+):)?(\d+)$/.exec(String(texte).trim());
  if (!m) return null;
  const parts = String(texte).trim().split(':').map(Number);
  if (parts.slice(1).some((n) => n > 59)) return null;
  return parts.reduce((total, n) => total * 60 + n, 0);
}

/** Convertit un temps vidéo en mi-temps et secondes de jeu. null avant le coup d'envoi. */
export function tempsMatch(t, reperes = {}) {
  const { debut1 = null, debut2 = null } = reperes;
  if (debut2 !== null && t >= debut2) return { mi: 2, s: 2400 + (t - debut2) * RYTHME };
  if (debut1 !== null && t >= debut1) return { mi: 1, s: (t - debut1) * RYTHME };
  return null;
}

/** Minute de jeu comme au tableau d'affichage : 12', 40+2', 80+1'. */
export function minuteMatch(t, reperes) {
  const m = tempsMatch(t, reperes);
  if (!m) return null;
  const minute = Math.floor(m.s / 60) + 1;
  const fin = m.mi * 40;
  return minute > fin ? `${fin}+${minute - fin}'` : `${minute}'`;
}

export const trier = (liste) => [...liste].sort((a, b) => a.t - b.t);

export function score(match) {
  const total = { A: 0, B: 0 };
  for (const a of match.actions) total[a.equipe] += PAR_ID.get(a.type)?.points ?? 0;
  return total;
}

/**
 * Secondes de possession. Chaque marque vaut jusqu'à la suivante ; la dernière
 * s'arrête au dernier événement noté. La reprise coupe la possession en cours.
 */
export function possession(match, periode = 0) {
  const { debut1 = null, debut2 = null } = match.reperes;
  const total = { A: 0, B: 0 };
  if (periode === 1 && debut1 === null) return total;
  if (periode === 2 && debut2 === null) return total;
  const min = periode === 2 ? debut2 : debut1 ?? 0;
  const max = periode === 1 ? debut2 ?? Infinity : Infinity;
  const marques = trier(match.possessions);
  const dernier = Math.max(0, ...match.actions.map((a) => a.t), ...marques.map((p) => p.t));
  marques.forEach((p, i) => {
    if (p.equipe !== 'A' && p.equipe !== 'B') return;
    let fin = marques[i + 1]?.t ?? dernier;
    if (debut2 !== null && p.t < debut2) fin = Math.min(fin, debut2);
    total[p.equipe] += Math.max(0, Math.min(fin, max) - Math.max(p.t, min));
  });
  return total;
}

/** Une ligne par statistique : { nom, A, B, texteA, texteB }. A et B servent aux barres. */
export function statistiques(match, periode = 0) {
  const actions = periode
    ? match.actions.filter((a) => tempsMatch(a.t, match.reperes)?.mi === periode)
    : match.actions;
  const n = (equipe, type) => actions.filter((a) => a.equipe === equipe && a.type === type).length;
  const nombre = (nom, type) => {
    const A = n('A', type);
    const B = n('B', type);
    return { nom, A, B, texteA: String(A), texteB: String(B) };
  };
  const taux = (nom, ok, rate) => {
    const cote = (e) => {
      const reussi = n(e, ok);
      const tout = reussi + n(e, rate);
      return tout
        ? { v: reussi / tout, texte: `${Math.round((100 * reussi) / tout)} % (${reussi}/${tout})` }
        : { v: 0, texte: '–' };
    };
    const A = cote('A');
    const B = cote('B');
    return { nom, A: A.v, B: B.v, texteA: A.texte, texteB: B.texte };
  };
  const pos = possession(match, periode);
  const tout = pos.A + pos.B;
  const pA = tout ? Math.round((100 * pos.A) / tout) : 0;
  const points = score({ actions });
  return [
    { nom: 'Points', A: points.A, B: points.B, texteA: String(points.A), texteB: String(points.B) },
    {
      nom: 'Possession', A: pos.A, B: pos.B,
      texteA: tout ? `${pA} % (${formatTemps(pos.A)})` : '–',
      texteB: tout ? `${100 - pA} % (${formatTemps(pos.B)})` : '–',
    },
    nombre('Essais', 'essai'),
    nombre('Franchissements', 'franchissement'),
    nombre('Rucks gagnés', 'ruck-gagne'),
    nombre('Jeu au pied', 'jeu-au-pied'),
    taux('Plaquages réussis', 'plaquage', 'plaquage-manque'),
    nombre('Ballons récupérés', 'ballon-recupere'),
    taux('Touches gagnées', 'touche-gagnee', 'touche-perdue'),
    taux('Mêlées gagnées', 'melee-gagnee', 'melee-perdue'),
    nombre('En-avant', 'en-avant'),
    nombre('Pénalités concédées', 'penalite-concedee'),
    nombre('Cartons jaunes', 'carton-jaune'),
    nombre('Cartons rouges', 'carton-rouge'),
  ];
}

/** CSV pour Excel en français : point-virgule, virgule décimale. */
export function versCsv(match) {
  const cellule = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // empêche Excel d'y voir une formule
    return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const nb = (v) => (v == null ? '' : v.toFixed(1).replace('.', ','));
  const lignes = [['Temps vidéo', 'Secondes', 'Mi-temps', 'Minute', 'Équipe', 'Action', 'Points', 'Longueur (m)', 'Largeur (m)']];
  for (const a of trier(match.actions)) {
    const def = PAR_ID.get(a.type);
    lignes.push([
      formatTemps(a.t), nb(a.t), tempsMatch(a.t, match.reperes)?.mi ?? '',
      minuteMatch(a.t, match.reperes) ?? '', match.equipes[a.equipe].nom,
      def?.nom ?? a.type, def?.points ?? '', nb(a.x), nb(a.y),
    ]);
  }
  return '\uFEFF' + lignes.map((l) => l.map(cellule).join(';')).join('\r\n') + '\r\n';
}

/** Identifiant d'une vidéo depuis un lien YouTube, ou null. */
export function idYoutube(lien) {
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(lien.trim()) ? lien.trim() : `https://${lien.trim()}`);
  } catch {
    return null;
  }
  const hote = url.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (hote === 'youtu.be') id = url.pathname.split('/')[1];
  else if (hote === 'youtube.com' || hote === 'youtube-nocookie.com') {
    id = url.searchParams.get('v') ?? /^\/(?:embed|live|shorts)\/([^/]+)/.exec(url.pathname)?.[1];
  }
  return /^[\w-]{11}$/.test(id ?? '') ? id : null;
}
