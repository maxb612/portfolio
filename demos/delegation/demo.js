// Démo : les tâches, les durées et les quotas sont inventés. Une délégation démarre et se termine toute seule.
(() => {
  let a = 42; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const MODEL = {gemini: 'gemini-pro', sonnet: 'claude-sonnet', haiku: 'claude-haiku', qwen: 'qwen-coder', codex: 'codex', claude: 'claude-opus'};
  const T = {
    claude: ['Préparer la nouvelle page d’accueil', 'Relire le plan de la boutique', 'Assembler les réponses des autres modèles', 'Choisir la structure de la base de recettes', 'Répondre sur le choix des couleurs'],
    gemini: ['Résumer 40 fiches produits', 'Lire toute la documentation de l’API météo', 'Comparer trois bibliothèques de calendrier', 'Chercher les doublons dans le catalogue', 'Résumer les avis clients du mois'],
    sonnet: ['Corriger le tri du tableau de stocks', 'Découper le fichier panier.js en trois', 'Ajouter le mode sombre au formulaire', 'Corriger la date affichée sur la facture'],
    haiku: ['Trouver où est calculée la TVA', 'Lister les images sans texte alternatif', 'Repérer les liens cassés du site', 'Trouver les fonctions inutilisées'],
    qwen: ['Écrire un texte court pour la page 404', 'Proposer dix noms de recettes', 'Reformuler le message de bienvenue'],
    codex: ['Écrire les tests du module livraison', 'Vérifier le calcul des frais de port']};
  const WHY = {gemini: 'La lecture est terminée. Trois points ressortent : les fiches les plus longues sont aussi les moins consultées, sept produits ont la même description, et deux catégories pourraient être réunies.', sonnet: 'C’est corrigé. L’erreur venait d’une comparaison entre un texte et un nombre. J’ai ajouté un test qui couvre ce cas.', haiku: 'Trouvé : quatre fichiers concernés, le principal est src/panier/calcul.js, ligne 48.', qwen: 'Cette page a pris la tangente. Reviens à l’accueil, le reste est toujours là.', codex: 'Douze tests ajoutés, tous passent. Le cas d’un panier vide n’était pas couvert.', claude: 'Voici le plan retenu : une page par recette, une recherche en haut, et les favoris gardés sur l’appareil.'};
  const events = []; let n = 0;
  function make(kind, start, status = 'done') {
    const direct = kind === 'claude', len = {gemini: 95, sonnet: 140, haiku: 28, qwen: 22, codex: 180, claude: 210}[kind] * (.5 + r() * 1.3) * 1000, out = Math.round({gemini: 2600, sonnet: 4200, haiku: 700, qwen: 420, codex: 3300, claude: 3900}[kind] * (.5 + r())), ko = status === 'failed', sent = Math.round(500 + r() * 1400);
    const e = {id: 'demo' + n++, kind, start, status, task: T[kind][Math.floor(r() * T[kind].length)], model: MODEL[kind], title: ['Boutique', 'Carnet de recettes', 'Site vitrine'][Math.floor(r() * 3)], direct, tools: Math.floor(r() * 9)};
    if (status === 'running') return {...e, len, out, sent};
    return finish({...e, len, out, sent}, start + len, ko);
  }
  function finish({len, out, sent, ...e}, end, ko) {
    Object.assign(e, {end, status: ko ? 'failed' : 'done'});
    if (!ko) e.usage = {out, in: Math.round(out * (2 + r() * 5)), cache: Math.round(out * (8 + r() * 20))};
    if (!e.direct) { const claude = ['sonnet', 'haiku'].includes(e.kind), cost = Math.round(sent / 3.5); e.sent = sent; e.saved = {out: (ko ? 0 : out) - cost, in: ko ? -120 : Math.round(out * (claude ? 3.2 : 1.1)), measured: e.kind !== 'codex', claude}; }
    return e;
  }
  const now = Date.now(), KIND = ['claude', 'gemini', 'sonnet', 'haiku', 'claude', 'gemini', 'qwen', 'sonnet', 'claude', 'codex', 'haiku'];
  let t = now - 4 * 6e4;
  for (let i = 0; i < 95; i++) { events.push(make(KIND[i % KIND.length], t, i % 17 === 9 ? 'failed' : 'done')); t -= (i < 30 ? 4 + r() * 22 : 40 + r() * 170) * 6e4; }
  const extra = {limits: {
    claude: {at: now, windows: [{name: '5 heures', left: 62, reset: now + 2.4 * 36e5}, {name: 'Semaine', left: 48, reset: now + 3.2 * 864e5}]},
    gemini: {at: now, windows: [{name: 'Jour', left: 81, reset: now + 9 * 36e5}]},
    codex: {at: now, windows: [{name: '5 heures', left: 94, reset: now + 3.1 * 36e5}, {name: 'Semaine', left: 17, reset: now + 1.6 * 864e5}]}},
    qwen: [{name: 'qwen-coder', size: 5.2e9}]};
  let live = null, tell = () => {};
  const LIVE = ['gemini', 'sonnet', 'haiku']; let k = 0;
  function begin(ago = 0) { live = make(LIVE[k++ % 3], Date.now() - ago, 'running'); events.unshift(live); tell(); setTimeout(end, 26000 + r() * 12000); }
  function end() { events[events.indexOf(live)] = finish(live, Date.now(), false); live = null; tell(); setTimeout(begin, 7000); }
  window.EventSource = class { readyState = 1; constructor() { tell = () => this.onmessage?.({data: JSON.stringify({events, extra})}); setTimeout(tell); } close() { this.readyState = 2; tell = () => {}; } };
  begin(41000);
  const real = window.fetch.bind(window);
  window.fetch = async (url, o) => {
    const u = String(url), json = x => new Response(JSON.stringify(x));
    if (u.startsWith('/api/detail')) { const e = events.find(x => x.id === u.split('id=')[1]); return json({prompt: `${e.task}. Réponds en français, en quelques phrases, et dis ce que tu n’as pas pu vérifier.`, result: e.status === 'done' ? WHY[e.kind] : e.status === 'failed' ? 'Le modèle n’a pas répondu à temps.' : ''}); }
    if (u.startsWith('/api/wifi')) return json({on: false, error: u === '/api/wifi' ? '' : 'Pas disponible dans la démo.'});
    if (u.startsWith('/api/')) return new Response('{}', {status: 403});
    return real(url, o);
  };
  try { if (!localStorage.p && new Date().getHours() < 10) localStorage.p = '7d'; } catch {}
})();
