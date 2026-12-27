// Démo d'Ovalyse : clubs, joueurs, articles et match inventés. Rien n'est téléchargé, tout reste en mémoire.
(() => {
  const base = new URL('.', document.currentScript.src), real = window.fetch.bind(window);
  const HEURE = 36e5, NON = 'Pas disponible dans la démo';
  const copie = (x) => JSON.parse(JSON.stringify(x));
  const erreur = (texte = NON, status = 400) => ({ status, erreur: texte });

  /* ---------- RuckLab ---------- */
  let matchs = null;
  async function rucklab(chemin, methode, corps) {
    matchs ??= new Map([await (await real(new URL('match.json', base))).json(), {
      version: 1, id: 'esterac-valmont', equipes: { A: { nom: 'Estérac', couleur: '#2b7a4b' }, B: { nom: 'Valmont', couleur: '#1f4fa3' } },
      competition: 'Coupe des Vallées, demi-finale', date: '2026-10-31', source: { type: 'chrono' }, reperes: { debut1: 0, debut2: 120 }, inverse: false, position: 0, possessions: [],
      actions: [[21, 'B', 'essai', 1, 20], [23, 'B', 'transformation', 22, 20], [66, 'A', 'but-penalite', 70, 30], [131, 'A', 'essai', 100, 50], [190, 'B', 'but-penalite', 30, 41]].map(([t, equipe, type, x, y], i) => ({ id: `e${i}`, t, equipe, type, x, y })),
    }].map((m) => [m.id, m]));
    if (!chemin) return copie([...matchs.values()]);
    const id = decodeURIComponent(chemin.slice(1));
    if (methode === 'PUT') { matchs.set(id, corps); return {}; }
    return matchs.has(id) ? copie(matchs.get(id)) : erreur('Match introuvable', 404);
  }

  /* ---------- XV Vision ---------- */
  const ID = 'demofinale1', A = 0, B = 1;
  const minute = (t) => String(Math.floor(t * 20 / 60) + 1);
  const moment = (debut, fin, equipe, type, importance, titre, texte, joueurs = [], decision) => ({ debut, fin, minute: minute(debut + 2), equipe, type, importance, titre, texte, joueurs, decision });
  const moments = [
    moment(9, 12, A, 'conquete', 1, 'Première mêlée pour Valmont', 'Les avants de Valmont avancent dès le premier impact.', ['Bastien Lorme']),
    moment(15, 20, A, 'penalite', 3, 'Marsac ouvre le score', 'Faute de Port-Aven au sol, Théo Marsac réussit la pénalité de face.', ['Théo Marsac']),
    moment(35, 45, B, 'essai', 3, 'Essai de Kerbrat', 'Après une touche volée, Port-Aven enchaîne les temps de jeu et Malo Kerbrat plonge en coin.', ['Malo Kerbrat', 'Yann Tréguer']),
    moment(56, 59, B, 'conquete', 1, 'Port-Aven tient sa mêlée', 'Un en-avant de Valmont, puis une mêlée propre qui permet de dégager.'),
    moment(68, 78, A, 'essai', 3, 'Castéra conclut une longue course', 'Noé Castéra traverse le rideau à quarante mètres et finit seul sous les encouragements.', ['Noé Castéra', 'Ilan Roque']),
    moment(98, 104, B, 'penalite', 2, 'Tréguer remet son équipe devant', 'Valmont est puni pour un hors-jeu, Yann Tréguer ne tremble pas.', ['Yann Tréguer']),
    moment(111, 117, B, 'defense', 2, 'Ballon arraché devant la ligne', 'Valmont était à dix mètres. Ewen Dantec gratte le ballon et sauve son camp.', ['Ewen Dantec']),
    moment(131, 142, A, 'essai', 3, 'Essai de Roque dès la reprise', 'Passe au pied de Marsac, Ilan Roque récupère et aplatit.', ['Ilan Roque', 'Théo Marsac']),
    moment(148, 153, A, 'carton', 2, 'Carton jaune pour Lorme', 'Plaquage trop haut de Bastien Lorme. Valmont jouera dix minutes à quatorze.', ['Bastien Lorme'], 'Carton jaune'),
    moment(164, 171, B, 'penalite', 2, 'Port-Aven revient à deux points', 'La supériorité numérique paie, Tréguer passe la pénalité.', ['Yann Tréguer']),
    moment(190, 201, B, 'essai', 3, 'Kerbrat, encore lui', 'Dix phases de jeu puis un décalage simple. Doublé de Malo Kerbrat, Port-Aven passe devant.', ['Malo Kerbrat']),
    moment(213, 222, B, 'conquete', 2, 'L’en-avant qui coûte cher', 'Port-Aven rend le ballon dans son camp en voulant sortir à la main.', ['Ewen Dantec']),
    moment(223, 235, A, 'essai', 3, 'L’essai de la gagne', 'Sur la mêlée suivante, Noé Castéra perce au centre. Marsac transforme, 22 à 18.', ['Noé Castéra', 'Théo Marsac']),
  ];
  const point = (t, vu, score, equipe, titre) => ({ t, vu, minute: minute(vu), score, equipe, titre });
  const phase = (debut, fin, equipe, force, texte) => ({ debut, fin, minute: minute(debut), minuteFin: minute(fin - 1), equipe, force, texte });
  const vision = {
    id: ID, titre: 'Valmont - Port-Aven, finale de la Coupe des Vallées', equipes: ['Valmont', 'Port-Aven'], competition: 'Coupe des Vallées, finale', lieu: 'stade des Tilleuls (match inventé)', duree: 240, reprise: 120, transcript: true, ecrit: false, analysable: true, phasesVues: true,
    essentiel: 'Valmont gagne la finale 22 à 18 au bout d’un match renversant. Port-Aven a eu plus souvent le ballon, mais Valmont a marqué sur ses trois percées.',
    points: [point(15, 18, [3, 0], A, 'Pénalité de Marsac'), point(35, 44, [3, 7], B, 'Essai de Kerbrat, transformé'), point(68, 75, [8, 7], A, 'Essai de Castéra'), point(98, 102, [8, 10], B, 'Pénalité de Tréguer'), point(131, 140, [15, 10], A, 'Essai de Roque, transformé'), point(164, 168, [15, 13], B, 'Pénalité de Tréguer'), point(190, 198, [15, 18], B, 'Essai de Kerbrat'), point(223, 233, [22, 18], A, 'Essai de Castéra, transformé')],
    moments,
    momentum: [phase(0, 20, A, 1, 'Valmont commence mieux et gagne la première mêlée.'), phase(20, 62, B, 2, 'Port-Aven confisque le ballon et campe dans le camp adverse.'), phase(62, 80, A, 2, 'Valmont trouve des espaces au large.'), phase(80, 104, B, 1, 'Port-Aven profite des fautes.'), phase(104, 120, A, 1, 'Valmont pousse avant la pause, sans marquer.'), phase(120, 146, A, 3, 'Reprise parfaite de Valmont, un essai en six minutes.'), phase(146, 202, B, 3, 'À quinze contre quatorze, Port-Aven ne quitte plus le camp de Valmont.'), phase(202, 220, null, 0, 'Les deux équipes se rendent les ballons.'), phase(220, 240, A, 2, 'Valmont accélère une dernière fois et passe devant.')],
    recit: [{ titre: 'Première mi-temps', texte: 'Valmont ouvre le score, puis subit. Port-Aven vole une touche et marque dans la foulée. La réponse vient d’une percée de Castéra, avant une pénalité qui donne deux points d’avance à Port-Aven à la pause.' }, { titre: 'Deuxième mi-temps', texte: 'Valmont marque dès la reprise, mais le carton jaune de Lorme change le match. Port-Aven inscrit huit points de suite et croit tenir la coupe. Un en-avant à la 74e minute offre une dernière mêlée à Valmont, et Castéra s’échappe.' }],
    joueurs: [{ nom: 'Noé Castéra', equipe: A, texte: 'Deux essais, dont celui de la victoire. Chaque accélération a mis la défense en retard.' }, { nom: 'Malo Kerbrat', equipe: B, texte: 'Un doublé et une présence constante en bout de ligne.' }, { nom: 'Théo Marsac', equipe: A, texte: 'Sept points au pied et la passe décisive de la reprise.' }],
    doutes: ['Le passeur du deuxième essai de Kerbrat n’est pas nommé clairement dans le commentaire.'],
    actions: [{ cle: 'm1', type: 'melee', t: 10, equipe: A, titre: 'Mêlée Valmont dans le camp adverse' }, { cle: 't1', type: 'touche', t: 24, equipe: A, titre: 'Touche volée par Port-Aven' }, { cle: 'e1', type: 'essai', t: 42, debut: 35, equipe: B, titre: 'Essai de Malo Kerbrat' }, { cle: 'm2', type: 'melee', t: 57, equipe: B, titre: 'Mêlée Port-Aven au centre' }, { cle: 'e2', type: 'essai', t: 75, debut: 68, equipe: A, titre: 'Essai de Noé Castéra' }, { cle: 't2', type: 'touche', t: 108, equipe: A, titre: 'Touche Valmont' }, { cle: 'm3', type: 'melee', t: 129, equipe: A, titre: 'Mêlée Valmont, départ de l’essai' }, { cle: 'e3', type: 'essai', t: 138, debut: 131, equipe: A, titre: 'Essai d’Ilan Roque' }, { cle: 't3', type: 'touche', t: 152, equipe: B, titre: 'Touche Port-Aven après la faute' }, { cle: 'e4', type: 'essai', t: 198, debut: 190, equipe: B, titre: 'Doublé de Malo Kerbrat' }, { cle: 'm4', type: 'melee', t: 221, equipe: A, titre: 'La dernière mêlée' }, { cle: 'e5', type: 'essai', t: 231, debut: 223, equipe: A, titre: 'L’essai de la victoire' }].map((a) => ({ ...a, minute: minute(a.t), video: null })),
    analyse: {
      equipes: ['Valmont', 'Port-Aven'], titres: ['Pourquoi Valmont a gagné', 'Pourquoi Port-Aven a perdu'], chemin: 'analyse.md (fichier absent de la démo)',
      verdict: 'Valmont a gagné par son efficacité, pas par sa domination.',
      victoire: ['Trois franchissements, trois essais. Valmont a eu peu d’occasions et les a toutes converties.'], defaite: ['Port-Aven a eu le ballon 53 % du temps, mais n’a pris que huit points pendant la supériorité numérique et a rendu la dernière possession.'],
      lignes: [['Points', [22, 18]], ['Essais', [3, 2]], ['Franchissements', [3, 2]], ['Possession', ['47 %', '53 %']], ['Rucks gagnés', [13, 19]], ['Pénalités concédées', [4, 1]], ['En-avant', [1, 3]], ['Mêlées gagnées', [3, 1]]],
      facteurs: [{ nom: 'Efficacité près de la ligne', poids: 3, avantage: A, confiance: 3, texte: 'Chaque percée de Valmont finit dans l’en-but.', preuves: [{ t: 68, minute: minute(70), texte: 'Castéra marque après une course de quarante mètres' }, { t: 223, minute: minute(225), texte: 'Même joueur, même geste, en fin de match' }] }, { nom: 'Mêlée', poids: 2, avantage: A, confiance: 2, texte: 'Trois mêlées gagnées, dont deux juste avant un essai.', preuves: [{ t: 129, minute: minute(129), texte: 'La mêlée qui lance l’essai de Roque' }] }, { nom: 'Discipline', poids: 2, avantage: B, confiance: 3, texte: 'Quatre fautes et un carton pour Valmont, une seule faute pour Port-Aven.', preuves: [{ t: 150, minute: minute(150), texte: 'Carton jaune de Lorme' }] }, { nom: 'Possession', poids: 1, avantage: B, confiance: 2, texte: 'Un léger avantage qui n’a pas suffi.', preuves: [] }],
      tournants: [{ t: 150, minute: minute(150), titre: 'Le carton jaune', texte: 'Port-Aven inscrit huit points de suite.' }, { t: 220, minute: minute(220), titre: 'L’en-avant de Dantec', texte: 'Il rend à Valmont un ballon inespéré.' }],
      bascules: [{ t: 111, minute: minute(113), texte: 'Si Valmont marque juste avant la pause, l’écart change toute la suite.' }], pistes: ['Valmont marque-t-il souvent sur mêlée ?', 'Port-Aven faiblit-il après la 70e minute ?'], limites: ['Match inventé pour la démo : ces chiffres ne décrivent aucune vraie équipe.'],
    },
    montages: [], miniatures: false, bilanAction: null,
  };
  const ETAPES = { long: ['recherche', 'reperage', 'clips', 'montage', 'controle'], court: ['reperage', 'clips', 'montage', 'miniature', 'controle'], occupation: ['terrain', 'sens', 'mesure', 'conclusion', 'film-terrain'], combinaison: ['reperage', 'placement', 'film', 'controle'], montage: ['clips', 'montage'], clips: ['clips'], analyse: ['analyse', 'verification'], refaire: ['journal', 'redaction'], momentum: ['momentum'], phases: ['phases'], analyser: ['journal', 'redaction'] };
  let file = [], passes = [], numero = 0;
  function avancer() {
    for (const t of [...file]) {
      if (t !== file[0]) continue;
      t.commence ??= Date.now();
      t.etat = 'cours';
      const pas = 3.2, ecoule = (Date.now() - t.commence) / 1000;
      t.secondes = Math.floor(ecoule);
      t.etapes.forEach((e, i) => {
        const f = (ecoule - i * pas) / pas;
        e.etat = f >= 1 ? 'faite' : f >= 0 ? 'cours' : 'avenir';
        e.secondes = f >= 1 ? 3 : Math.max(0, Math.floor(f * pas));
        e.total = 12; e.faits = Math.max(0, Math.min(12, Math.floor(f * 12)));
      });
      if (ecoule >= pas * t.etapes.length) ranger(t, 'fini');
    }
  }
  function ranger(t, etat) {
    file = file.filter((x) => x !== t);
    passes.unshift({ ...t, etat, fin: Date.now(), secondes: t.secondes ?? 0, notes: etat === 'fini' ? ['Étapes simulées : la démo ne fabrique aucun fichier.'] : undefined });
  }
  const etatVision = () => { avancer(); return copie({ ...vision, file, passes }); };
  async function xv(chemin, methode, corps) {
    const [, id, action, no] = chemin.split('/');
    if (!id) return methode === 'GET' ? { matchs: [{ id: ID, titre: vision.titre, fait: true, telecharge: true, transcript: true, etape: null }] } : erreur(`${NON} : l’appli complète télécharge la vidéo sur l’ordinateur.`);
    if (id !== ID) return erreur('Match introuvable', 404);
    if (!action) return methode === 'GET' ? etatVision() : erreur();
    if (action === 'annuler') { const t = file.find((x) => x.no === Number(no)); if (t) ranger(t, 'annule'); return {}; }
    if (action === 'moment') {
      const m = vision.moments.find((x) => `${x.debut}-${x.fin}` === corps.moment);
      if (!m) return erreur('Moment introuvable');
      m.origine ??= [m.debut, m.fin];
      const [debut, fin] = corps.retablir ? m.origine : [corps.debut ?? m.debut, corps.fin ?? m.fin];
      if (fin - debut < 1) return erreur('Le clip doit durer au moins une seconde.');
      const p = vision.points.find((x) => x.t === m.debut);
      Object.assign(m, { debut, fin, regle: !corps.retablir });
      if (p) p.t = debut;
      return { ...etatVision(), reglage: `${debut}-${fin}` };
    }
    if (!ETAPES[action]) return erreur();
    const a = corps?.action && vision.actions.find((x) => x.cle === corps.action);
    file.push({ no: ++numero, match: { id: ID, titre: vision.titre }, action, cle: a ? `${action} ${a.cle}` : action, detail: a?.titre ?? '', etat: 'attente', secondes: 0, etapes: ETAPES[action].map((nom) => ({ nom, etat: 'avenir', secondes: 0 })) });
    return {};
  }

  /* ---------- Third-Half ---------- */
  const SOURCES = { gazette: 'La Gazette du Ruck', melee: 'Mêlée Ouverte', ovale: 'Ovale Hebdo', scrum: 'The Scrum Post', video: 'Tableau Noir' };
  const PAYS = { 'Valmont': 'France', 'Port-Aven': 'France', 'Estérac': 'France', 'Montclar': 'France', 'Kilbracken': 'Irlande', 'Glenmoor': 'Écosse' };
  const CDV = 'Coupe des Vallées', LN = 'Ligue du Nord', CE = 'Challenge des Embruns';
  let n = 0;
  // [heures, source, titre, extrait, durée en secondes pour une vidéo]
  const SUJETS = [
    ['finale', CDV, ['Valmont', 'Port-Aven'], ['Noé Castéra', 'Malo Kerbrat'], 'Résultat', [[2, 'gazette', 'Valmont renverse Port-Aven et soulève la Coupe des Vallées', 'Menés 18 à 15 à cinq minutes de la fin, les joueurs de Valmont ont trouvé la faille sur une dernière mêlée.'], [3, 'melee', 'Castéra, deux percées et une coupe', 'Le centre de Valmont a marqué deux essais en finale, dont celui de la victoire à la 78e minute.'], [4, 'ovale', '« On a rendu un ballon de trop » : la frustration de Port-Aven', 'L’entraîneur de Port-Aven regrette l’en-avant qui a précédé l’essai décisif.'], [5, 'scrum', 'Valmont snatch the cup with a late try', 'Port-Aven had more of the ball but Valmont took every chance they created.'], [7, 'video', 'Les trois essais de Valmont, expliqués au tableau', 'Placement, timing, soutien : ce que les trois percées ont en commun.']],
      { titre: 'Valmont gagne la Coupe des Vallées à la dernière mêlée', essentiel: 'Valmont a battu Port-Aven 22 à 18. L’essai de Noé Castéra à la 78e minute a décidé la finale.', faits: [['Valmont était mené 18 à 15 à cinq minutes de la fin.', 0], ['Castéra a marqué deux essais.', 1], ['Port-Aven a eu davantage le ballon.', 3]], avis: [['L’en-avant de la fin a coûté le match.', 2, 'L’entraîneur de Port-Aven']] }],
    ['transfert', LN, ['Estérac', 'Montclar'], ['Loris Fabrel'], 'Transfert', [[6, 'melee', 'Loris Fabrel quitte Montclar pour Estérac', 'Le demi de mêlée a signé pour trois saisons.'], [8, 'gazette', 'Pourquoi Estérac tenait tant à Fabrel', 'Le club cherchait un joueur capable d’accélérer le jeu autour des rucks.'], [11, 'ovale', 'Montclar cherche déjà un remplaçant', 'Deux pistes sont étudiées pour la fin de saison.']],
      { titre: 'Loris Fabrel rejoint Estérac', essentiel: 'Le demi de mêlée de Montclar s’est engagé pour trois saisons avec Estérac.', faits: [['Le contrat porte sur trois saisons.', 0], ['Montclar étudie deux pistes pour le remplacer.', 2]], avis: [['Son jeu rapide correspond à ce que le club cherchait.', 1, 'La Gazette du Ruck']] }],
    ['regle', CDV, [], ['Hélène Aubrac'], 'Arbitrage', [[9, 'ovale', 'Le chrono au pied sera affiché dans tous les stades', 'Les buteurs auront une minute, décompte visible au tableau.'], [12, 'video', 'Une minute pour tirer : qui sera pénalisé ?', 'Nous avons chronométré cinquante tirs de la saison passée.'], [15, 'scrum', 'Kickers face a visible shot clock', 'Referee Hélène Aubrac says it will help everyone.'], [20, 'gazette', 'Chrono au pied : les buteurs partagés', 'Certains y voient une pression de plus, d’autres une règle plus claire.']],
      { titre: 'Un chrono visible pour les tirs au but', essentiel: 'Les buteurs auront une minute pour tirer, avec un décompte affiché dans les stades.', faits: [['Le décompte sera visible au tableau.', 0]], avis: [['La règle aidera tout le monde.', 2, 'Hélène Aubrac'], ['Certains buteurs craignent une pression de plus.', 3]] }],
    ['blessure', LN, ['Kilbracken'], ['Cormac Tully'], 'Blessure', [[14, 'scrum', 'Kilbracken captain Tully out for six weeks', 'The flanker injured his shoulder in training.'], [18, 'melee', 'Six semaines d’absence pour Cormac Tully', 'Le capitaine de Kilbracken s’est blessé à l’épaule à l’entraînement.']],
      { titre: 'Cormac Tully absent six semaines', essentiel: 'Le capitaine de Kilbracken s’est blessé à l’épaule à l’entraînement.', faits: [['Son absence est estimée à six semaines.', 0]], avis: [] }],
    ['derby', LN, ['Glenmoor', 'Kilbracken'], ['Euan Baird'], 'Avant-match', [[16, 'gazette', 'Glenmoor contre Kilbracken : le derby du vent', 'Les deux équipes se suivent au classement et jouent beaucoup au pied.'], [22, 'scrum', 'Baird ready for the derby', 'The fly-half has kicked thirteen out of fourteen this month.'], [26, 'ovale', 'Cinq raisons de regarder le derby', 'Un classement serré, deux buteurs en forme et une vieille rivalité.']],
      { titre: 'Glenmoor reçoit Kilbracken pour un derby serré', essentiel: 'Les deux équipes se suivent au classement avant leur rencontre.', faits: [['Euan Baird a réussi treize tirs sur quatorze ce mois-ci.', 1]], avis: [['Le jeu au pied devrait décider du match.', 0, 'La Gazette du Ruck']] }],
    ['jeunes', CE, ['Montclar', 'Estérac'], ['Anouk Delrieu'], 'Formation', [[28, 'melee', 'À Montclar, l’école de rugby double ses effectifs', 'Le club accueille désormais deux cents enfants chaque mercredi.'], [34, 'ovale', 'Anouk Delrieu : « On apprend d’abord à tomber »', 'L’éducatrice raconte sa méthode avec les plus jeunes.']],
      { titre: 'L’école de rugby de Montclar grandit', essentiel: 'Le club accueille deux cents enfants chaque mercredi, deux fois plus qu’avant.', faits: [['Deux cents enfants sont inscrits.', 0]], avis: [['Apprendre à tomber passe avant le reste.', 1, 'Anouk Delrieu']] }],
  ];
  const SEULS = [[10, 'video', 'Comprendre la défense inversée en huit minutes', 'Pourquoi certaines équipes montent depuis l’extérieur, et comment les punir.', CE, ['Port-Aven'], [], 'Tactique'], [19, 'gazette', 'La pelouse de Glenmoor refaite avant l’hiver', 'Les travaux dureront trois semaines.', LN, ['Glenmoor'], [], 'Club'], [30, 'scrum', 'What a good box kick looks like', 'Hang time matters more than distance.', LN, ['Kilbracken'], ['Euan Baird'], 'Tactique'], [38, 'melee', 'Le Challenge des Embruns dévoile ses affiches', 'Huit clubs, quatre villes et une finale au bord de la mer.', CE, ['Port-Aven', 'Estérac'], [], 'Calendrier'], [44, 'ovale', 'Portrait : Malo Kerbrat, l’ailier qui regarde les oiseaux', 'Entre deux entraînements, il tient un carnet d’observation.', CDV, ['Port-Aven'], ['Malo Kerbrat'], 'Portrait'], [52, 'video', 'Une mêlée gagnée, seconde par seconde', 'Le même effort, vu depuis quatre angles.', CDV, ['Valmont'], ['Bastien Lorme'], 'Tactique']];
  const pastilles = (comp, equipes, personnes, type) => ({ competition: [comp], equipe: equipes, pays: [...new Set(equipes.map((e) => PAYS[e]))], personne: personnes, type: [type] });
  const article = (h, sourceId, titre, extrait, p) => {
    const id = `a${++n}`;
    return { id, titre, extrait, source: SOURCES[sourceId], sourceId, lien: new URL(`article.html#${encodeURIComponent(titre)}`, base).href, date: new Date(Date.now() - h * HEURE).toISOString(), langue: sourceId === 'scrum' ? 'en' : 'fr', type: sourceId === 'video' ? 'video' : 'article', youtube: sourceId === 'video' ? `video${id}` : null, video: null, court: false, lu: h > 40, garde: false, avis: false, categories: '', pastilles: p };
  };
  const resumes = new Map();
  const veille = { articles: [], sujets: [], videos: [], familles: [['competition', 'Compétitions'], ['equipe', 'Équipes'], ['pays', 'Pays'], ['personne', 'Personnes'], ['type', 'Types']], sources: Object.entries(SOURCES).map(([id, nom]) => ({ id, nom, active: true, erreur: '' })), releveLe: new Date(Date.now() - 4 * 6e4).toISOString() };
  for (const [id, comp, equipes, personnes, type, liste, r] of SUJETS) {
    const p = pastilles(comp, equipes, personnes, type), articles = liste.map((l) => article(...l, p)), ids = articles.map((a) => a.id);
    veille.articles.push(...articles);
    const phrases = (l) => l.map(([texte, i, qui]) => ({ texte, ids: [ids[i]], qui }));
    resumes.set(id, { ...r, faits: phrases(r.faits), avis: phrases(r.avis), lus: ids });
    veille.sujets.push({ id, date: articles[0].date, ids, sources: [...new Set(articles.map((a) => a.source))], pastilles: p, resume: id === 'finale' ? { ...resumes.get(id), le: new Date(Date.now() - HEURE).toISOString() } : null });
  }
  for (const [h, source, titre, extrait, ...p] of SEULS) veille.articles.push(article(h, source, titre, extrait, pastilles(...p)));
  veille.articles.sort((a, b) => b.date.localeCompare(a.date));
  veille.articles[1].garde = true;
  async function third(chemin, methode, corps) {
    const [, genre, id, geste] = chemin.split('/');
    if (genre === 'relever') { await new Promise((ok) => setTimeout(ok, 900)); veille.releveLe = new Date().toISOString(); }
    else if (genre === 'articles') Object.assign(veille.articles.find((a) => a.id === id), corps);
    else if (genre === 'sources' && id) {
      if (methode === 'DELETE') {
        const partent = new Set(veille.articles.filter((a) => a.sourceId === id && !a.garde).map((a) => a.id));
        veille.sources = veille.sources.filter((s) => s.id !== id);
        veille.articles = veille.articles.filter((a) => !partent.has(a.id));
        for (const s of veille.sujets) { s.ids = s.ids.filter((x) => !partent.has(x)); s.sources = [...new Set(s.ids.map((x) => veille.articles.find((a) => a.id === x).source))]; }
        veille.sujets = veille.sujets.filter((s) => s.ids.length);
      } else Object.assign(veille.sources.find((s) => s.id === id), corps);
    } else if (genre === 'sujets' && geste === 'resumer') {
      const s = veille.sujets.find((x) => x.id === id);
      s.etape = 'redaction';
      setTimeout(() => { s.etape = null; s.resume = { ...resumes.get(id), le: new Date().toISOString() }; }, 2600);
    } else if (genre) return erreur(NON);
    return copie(veille);
  }

  const ROUTES = [['/api/matchs', rucklab], ['/api/vision', xv], ['/api/veille', third]];
  window.fetch = async (url, options = {}) => {
    const route = ROUTES.find(([r]) => String(url).startsWith(r));
    if (!route) return real(url, options);
    await new Promise((ok) => setTimeout(ok, 60));
    const r = await route[1](String(url).slice(route[0].length), options.method ?? 'GET', options.body ? JSON.parse(options.body) : undefined);
    return new Response(JSON.stringify(r), { status: r.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
})();
