// Démo : remplace Google Drive par deux classeurs inventés, et Claude par des réponses calculées sur place.
(() => {
  // La langue choisie sur le portfolio s'applique à l'ouverture ; le bouton FR / EN de l'appli garde la main ensuite.
  try {
    const lang = localStorage.getItem('portfolio-lang') === 'fr' ? 'fr' : 'en';
    if (localStorage.getItem('demo-lang-mymoney') !== lang) {
      localStorage.setItem('demo-lang-mymoney', lang);
      localStorage.setItem('comptes', JSON.stringify({...JSON.parse(localStorage.getItem('comptes') ?? '{}'), lang}));
    }
  } catch {}
  const b64 = async name => {
    const u = new Uint8Array(await (await fetch(name + '.xlsx')).arrayBuffer());
    let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(s);
  };
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const mcp = {callTool: async (server, tool, {fileId}) => tool === 'get_file_metadata' ? {modifiedTime: '2026-12-23T18:12:00Z'} : {content: await b64(fileId)}};
  async function sample(messages, {tools, onText}) {
    const q = plain(messages.at(-1).content), fr = /[àéèù]|combien|quel|est-ce|depens/i.test(messages.at(-1).content), run = (n, i) => tools.find(t => t.name === n).execute(i);
    const eur = v => new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0}).format(Math.abs(v));
    const year = q.match(/20\d\d/)?.[0] ?? '2026';
    let text;
    if (/voyage|trip/.test(q)) {
      const l = (await run('trips', {})).filter(t => t.to?.startsWith(year)), sum = l.reduce((a, t) => a + t.cost, 0);
      text = fr ? `En ${year}, tes voyages t’ont coûté ${eur(sum)} : ${l.map(t => `${t.name} (${eur(t.cost)})`).join(', ')}.` : `In ${year}, your trips cost ${eur(sum)}: ${l.map(t => `${t.name} (${eur(t.cost)})`).join(', ')}.`;
    } else if (/mois|month/.test(q)) {
      const top = (await run('month_totals', {from: year, to: year})).sort((a, b) => b.spent - a.spent)[0];
      const name = new Date(top.month + '-15').toLocaleDateString(fr ? 'fr-FR' : 'en-IE', {month: 'long', year: 'numeric'}), l = await run('find_lines', {from: top.month, to: top.month}), big = l.biggest_lines.filter(x => x[2] < 0 && !/loyer|argent de/.test(x[1])).slice(0, 2);
      text = fr ? `Ton mois le plus cher est ${name}, avec ${eur(top.spent)} dépensés. Les plus grosses lignes hors loyer : ${big.map(x => `${x[1]} (${eur(x[2])})`).join(' et ')}.` : `Your most expensive month is ${name}, with ${eur(top.spent)} spent. Biggest lines besides rent: ${big.map(x => `${x[1]} (${eur(x[2])})`).join(' and ')}.`;
    } else {
      const words = {nourriture: 'nourriture', food: 'nourriture', soiree: 'soirée', night: 'soirée', transport: 'transport', loyer: 'loyer', rent: 'loyer', cadeau: 'cadeau', gift: 'cadeau', sport: 'sport', sante: 'santé', health: 'santé', cinema: 'cinéma', noel: 'noël', mode: 'mode', livre: 'livres'};
      const key = Object.keys(words).find(k => q.includes(k));
      if (!key) text = fr ? 'Dans cette démo, je sais répondre sur une catégorie (nourriture, soirées, sport…), le mois le plus cher ou les voyages.' : 'In this demo I can answer about a category (food, nights out, sport…), the most expensive month, or trips.';
      else {
        const get = y => run('find_lines', {text: words[key], from: y, to: y}), a = await get(year);
        text = fr ? `En ${year}, tu as dépensé ${eur(a.total)} en ${words[key]}, sur ${a.count} lignes.` : `In ${year}, you spent ${eur(a.total)} on “${words[key]}”, over ${a.count} lines.`;
        if (/plus|ago|more|an /.test(q)) { const b = await get(String(year - 1)); text += fr ? ` En ${year - 1}, c’était ${eur(b.total)}.` : ` In ${year - 1} it was ${eur(b.total)}.`; }
      }
    }
    text = (fr ? 'Réponse simulée. ' : 'Simulated answer. ') + text;
    for (let i = 12; i < text.length; i += 12) { onText({text: text.slice(0, i)}); await new Promise(r => setTimeout(r, 40)); }
    return {text};
  }
  window.claude = {use: async name => name === 'mcp' ? mcp : name === 'sample' ? sample : null};
})();
