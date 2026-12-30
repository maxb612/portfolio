// Démo : Camille, les artistes, les titres et les écoutes sont inventés. Ce fichier remplace Spotify et l'historique importé.
// Rien n'est envoyé. Un fichier importé reste dans la page, jusqu'au rechargement.
(() => {
  const ARTISTS = [ // nom, teinte, poids, puis [album, année, titres]
    ['Marée Vitrine', 192, 10, ['Sel sur le comptoir', 2021, 'Dernier ferry', 'Parasol en hiver', 'Écume de caisse', 'La digue à minuit'], ['Horaires des marées', 2024, 'Coefficient 112', 'Rideau de fer', 'Bouée orange']],
    ['The Velvet Radiators', 8, 9, ['Slow Heating', 1974, 'Valve Song', 'Copper Pipes', 'Thermostat Blues'], ['Live at the Boiler Room Door', 1978, 'Knock Twice', 'Warm Hands, Cold Van', 'Steam']],
    ['Nuit Garage 9', 268, 9, ['Niveau -3', 2019, 'Ticket perdu', 'Néon qui grésille', 'Barrière levée', 'Place 412'], ['Sortie piétons', 2023, 'Rampe hélicoïdale', 'Phares']],
    ['Octave Pluvier', 40, 8, ['Oiseaux de bureau', 1996, 'Agrafeuse', 'Pause de seize heures', 'Fax du soir'], ['Congés payés', 1999, 'Août sans toi', 'Répondeur']],
    ['Polar Toaster', 210, 7, ['Crumbs in Space', 2008, 'Golden Brown Orbit', 'Pop Up', 'Butter Side Down'], ['Defrost', 2012, 'Setting Six', 'Snow on the Plug']],
    ['Salomé Tramway', 330, 7, ['Ligne 4', 2016, 'Terminus provisoire', 'Correspondance', 'Assise côté fenêtre'], ['Service de nuit', 2020, 'Contrôleur', 'Rails mouillés']],
    ['Kilomètre Zèbre', 96, 6, ['Aire de repos', 1987, 'Autostop', 'Bande d’arrêt d’urgence', 'Café machine'], ['Péage', 1989, 'Monnaie exacte', 'Radio 107']],
    ['Moth Parade FM', 286, 6, ['Porch Light Season', 2015, 'Bulb', 'Soft Wings', 'Closer, Closer']],
    ['Ida Montgolfière', 20, 5, ['Lâcher de lest', 2022, 'Vue d’en haut', 'Panier d’osier', 'Atterrir ailleurs']],
    ['Carton Rapide', 52, 5, ['Haut et bas', 2005, 'Fragile', 'Scotch marron', 'Troisième sans ascenseur']],
    ['DJ Parapluie', 225, 5, ['Averse à 128', 2018, 'Goutte', 'Flaque', 'Éclaircie']],
    ['Lune de Papier Peint', 305, 4, ['Motif répété', 1983, 'Colle froide', 'Les fleurs du couloir', 'Raccord']],
    ['Les Cousins du Phare', 172, 4, ['Trois éclats blancs', 1991, 'Brume', 'Gardien', 'Huile de lampe']],
    ['Tabatha Quince', 350, 4, ['Orchard Street Tapes', 1968, 'Pear Thief', 'Ladder Song', 'Wasps']],
    ['Usine à Biscuits', 32, 3, ['Équipe du matin', 2010, 'Tapis roulant', 'Miettes']],
    ['Hugo Baromètre', 200, 3, ['Variable', 2025, 'Haute pression', 'Avis de coup de vent']],
  ];
  let seed = 20261230;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pickBy = (list, w) => { let x = rnd() * list.reduce((s, v) => s + w(v), 0); for (const v of list) if ((x -= w(v)) < 0) return v; return list.at(-1); };

  // Pochettes et portraits : des formes simples, à la couleur de l'artiste
  function art(hue, n) {
    const a = `hsl(${hue} 62% 52%)`, b = `hsl(${(hue + 38) % 360} 70% 74%)`, c = `hsl(${(hue + 200) % 360} 45% 20%)`;
    const shapes = [
      [0, 1, 2, 3, 4].map(i => `<circle cx="300" cy="600" r="${520 - i * 100}" fill="${[a, c, b, c, a][i]}"/>`).join(''),
      [0, 1, 2, 3, 4, 5].map(i => `<path d="M${i * 100} 0h100v${180 + (i * 137 + n * 71) % 380}a50 50 0 0 1-100 0z" fill="${[a, b][i % 2]}"/>`).join(''),
      `<circle cx="380" cy="230" r="150" fill="${b}"/><path d="M0 420L170 250 330 430 450 330 600 470V600H0z" fill="${a}"/>`,
      [0, 1, 2, 3].map(i => `<path d="M0 ${150 + i * 120}q150-120 300 0t300 0v120q-150 120-300 0t-300 0z" fill="${[a, b][i % 2]}"/>`).join(''),
      `<path d="M300 60L540 300 300 540 60 300z" fill="${a}"/><circle cx="300" cy="300" r="110" fill="${b}"/><circle cx="300" cy="300" r="36" fill="${c}"/>`,
    ];
    const url = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="${c}"/>${shapes[n % 5]}</svg>`);
    return [{url, width: 600, height: 600}];
  }

  const artists = [], tracks = [], albums = [];
  ARTISTS.forEach(([name, hue, weight, ...discs], i) => {
    const artist = {id: 'artiste' + i, name, images: art(hue, i), weight};
    artists.push(artist);
    discs.forEach(([title, year, ...names], j) => {
      const album = {id: `album${i}-${j}`, name: title, release_date: String(year), images: art(hue + j * 25, i + j + 1), artists: [artist]};
      albums.push(album);
      names.forEach((n, k) => tracks.push({id: `titre${i}-${j}-${k}`, name: n, artists: [{id: artist.id, name}], album, duration_ms: Math.round((150 + rnd() * 190) * 1000), weight: weight * (1.5 - k * .22) * (.6 + rnd() * .8)}));
    });
  });

  // Quatre ans d'écoutes : des sessions, surtout le soir, avec des passades pour un artiste ou un titre
  const DAY = 864e5, now = Date.now(), plays = [];
  const from = new Date(new Date(now).getFullYear() - 3, 0, 1).getTime();
  const HOURS = [2, 1, 0, 0, 0, 0, 1, 5, 9, 5, 3, 3, 4, 4, 3, 3, 4, 8, 10, 8, 7, 9, 8, 5];
  let crush = artists[0], hit = null;
  for (let d = from, n = 0; d < now; d += DAY, n++) {
    if (n % 45 === 0) crush = pickBy(artists, a => a.weight);
    hit = rnd() < .035 ? pickBy(tracks, t => t.weight) : null;
    const month = new Date(d).getMonth(), sessions = rnd() < .1 ? 0 : 1 + Math.floor(rnd() * (month > 5 && month < 8 ? 3 : 2));
    for (let s = 0; s < sessions; s++) {
      let t = d + (pickBy([...HOURS.keys()], h => HOURS[h]) * 60 + rnd() * 60) * 6e4;
      for (let left = 3 + Math.floor(rnd() * (rnd() < .06 ? 50 : 13)); left--;) {
        const x = hit && rnd() < .55 ? hit : pickBy(tracks, y => y.weight * (y.artists[0].id === crush.id ? 5 : 1));
        const m = rnd() < .12 ? Math.round(4000 + rnd() * 2e4) : x.duration_ms;
        t += m + 1500;
        if (t < now) plays.push({t, m, n: x.name, a: x.artists[0].name, u: '', x});
      }
    }
  }
  plays.sort((a, b) => a.t - b.t);
  const heard = plays.filter(p => p.m >= 30000);
  const ranked = (days, key) => {
    const m = new Map();
    for (const p of heard) if (p.t > now - days * DAY) { const k = key(p); m.set(k, (m.get(k) || 0) + 1); }
    return [...m].sort((a, b) => b[1] - a[1]).map(e => e[0]);
  };
  const RANGES = {short_term: 28, medium_term: 182, long_term: 365};
  const added = (list, step) => list.map((x, i) => ({added_at: new Date(now - (i * step + 2) * DAY).toISOString(), ...x}));
  const cover = (hue, n) => art(hue, n);
  const LISTS = {
    '/me/tracks': added([...tracks].sort((a, b) => b.weight - a.weight).slice(0, 34).map(track => ({track})), 11),
    '/me/albums': added(albums.slice(0, 14).map(album => ({album})), 32),
    '/me/shows': added([['Le Son des tuyaux', 28], ['Deux minutes de silence', 215], ['Radio Escalier', 140]].map(([name, h], i) => ({show: {id: 'podcast' + i, name, images: cover(h, i)}})), 70),
    '/me/audiobooks': [['Le Gardien des piles', 45], ['Petit traité des moquettes', 320]].map(([name, h], i) => ({id: 'livre' + i, name, images: cover(h, i + 2)})),
  };
  function answer(url) {
    const path = url.pathname.replace('/v1', ''), q = url.searchParams;
    if (path === '/me') return {display_name: 'Camille'};
    if (path === '/me/top/tracks') return {items: ranked(RANGES[q.get('time_range')], p => p.x).slice(0, 50)};
    if (path === '/me/top/artists') { const names = ranked(RANGES[q.get('time_range')], p => p.a); return {items: names.map(n => artists.find(a => a.name === n))}; }
    if (path === '/me/player/recently-played') return {items: heard.slice(-50).reverse().map(p => ({played_at: new Date(p.t).toISOString(), track: p.x}))};
    if (path === '/search') return {artists: {items: artists.filter(a => a.name === q.get('q'))}};
    if (LISTS[path]) { const o = Number(q.get('offset')) || 0, all = LISTS[path]; return {total: all.length, items: all.slice(o, o + 50), next: null}; }
  }
  window.fetch = async input => {
    const url = new URL(input, location.href), body = url.host === 'api.spotify.com' ? answer(url) : null;
    return new Response(JSON.stringify(body || {error: 'démo'}), {status: body ? 200 : 404, headers: {'Content-Type': 'application/json'}});
  };

  // Connexion et historique : gardés en mémoire, jamais dans le navigateur du visiteur
  const real = (() => { try { return window.localStorage; } catch {} })();
  const store = {access: 'demo', refresh: 'demo', expires: '9e15', getItem: k => real ? real.getItem(k) : null, removeItem(k) { delete store[k]; }};
  Object.defineProperty(window, 'localStorage', {value: store});
  let kept = plays.map(({t, m, n, a, u}) => ({t, m, n, a, u}));
  const table = {get: () => ({result: kept}), put(v) { kept = v; return {}; }, delete() { kept = undefined; return {}; }};
  Object.defineProperty(window, 'indexedDB', {value: {open() {
    const o = {result: {close() {}, transaction() { const t = {objectStore: () => table}; setTimeout(() => t.oncomplete()); return t; }}};
    setTimeout(() => o.onsuccess());
    return o;
  }}});
})();
