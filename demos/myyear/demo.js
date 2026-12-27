// Démo : le journal est inventé, tiré au sort avec une graine fixe. Les saisies restent en mémoire, jusqu'au rechargement.
(() => {
  // La langue choisie sur le portfolio s'applique à l'ouverture ; le bouton FR / EN de l'appli garde la main ensuite.
  let lang = 'en';
  try {
    if (localStorage.getItem('portfolio-lang') === 'fr') lang = 'fr';
    if (localStorage.getItem('demo-lang-myyear') !== lang) {
      localStorage.setItem('demo-lang-myyear', lang);
      localStorage.setItem('myYearLanguage', lang);
    }
    lang = localStorage.getItem('myYearLanguage') === 'fr' ? 'fr' : 'en';
  } catch {}
  const real = window.fetch.bind(window), DAY = 864e5, edits = new Map();
  const NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'], pad = n => String(n).padStart(2, '0');
  const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()), iso = t => new Date(t).toISOString().slice(0, 10);
  const NOTES = lang === 'fr' ? {'02-14': 'Restaurant en ville', '05-01': 'Pique-nique au lac', '06-21': 'Fête de la musique', '08-03': 'Lisbonne', '08-04': '| Tram 28 et Alfama', '08-05': '| Plage de Cascais', '10-12': 'Semi-marathon', '12-24': 'Réveillon en famille', '12-31': 'Nouvel An chez des amis'}
    : {'02-14': 'Dinner in town', '05-01': 'Picnic by the lake', '06-21': 'Street music night', '08-03': 'Lisbon', '08-04': '| Tram 28 and Alfama', '08-05': '| Cascais beach', '10-12': 'Half marathon', '12-24': 'Christmas Eve with family', '12-31': 'New Year’s Eve with friends'};
  function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const FIRST = now.getFullYear() - 3;
  function make(t) {
    const d = new Date(t), y = d.getUTCFullYear() - FIRST, m = d.getUTCMonth() + 1, wd = d.getUTCDay(), md = iso(t).slice(5), r = rng(t / DAY * 7919 + 13), h = Array(24).fill('SL');
    const pick = o => { let s = Object.values(o).reduce((a, b) => a + b, 0) * r(); for (const k in o) if ((s -= o[k]) <= 0) return k; return 'D'; };
    const set = (a, b, c) => { for (let i = a; i < b; i++) if (i < 24) h[i] = c; };
    const sport = 1 + y * 1.1, game = Math.max(.4, 3.2 - y), study = y === 0 && m < 7;
    const trip = m === 8 && d.getUTCDate() < 16, xmas = m === 12 && d.getUTCDate() > 22, off = wd === 0 || wd === 6 || trip || xmas;
    const night = off ? 23 + (r() < .45 ? 1 : 0) : 22 + (r() < .7 ? 1 : 0);
    if (!off) {
      set(7, 8, r() < .8 ? 'D' : 'E'); set(8, 9, 'T'); set(9, 12, study ? 'SC' : 'W'); set(12, 13, r() < .55 ? 'S' : 'D'); set(13, 17, study ? 'SC' : 'W'); set(17, 18, r() < .3 ? (study ? 'P' : 'W') : 'T');
      if (r() < .05) set(10, 11, 'A');
      let i = 18; while (i < night) { const n = 1 + (r() < .6), c = pick({E: i < 20 ? sport * 1.6 : .2, D: 3, G: game, S: wd === 5 ? 5 : 1.2, P: 1 + y * .4, TK: 1.3, DP: y > 0 ? 1.8 : .3, F: .6, WT: .8 - y * .15}); set(i, i + n, c); i += n; }
    } else {
      const up = 8 + Math.floor(r() * 3); let i = up;
      while (i < night) { const n = 1 + Math.floor(r() * 3), c = pick(trip ? {T: 2.4, S: 3, F: 1.5, D: 2, E: 1, DP: y > 0 ? 2 : 0} : xmas ? {F: 6, D: 2, S: 1.5, T: .7, G: .6} : {D: 3, G: game, S: i > 17 ? 4 : 1.6, F: 1.7, E: sport, TK: i < 14 ? 2 : .6, P: 1.2, DP: y > 0 ? 2.2 : .4, T: .7, WT: .7}); set(i, i + n, c); i += n; }
    }
    for (let i = Math.floor(night); i < 24; i++) h[i] = 'SL';
    const party = h.slice(18).includes('S');
    return {hours: h, alcohol: r() < (party ? .5 : .08) ? '1' : '0', redMeat: r() < .24 - y * .04 ? '1' : '0', note: NOTES[md] ?? ''};
  }
  function day(date) {
    if (edits.has(date)) return structuredClone(edits.get(date));
    const t = Date.parse(date);
    if (t > today) return {hours: Array(24).fill(''), alcohol: 'NA', redMeat: 'NA', note: ''};
    const d = make(t);
    if (t === today) d.hours = d.hours.map((c, i) => i < Math.min(8, now.getHours()) ? c : '');
    return d;
  }
  function csv() {
    const out = ['Date,Année,Année ISO,Semaine ISO,Mois,Jour,Numéro du jour du mois,Numéro du jour de l\'année,' + Array.from({length: 24}, (_, i) => pad(i) + 'h').join() + ',Alcool (0/1/NA),Viande rouge (0/1/NA),Statut,Note'];
    for (let t = Date.UTC(FIRST, 0, 1); t < Date.UTC(now.getFullYear() + 1, 0, 1); t += DAY) {
      const D = new Date(t), date = iso(t), d = day(date), n = d.hours.filter(Boolean).length;
      const th = new Date(t + (4 - (D.getUTCDay() || 7)) * DAY), w = Math.ceil(((th - Date.UTC(th.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
      out.push([date, D.getUTCFullYear(), th.getUTCFullYear(), w, D.getUTCMonth() + 1, NAMES[D.getUTCDay()], D.getUTCDate(), (t - Date.UTC(D.getUTCFullYear(), 0, 1)) / DAY + 1, ...d.hours, d.alcohol, d.redMeat, n === 24 ? 'Complet' : n ? 'Partiel' : t > today ? 'À venir' : 'Aucune donnée', `"${d.note.replaceAll('"', '""')}"`].join());
    }
    return out.join('\n');
  }
  let synced = false;
  const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {'content-type': 'application/json'}}), wait = ms => new Promise(r => setTimeout(r, ms));
  window.fetch = async (url, options = {}) => {
    const u = String(url);
    if (u.startsWith('data/')) return new Response(csv());
    if (u.startsWith('/api/day')) {
      await wait(250);
      if (options.method !== 'POST') return json({day: {date: u.split('date=')[1], ...day(decodeURIComponent(u.split('date=')[1]))}});
      const b = JSON.parse(options.body), d = {...day(b.date), ...b.day}; edits.set(b.date, d);
      return json({day: {date: b.date, ...d}});
    }
    if (u.startsWith('/api/sync')) {
      await wait(500);
      const date = iso(today - 3 * DAY), before = day(date), after = structuredClone(before); after.hours[20] = after.hours[21] = after.hours[20] === 'S' ? 'E' : 'S'; after.note = lang === 'fr' ? 'Concert au parc' : 'Concert in the park';
      if (options.method === 'POST') { edits.set(date, after); synced = true; return json({applied: 1}); }
      return json({token: 'demo', changes: synced ? [] : [{date, before, after}], unknown: [], skipped: []});
    }
    return real(url, options);
  };
})();
