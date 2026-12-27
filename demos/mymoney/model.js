// Transforme les onglets du classeur en données pour l'app. Les valeurs affichées sont
// celles du fichier ; les recalculs ne servent qu'à la liste des écarts (checks).
import { colNum, colName } from './xlsx.js';

const FIRST_ROW = 6, LAST_ROW = 98;                 // lignes de saisie de l'onglet Détail
const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const SAVE = 'argent de côté';

export const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const key = s => String(s).toLowerCase().trim();    // même tolérance que SOMME.SI.ENS : casse ignorée, accents non
const num = v => typeof v === 'number' ? v : null;
const sum = a => a.reduce((x, y) => x + (y ?? 0), 0);
const mean = a => { const b = a.filter(x => x != null); return b.length ? sum(b) / b.length : null; };
const isoOf = n => { const d = new Date(Math.round((n - 25569) * 864e5)); return d.toISOString().slice(0, 7); };
export const addM = (iso, n) => { const [y, m] = iso.split('-').map(Number), k = y * 12 + m - 1 + n; return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; };

function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
    p = q;
  }
  return p[b.length];
}

export function build(wb) {
  const sheet = n => { const k = Object.keys(wb).find(x => norm(x) === norm(n)); return k && wb[k]; };
  const at = (s, ref) => s?.get(ref)?.v ?? null;
  const D = sheet('Détail'), E = sheet('épargne'), I = sheet('Invest'), P = sheet('Prévisionnel'), L = sheet('Prêts'), Q = sheet('QUICK VIEW');
  const B = wb[Object.keys(wb).find(x => /^backup/i.test(x))];
  if (!D) throw new Error('no-detail');
  const checks = [];
  const flag = (type, sh, cell, shown, expected, extra) => checks.push({ type, sheet: sh, cell, shown, expected, ...extra });
  const off = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) > 0.011;

  /* Légende des catégories : colonne A = groupe, colonne B = catégories */
  const legend = {};
  let g = null;
  for (let r = 18; r <= 98; r++) {
    const a = at(D, 'A' + r), b = at(D, 'B' + r);
    if (typeof a === 'string') g = norm(a.replace(':', ''));
    if (g && typeof b === 'string') legend[key(b)] = g;
  }

  /* Détail : un bloc de 5 colonnes par mois, 3 lignes par jour */
  let width = 0;
  for (const ref of D.keys()) width = Math.max(width, colNum(ref.match(/^[A-Z]+/)[0]));
  const months = [], tx = [], ignored = [];
  let iso = null;
  for (let c = 11; c <= width; c++) {
    const name = at(D, colName(c) + 4);
    if (typeof name !== 'string') continue;
    const mi = MONTHS.indexOf(norm(name));
    if (mi < 0) continue;
    const next = iso ? addM(iso, 1) : `${num(at(D, 'J2')) ?? 2023}-${String(mi + 1).padStart(2, '0')}`;
    if (ignored.length || +next.slice(5) !== mi + 1) { ignored.push(`${name} (${colName(c)}4)`); continue; }
    iso = next;
    const m = { iso, col: colName(c + 1), tx: [] };
    let day = 1;
    for (let r = FIRST_ROW; r <= LAST_ROW; r++) {
      const d = num(at(D, colName(c - 1) + r)), label = at(D, colName(c) + r), amt = num(at(D, colName(c + 1) + r));
      if (d) day = d;
      if (label == null || amt == null) continue;
      const k = key(label), gr = legend[k];
      const t = { iso, day, label: String(label).trim(), key: k, amt, cell: colName(c + 1) + r,
        group: k === SAVE ? 'save' : gr === 'fixe' ? 'fixed' : gr === 'transport' ? 'transport' : gr === 'nourriture' ? 'food' : 'rest' };
      m.tx.push(t); tx.push(t);
    }
    const live = m.tx.filter(t => t.key !== SAVE);
    m.income = sum(live.filter(t => t.amt > 0).map(t => t.amt));
    m.spend = -sum(live.filter(t => t.amt < 0).map(t => t.amt));
    m.saved = -sum(m.tx.filter(t => t.key === SAVE).map(t => t.amt));
    m.groups = {};
    for (const k of ['fixed', 'food', 'transport', 'rest']) m.groups[k] = -sum(live.filter(t => t.amt < 0 && t.group === k).map(t => t.amt));
    months.push(m);
  }
  if (ignored.length) flag('template', 'Détail', ignored.map(x => x.match(/\((.*)\)/)[1]).join(', '), null, null, { list: ignored.join(', ') });

  /* Catégories */
  const cats = new Map();
  for (const t of tx) {
    const c = cats.get(t.key) ?? { key: t.key, names: {}, n: 0, total: 0, group: t.group, first: t.iso, last: t.iso };
    c.n++; c.total += t.amt; c.last = t.iso; c.names[t.label] = (c.names[t.label] ?? 0) + 1;
    cats.set(t.key, c);
  }
  for (const c of cats.values()) c.name = Object.entries(c.names).sort((a, b) => b[1] - a[1])[0][0];
  const common = [...cats.values()].filter(c => c.n >= 10);
  const letters = s => [...new Set(norm(s))].sort().join('');
  for (const c of cats.values()) {
    if (c.n > 6 || c.key.length < 4) continue;
    const near = common.find(o => o.key !== c.key && lev(norm(o.key), norm(c.key)) <= (c.key.length > 7 ? 2 : 1) && (c.n <= 2 || letters(o.key) === letters(c.key)));
    if (near) flag('label', 'Détail', tx.filter(t => t.key === c.key).slice(0, 4).map(t => t.cell).join(', '), null, null, { a: c.name, b: near.name, n: c.n, amt: c.total });
  }

  /* Détail : tableau récapitulatif, ligne 121 et suivantes */
  const hist = [];
  const byIso = Object.fromEntries(months.map(m => [m.iso, m]));
  for (let r = 121; r < 500; r++) {
    const id = +at(D, 'J' + r);            // quelques identifiants sont saisis en texte
    if (!id) break;
    const h = { id, row: r, iso: addM('2023-01', id - 1), saved: num(at(D, 'L' + r)), cum: num(at(D, 'M' + r)), transport: num(at(D, 'O' + r)), food: num(at(D, 'P' + r)), other: num(at(D, 'Q' + r)), salary: num(at(D, 'R' + r)) };
    if (h.saved == null && h.salary == null) continue;
    hist.push(h);
    const m = byIso[h.iso];
    if (!m) continue;
    const of = k => sum(m.tx.filter(t => t.key === k).map(t => t.amt));
    for (const [col, f, k, s] of [['L', 'saved', SAVE, -1], ['O', 'transport', 'transport', 1], ['P', 'food', 'nourriture', 1], ['R', 'salary', 'salaire', 1]])
      if (off(h[f], s * of(k))) flag('summary', 'Détail', col + r, h[f], s * of(k), { iso: h.iso, field: f, formula: D.get(col + r)?.f });
  }
  const avgs = { saved: num(at(D, 'L119')), transport: num(at(D, 'O119')), food: num(at(D, 'P119')), other: num(at(D, 'Q119')), salary: num(at(D, 'R119')) };
  for (const [f, col] of [['saved', 'L'], ['transport', 'O'], ['food', 'P'], ['other', 'Q'], ['salary', 'R']]) {
    const e = mean(hist.map(h => h[f]));
    if (avgs[f] != null && Math.abs(avgs[f] - e) > 0.5) flag('average', 'Détail', col + 119, avgs[f], e, { field: f });
  }
  /* "Autre" et "Fixe" ne lisent que la première catégorie de leur liste */
  const inHist = new Set(hist.map(h => h.iso)), grpSum = n => sum(tx.filter(t => inHist.has(t.iso) && legend[t.key] === n).map(t => t.amt));
  const shownOther = sum(hist.map(h => h.other)), shownFixed = sum(months.filter(m => inHist.has(m.iso)).map(m => num(at(D, m.col + 107))));
  if (off(shownOther, grpSum('autre'))) flag('group', 'Détail', 'Q122:Q' + hist.at(-1).row, shownOther, grpSum('autre'), { name: 'Autre' });
  if (off(shownFixed, grpSum('fixe'))) flag('group', 'Détail', '107', shownFixed, grpSum('fixe'), { name: 'Fixe' });
  /* Totaux par catégorie A103:B112 */
  for (let r = 103; r <= 114; r++) {
    const a = at(D, 'A' + r), v = num(at(D, 'B' + r));
    if (typeof a !== 'string' || v == null) continue;
    const from = a.match(/since (\d{4})/)?.[1] ?? '0', n = norm(a.replace(/\(.*/, ''));
    const e = sum(tx.filter(t => t.iso >= from && (n === 'epargne' ? t.key === SAVE : norm(t.key) === n)).map(t => t.amt));
    if (Math.abs(v - e) > 0.5) flag('total', 'Détail', 'B' + r, v, e, { name: a, formula: D.get('B' + r)?.f });
  }

  /* Épargne : journal des mouvements */
  const ledger = [];
  let cur = null;
  if (E) for (let r = 3; r < 900; r++) {
    const c = E.get('C' + r);
    if (!c || c.err || c.v == null) { if (r > 5) break; continue; }
    const isMonth = typeof c.v === 'number';
    if (isMonth) cur = isoOf(c.v);
    ledger.push({ row: r, iso: cur, month: isMonth, label: isMonth ? null : String(c.v).trim(), amt: num(at(E, 'D' + r)), total: num(at(E, 'E' + r)), invested: num(at(E, 'F' + r)), note: at(E, 'G' + r) });
  }
  ledger.forEach((l, i) => {
    if (l.month || norm(l.label) === 'investissements' || lev(norm(l.label), 'investissements') > 2) return;
    if (!off(l.invested, ledger[i - 1]?.invested)) flag('ledger', 'épargne', 'C' + l.row, 0, -l.amt, { iso: l.iso, a: l.label });
  });
  const savingsEnd = {};                             // solde après tous les mouvements du mois
  for (const l of ledger) if (l.total != null) savingsEnd[l.iso] = l.total;

  /* Invest */
  const invest = [], accounts = { pea: ['H', 'I', 'J', 'K', 'L'], av: ['N', 'O', 'P', 'Q', 'R'], tr: ['T', 'U', 'V', 'W', 'X'], btc: ['Z', 'AA', 'AB', 'AC', 'AD'] };
  const acc = {}, interest = [];
  if (I) {
    const head = (col, re) => { for (let r = 1; r < 120; r++) if (re.test(norm(at(I, col + r) ?? ''))) return r + 1; return 9999; };
    for (const [n, [d, a, b, c, e]] of Object.entries(accounts)) {
      acc[n] = [];
      for (let r = head(d, /^date$/); r < 500 && num(at(I, d + r)) != null; r++) {
        const put = num(at(I, a + r)), val = num(at(I, c + r));
        if (put == null && val == null) continue;
        acc[n].push({ iso: isoOf(at(I, d + r)), put, invested: num(at(I, b + r)), value: val, gain: num(at(I, e + r)) });
      }
    }
    for (let r = head('AF', /^date$/); r < 500 && num(at(I, 'AF' + r)) != null; r++) if (num(at(I, 'AG' + r)) != null) interest.push({ iso: isoOf(at(I, 'AF' + r)), amt: at(I, 'AG' + r), total: num(at(I, 'AH' + r)) });
    const on = (n, k) => acc[n].find(x => x.iso === k);
    for (let r = head('B', /^date$/); r < 500 && num(at(I, 'B' + r)) != null; r++) {
      const k = isoOf(at(I, 'B' + r)), row = { iso: k, put: num(at(I, 'C' + r)), invested: num(at(I, 'D' + r)), value: num(at(I, 'E' + r)), gain: num(at(I, 'F' + r)) };
      if (row.invested == null) continue;
      // ligne préparée d'avance : le fichier affiche 0 tant qu'aucun compte n'est relevé
      if (!row.value && Object.keys(acc).every(n => on(n, k)?.value == null)) continue;
      invest.push(row);
      const parts = ['pea', 'av', 'tr'].map(n => on(n, k)), prev = ['pea', 'av', 'tr'].map(n => on(n, addM(k, -1)));
      if (parts.some(x => !x)) continue;
      const eq = (f, col, exp) => { if (row[f] != null && Math.abs(row[f] - exp) > 0.05) flag('invest', 'Invest', col + r, row[f], exp, { iso: k, field: f, formula: I.get(col + r)?.f }); };
      eq('put', 'C', sum(parts.map(x => x.put)));
      eq('invested', 'D', sum(parts.map(x => x.invested)));
      if (parts.every(x => x.value != null)) eq('value', 'E', sum(parts.map(x => x.value)));
      if (parts.every(x => x.gain != null) && prev.every(x => x?.gain != null)) eq('gain', 'F', sum(parts.map(x => x.gain)) - sum(prev.map(x => x.gain)) + (interest.find(x => x.iso === k)?.amt ?? 0));
    }
  }

  /* Patrimoine, avec la méthode de QUICK VIEW */
  const offset = +(Q?.get('E6')?.f?.match(/\+\s*([\d.]+)\s*$/)?.[1] ?? 0);
  const wealth = [];
  for (const v of invest) {
    const s = ledger.find(l => l.month && l.iso === v.iso)?.total;
    if (s == null || v.value == null) continue;
    wealth.push({ iso: v.iso, savings: s + offset, invested: v.value, total: s + offset + v.value });
  }
  const qv = Q && num(at(Q, 'D2')) != null ? isoOf(at(Q, 'D2')) : null, shownW = num(at(Q, 'D6'));
  if (qv && shownW != null && savingsEnd[qv] != null && num(at(Q, 'F6')) != null && off(shownW, savingsEnd[qv] + offset + at(Q, 'F6')))
    flag('wealth', 'QUICK VIEW', 'D6', shownW, savingsEnd[qv] + offset + at(Q, 'F6'), { iso: qv });

  /* Prévisionnel */
  const budget = { income: [], charges: [], fun: [], totals: {} };
  let sec = null;
  if (P) for (let r = 1; r <= 80; r++) {
    const a = at(P, 'B' + r), v = num(at(P, 'C' + r));
    if (typeof a !== 'string') continue;
    const n = norm(a);
    if (n === 'produits') sec = 'income';
    else if (n === 'charges') sec = 'charges';
    else if (n === 'total produits') budget.totals.income = v;
    else if (n === 'total charges') { budget.totals.charges = v; sec = null; }
    else if (/^resultat previsionnel/.test(n)) { budget.totals.result = v; sec = 'fun'; }
    else if (n === 'total') budget.totals.left = v;
    else if (sec && v != null) budget[sec].push({ label: a.trim(), amt: v });
  }

  /* Prêts */
  const loans = [];
  if (L) for (let r = 5; r < 60; r++) {
    if (at(L, 'A' + r) == null) continue;
    const d = c => { const v = num(at(L, c + r)); return v == null ? null : isoOf(v); };
    loans.push({ name: String(at(L, 'A' + r)), amt: num(at(L, 'B' + r)), rate: num(at(L, 'C' + r)), date: d('D'), first: d('E'), last: d('F'), pay: at(L, 'G' + r), done: at(L, 'H' + r) });
  }

  /* Sauvegarde */
  const backup = [];
  if (B) for (let r = 4; r < 300; r++) {
    const id = +at(B, 'A' + r);
    if (!id) break;
    const b = { iso: addM('2023-01', id - 1), saved: num(at(B, 'C' + r)), cum: num(at(B, 'D' + r)), transport: num(at(B, 'F' + r)), food: num(at(B, 'G' + r)), other: num(at(B, 'H' + r)), salary: num(at(B, 'I' + r)), extra: num(at(B, 'J' + r)) };
    if (b.saved == null && b.salary == null) continue;
    b.diff = ['saved', 'cum', 'transport', 'food', 'other', 'salary'].filter(f => off(b[f], hist.find(h => h.iso === b.iso)?.[f]));
    backup.push(b);
  }

  const last = hist.filter(h => h.saved != null).at(-1)?.iso ?? months.at(-1).iso;
  return { months, byIso, tx, cats, hist, avgs, ledger, savingsEnd, invest, acc, interest, wealth, offset, budget, loans, backup, checks, last, quick: { iso: qv, wealth: shownW } };
}
