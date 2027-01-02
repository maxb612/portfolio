// Démo : Sam et ses invités sont inventés. Ce fichier remplace le serveur (Cloudflare Workers et D1 dans la vraie version).
// Rien n'est envoyé. Ce que tu écris reste dans cet onglet, jusqu'au rechargement.
(() => {
  let lang = 'en';
  try {
    if (localStorage.getItem('portfolio-lang') === 'fr') lang = 'fr';
    sessionStorage.setItem('trente-ans:lang', sessionStorage.getItem('trente-ans:lang') || lang);
  } catch {}
  const DAY = 864e5, now = Date.now(), fr = () => document.documentElement.lang === 'fr';
  const svg = s => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#fff"/><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${s}</g></svg>`);
  const GATEAU = svg('<path d="M90 240h220v-80H90zM120 160v-50h160v50M90 195q28 24 55 0t55 0 55 0 55 0" stroke="#e8486b"/><path d="M160 110V70M200 110V70M240 110V70" stroke="#14918f"/><path d="M160 52v2M200 52v2M240 52v2" stroke="#ffc62e" stroke-width="16"/>');
  const CHAT = svg('<path d="M120 230q-30-120 80-120t80 120zM130 140l-10-60 50 35M270 140l10-60-50 35" stroke="#3a1526"/><path d="M165 165v4M235 165v4" stroke="#14918f" stroke-width="16"/><path d="M190 195l10 8 10-8M80 180l50 10M80 210l50-5M320 180l-50 10M320 210l-50-5" stroke="#e8486b" stroke-width="5"/>');
  const PORTRAIT = svg('<circle cx="200" cy="140" r="80" stroke="#7a5cc9"/><path d="M170 120v6M230 120v6" stroke="#3a1526" stroke-width="14"/><path d="M160 160q40 45 80 0" stroke="#e8486b"/><path d="M150 70L200 10l50 60" stroke="#ffc62e"/><path d="M200 220v60M200 240l-60-20M200 240l60-20" stroke="#7a5cc9"/>');

  const CONCERT = svg('<path d="M200 60L300 220H110L185 85" stroke="#ffc62e" stroke-width="12"/><path d="M330 90l-70 60" stroke="#3a1526"/><path d="M60 90l30 10M50 140h32M60 190l28-10" stroke="#e8486b"/><path d="M70 262q10-26 20 0M130 262q10-26 20 0M190 262q10-26 20 0M250 262q10-26 20 0M310 262q10-26 20 0" stroke="#7a5cc9"/>');

  // [genre, prénom, texte français, texte anglais, plus]
  const SEED = [
    ['message', 'Nina', 'Trente ans et toujours incapable de garder un secret de film. Ne change rien. Enfin si, ça.', 'Thirty and still can’t keep a film ending to yourself. Never change. Actually, change that.'],
    ['message', 'Karim', 'Joyeux anniversaire ! Je te rends ta perceuse bientôt. Bientôt est un mot souple.', 'Happy birthday! I’ll return your drill soon. Soon is a flexible word.'],
    ['message', 'Tante Odile', 'Mon grand, je t’ai tricoté quelque chose. Tu seras obligé de le porter.', 'My dear, I have knitted you something. You will have to wear it.'],
    ['message', 'Lou', 'Merci pour le canapé, les lasagnes et les conseils non demandés.', 'Thanks for the sofa, the lasagne and the advice nobody asked for.'],
    ['message', 'Le voisin', 'Bon anniversaire. Le triangle, après 22 h, c’est non.', 'Happy birthday. No triangle after 10 pm.'],
    ['memory', 'Karim', 'Le jour où Sam a gardé le banc avec plus de sérieux que notre gardien le but.', 'The day Sam guarded the bench better than our keeper guarded the goal.', { num: 2006, photo: 'photos/foot.svg' }],
    ['memory', 'Nina', 'L’unique concert. J’étais au premier rang. J’étais le premier rang.', 'The only gig. I was in the front row. I was the front row.', { num: 2012, photo: CONCERT }],
    ['memory', 'Lou', 'On a monté quatre étages avec le lit. Puis on a compris que c’était l’immeuble d’à côté.', 'We carried the bed up four floors. Then we realised it was the building next door.', { num: 2024, photo: 'photos/cartons.svg' }],
    ['drawing', 'Lou', '', '', { photo: PORTRAIT }], ['drawing', 'Yuki', '', '', { photo: CHAT }], ['drawing', 'Tante Odile', '', '', { photo: GATEAU }],
    ...['Nina', 'Karim', 'Lou', 'Yuki', 'Bastien', 'Odile', 'Inès', 'Tom', 'Awa', 'Jules', 'Maya'].map(n => ['candle', n, '', '']),
    ...[['drôle', 'funny', 5], ['fidèle', 'loyal', 4], ['bavard', 'chatty', 3], ['solaire', 'sunny', 3], ['têtu', 'stubborn', 2], ['lasagnes', 'lasagne', 2], ['curieux', 'curious', 2], ['spoiler', 'spoiler', 1], ['triangle', 'triangle', 1], ['généreux', 'generous', 1], ['perché', 'quirky', 1], ['Gérard', 'Gerard', 1]].flatMap(([f, e, n]) => Array.from({ length: n }, () => ['word', '', f, e])),
  ].map(([kind, name, textFr, textEn, plus = {}], i) => ({ id: (i * 40503 + 7919).toString(16).padStart(8, '0'), kind, name, textFr, textEn, num: null, photo: null, audio: null, likes: (i * 7 + 3) % 6, created: now - (i + 1) * DAY / 6, ...plus }));
  const added = [], people = new Map(), plays = [], coeurs = {};
  const CODE = '4205', PIECE = { message: 'livre', memory: 'photos', word: 'mot', drawing: 'dessin', candle: 'gateau', sealed: 'coffre' };
  const vu = k => { try { return !!sessionStorage.getItem('trente-ans:' + k); } catch { return false; } };
  let ouvert = vu('fait_caisse');
  const boards = { quiz: [['Nina', 19], ['Karim', 16], ['Lou', 9], ['Yuki', 7], ['Bastien', 4]], nuts: [['Yuki', 41], ['Lou', 36], ['Tom', 29], ['Nina', 22], ['Karim', 12]] };
  const board = game => {
    const best = new Map();
    for (const p of plays) if (p.game === game && p.score !== null) best.set(p.person, Math.max(best.get(p.person) ?? 0, p.score));
    return [...boards[game].map(([name, score]) => ({ name, score })), ...[...best].map(([id, score]) => ({ name: people.get(id) || sessionStorage.getItem('trente-ans:name') || 'Demo', score }))].sort((a, b) => b.score - a.score).slice(0, 10);
  };
  const state = () => ({
    entries: [...added.filter(e => e.kind !== 'sealed' && !e.audio), ...SEED.map(({ textFr, textEn, ...e }) => ({ ...e, text: fr() ? textFr : textEn }))],
    vocaux: 2 + added.filter(e => e.kind === 'message' && e.audio).length, coeurs: { ...coeurs },
    sealed: 4 + added.filter(e => e.kind === 'sealed').length,
    openAt: new Date(now + 19 * DAY).toISOString(), boards: { quiz: board('quiz'), nuts: board('nuts') },
  });
  const good = s => s.split('1').length - 1, id = () => Math.random().toString(16).slice(2, 10).padEnd(8, '0') + Date.now().toString(16);
  const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const real = window.fetch.bind(window);
  window.fetch = async (url, opt = {}) => {
    const path = String(url);
    if (!path.startsWith('/api/')) return real(url, opt);
    const f = opt.body;
    if (path === '/api/state') return answer(state());
    await new Promise(done => setTimeout(done, 250));
    if (path === '/api/people') { const me = f.get('id') || id(); people.set(me, f.get('name')); return answer({ ok: true, id: me }); }
    if (path === '/api/plays') {
      const game = f.get('game'), person = f.get('person'), detail = f.get('detail') || '';
      const score = game === 'nuts' ? Number(f.get('score')) : detail ? good(detail) : null;
      let p = plays.find(x => x.id === f.get('id'));
      if (p) p.score = score; else plays.push(p = { id: id(), game, person, score });
      return answer({ ok: true, id: p.id, n: plays.filter(x => x.game === game && x.person === person).length });
    }
    if (path === '/api/likes') {
      const on = f.get('on') === '1' ? 1 : -1, e = [...added, ...SEED].find(x => x.id === f.get('entry')), key = f.get('entry');
      return answer({ n: e ? e.likes = Math.max(0, e.likes + on) : coeurs[key] = Math.max(0, (coeurs[key] ?? 0) + on) });
    }
    if (path === '/api/caisse') {
      if (f.get('code') === CODE) { ouvert = true; try { sessionStorage.setItem('trente-ans:fait_caisse', '1'); } catch {} }
      return answer(ouvert && (!f.get('code') || f.get('code') === CODE) ? { rang: 4, photo: 'photos/regard.svg' } : {});
    }
    if (path === '/api/bilan') {
      const fait = { caisse: ouvert, quiz: vu('joue_quiz') || plays.some(p => p.game === 'quiz' && p.score !== null), nuts: vu('joue_nuts') || plays.some(p => p.game === 'nuts') };
      for (const e of added) fait[e.audio && e.kind === 'message' ? 'tel' : PIECE[e.kind]] = true;
      return answer({ fait, cerises: Number(f.get('cerises')) });
    }
    const file = k => f.get(k)?.size ? URL.createObjectURL(f.get(k)) : null;
    const e = { id: id(), kind: f.get('kind'), name: f.get('name'), text: (f.get('text') || '').trim(), num: f.get('num') ? Number(f.get('num')) : null, photo: file('photo'), audio: file('audio'), likes: 0, person: f.get('person'), created: Date.now() };
    if (e.kind === 'word' && !/^[\p{L}\p{M}\p{N}'’-]{2,20}$/u.test(e.text)) return answer({ error: 'word' }, 400);
    const mine = added.filter(x => x.kind === e.kind && x.person === e.person).length;
    if (e.kind === 'candle' && mine >= 5) return answer({ error: 'candles' }, 400);
    if (e.kind === 'word' && mine >= 3) return answer({ error: 'words' }, 400);
    added.unshift(e);
    return answer({ ok: true, id: e.id }, 201);
  };
})();
