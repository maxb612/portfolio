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

  // Les vocaux : « Joyeux anniversaire » synthétisé, juste puis beaucoup moins juste
  const wav = (faux, tempo) => {
    const rate = 16000, notes = [[67, .75], [67, .25], [69, 1], [67, 1], [72, 1], [71, 2], [67, .75], [67, .25], [69, 1], [67, 1], [74, 1], [72, 2]];
    const total = notes.reduce((n, x) => n + x[1], 0) * tempo, data = new Int16Array(Math.ceil((total + .3) * rate));
    let start = 0, phase = 0;
    notes.forEach(([midi, beats], k) => {
      const len = beats * tempo, freq = 440 * 2 ** ((midi - 69 + (faux ? Math.sin(k * 5) * .8 : 0)) / 12);
      for (let i = 0, n = len * rate | 0; i < n; i++) {
        const t = i / rate, env = Math.min(1, t * 30, (len - t) * 14);
        phase += 2 * Math.PI * freq * (1 + .006 * Math.sin(t * 34)) / rate;
        data[(start * rate | 0) + i] = env * 7000 * (faux ? Math.sin(phase) + .5 * Math.sin(phase * 2) + .35 * Math.sin(phase * 3) : Math.sin(phase) * 1.5);
      }
      start += len;
    });
    const head = new DataView(new ArrayBuffer(44)), txt = (o, s) => [...s].forEach((c, i) => head.setUint8(o + i, c.charCodeAt()));
    txt(0, 'RIFF'); head.setUint32(4, 36 + data.byteLength, true); txt(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
    head.setUint32(24, rate, true); head.setUint32(28, rate * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); txt(36, 'data'); head.setUint32(40, data.byteLength, true);
    return URL.createObjectURL(new Blob([head, data], { type: 'audio/wav' }));
  };

  // [genre, prénom, texte français, texte anglais, plus]
  const SEED = [
    ['message', 'Nina', 'Trente ans et toujours incapable de garder un secret de film. Ne change rien. Enfin si, ça.', 'Thirty and still can’t keep a film ending to yourself. Never change. Actually, change that.'],
    ['message', 'Karim', 'Joyeux anniversaire ! Je te rends ta perceuse bientôt. Bientôt est un mot souple.', 'Happy birthday! I’ll return your drill soon. Soon is a flexible word.'],
    ['message', 'Tante Odile', 'Mon grand, je t’ai tricoté quelque chose. Tu seras obligé de le porter.', 'My dear, I have knitted you something. You will have to wear it.', { photo: GATEAU }],
    ['message', 'Yuki', '', '', { audio: () => wav(false, .42) }],
    ['message', 'Bastien', '', '', { audio: () => wav(true, .36) }],
    ['message', 'Lou', 'Merci pour le canapé, les lasagnes et les conseils non demandés.', 'Thanks for the sofa, the lasagne and the advice nobody asked for.'],
    ['message', 'Le voisin', 'Bon anniversaire. Le triangle, après 22 h, c’est non.', 'Happy birthday. No triangle after 10 pm.'],
    ['memory', 'Karim', 'Le jour où Sam a gardé le banc avec plus de sérieux que notre gardien le but.', 'The day Sam guarded the bench better than our keeper guarded the goal.', { num: 2006 }],
    ['memory', 'Nina', 'L’unique concert. J’étais au premier rang. J’étais le premier rang.', 'The only gig. I was in the front row. I was the front row.', { num: 2012 }],
    ['memory', 'Lou', 'On a monté quatre étages avec le lit. Puis on a compris que c’était l’immeuble d’à côté.', 'We carried the bed up four floors. Then we realised it was the building next door.', { num: 2024 }],
    ['drawing', 'Lou', '', '', { photo: PORTRAIT }], ['drawing', 'Yuki', '', '', { photo: CHAT }],
    ...['Nina', 'Karim', 'Lou', 'Yuki', 'Bastien', 'Odile', 'Inès', 'Tom', 'Awa', 'Jules', 'Maya'].map(n => ['candle', n, '', '']),
    ...[['drôle', 'funny', 5], ['fidèle', 'loyal', 4], ['bavard', 'chatty', 3], ['solaire', 'sunny', 3], ['têtu', 'stubborn', 2], ['lasagnes', 'lasagne', 2], ['curieux', 'curious', 2], ['spoiler', 'spoiler', 1], ['triangle', 'triangle', 1], ['généreux', 'generous', 1], ['perché', 'quirky', 1], ['Gérard', 'Gerard', 1]].flatMap(([f, e, n]) => Array.from({ length: n }, () => ['word', '', f, e])),
  ].map(([kind, name, textFr, textEn, plus = {}], i) => ({ id: 'd' + i, kind, name, textFr, textEn, num: null, photo: null, audio: null, created: now - (i + 1) * DAY / 6, ...plus }));
  const added = [], people = new Map(), plays = [];
  const boards = { quiz: [['Nina', 19], ['Karim', 16], ['Lou', 9], ['Yuki', 7], ['Bastien', 4]], nuts: [['Yuki', 41], ['Lou', 36], ['Tom', 29], ['Nina', 22], ['Karim', 12]] };
  const board = game => {
    const best = new Map();
    for (const p of plays) if (p.game === game && p.score !== null) best.set(p.person, Math.max(best.get(p.person) ?? 0, p.score));
    return [...boards[game].map(([name, score]) => ({ name, score })), ...[...best].map(([id, score]) => ({ name: people.get(id) || sessionStorage.getItem('trente-ans:name') || 'Demo', score }))].sort((a, b) => b.score - a.score).slice(0, 10);
  };
  const state = () => ({
    entries: [...added.filter(e => e.kind !== 'sealed'), ...SEED.map(({ textFr, textEn, ...e }) => {
      if (typeof e.audio === 'function') e.audio = SEED.find(s => s.id === e.id).audio = e.audio();
      return { ...e, text: fr() ? textFr : textEn };
    })],
    sealed: 4 + added.filter(e => e.kind === 'sealed').length,
    openAt: new Date(now + 19 * DAY).toISOString(), boards: { quiz: board('quiz'), nuts: board('nuts') },
  });
  const good = s => s.split('1').length - 1, id = () => 'v' + Math.random().toString(36).slice(2);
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
    const file = k => f.get(k)?.size ? URL.createObjectURL(f.get(k)) : null;
    const e = { id: id(), kind: f.get('kind'), name: f.get('name'), text: (f.get('text') || '').trim(), num: f.get('num') ? Number(f.get('num')) : null, photo: file('photo'), audio: file('audio'), created: Date.now() };
    if (e.kind === 'word' && !/^[\p{L}\p{M}\p{N}'’-]{2,20}$/u.test(e.text)) return answer({ error: 'word' }, 400);
    added.unshift(e);
    return answer({ ok: true, id: e.id }, 201);
  };
})();
