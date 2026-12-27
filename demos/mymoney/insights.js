// Calculs des six outils : fonctions pures, testées par tools/check-insights.mjs.
import { addM, norm } from './model.js';

const SAVE = 'argent de côté', PAY = 'salaire';
const sum = a => a.reduce((x, y) => x + (y ?? 0), 0);
export const daysIn = iso => { const [y, m] = iso.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const moves = M => M.ledger.filter(l => !l.month && l.amt != null);
const isInvest = l => /^inv\w*tis/.test(norm(l.label));

/* ---------- 1. projection ---------- */
/** Point de départ recalculé : épargne après les mouvements du mois + relevé de chaque compte. */
export function trueWealth(M) {
  return M.wealth.map(w => {
    const parts = ['pea', 'av', 'tr'].map(n => M.acc[n]?.find(x => x.iso === w.iso)?.value), ok = parts.every(v => v != null);
    const savings = (M.savingsEnd[w.iso] ?? w.savings - M.offset) + M.offset, invested = ok ? sum(parts) : w.invested;
    return { iso: w.iso, savings, invested, total: savings + invested, file: w.total };
  });
}
/** Rythme mensuel moyen des 12 derniers mois complets, lu dans le journal d'épargne. */
export function pace(M) {
  const from = addM(M.last, -11), l = moves(M).filter(x => x.iso >= from && x.iso <= M.last), h = M.hist.filter(x => x.iso >= from && x.iso <= M.last);
  return { save: sum(h.map(x => x.saved)) / 12, put: -sum(l.filter(isInvest).map(x => x.amt)) / 12, out: Math.max(0, -sum(l.filter(x => !isInvest(x)).map(x => x.amt)) / 12) };
}
/** Mois par mois. Si l'épargne est vide, ce qui manque est pris dans les investissements. */
export function project({ savings, invested, save, put, out, rate, months }) {
  const r = (1 + rate) ** (1 / 12) - 1, rows = [{ savings, invested, total: savings + invested }];
  let empty = null;
  for (let i = 1; i <= months; i++) {
    savings += save - put - out; invested = invested * (1 + r) + put;
    if (savings < 0) { empty ??= i; invested = Math.max(0, invested + savings); savings = 0; }
    rows.push({ savings, invested, total: savings + invested });
  }
  return { rows, empty };
}

/* ---------- 2. mois en cours ---------- */
const ALIAS = { 'edf + eau': ['edf', 'eau', 'elec'], soirees: ['soiree'], 'autre (sante/coiffeur/mode)': ['autre', 'sante', 'coiffeur', 'mode'] };
export const budgetKeys = name => { const n = norm(name); return ALIAS[n] ?? [n.replace(/\s*\(.*/, '')]; };
export function monthNow(M, today = new Date()) {
  const m = M.months.find(x => x.iso > M.last && x.tx.length) ?? M.byIso[M.last], dim = daysIn(m.iso);
  const nowIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`, live = nowIso === m.iso;
  const lastDay = Math.max(0, ...m.tx.map(t => t.day)), left = live ? dim - today.getDate() + 1 : 0, used = new Set();
  const line = (b, fixed) => {
    const keys = budgetKeys(b.label), tx = m.tx.filter(t => keys.includes(norm(t.key)));
    tx.forEach(t => used.add(t));
    const spent = -sum(tx.map(t => t.amt)) || 0, avgLine = /moyenne/i.test(b.label), pay = fixed && !avgLine;
    const state = spent > b.amt * 1.005 ? 'over' : pay ? (spent > 0 ? 'paid' : 'wait') : b.amt && spent / b.amt > lastDay / dim + .2 ? 'fast' : 'ok';
    return { label: b.label, plan: b.amt, spent, fixed: pay, state };
  };
  const lines = [...M.budget.charges.map(b => line(b, true)), ...M.budget.fun.map(b => line(b, false))];
  const outside = m.tx.filter(t => t.amt < 0 && t.key !== SAVE && t.key !== PAY && !used.has(t));
  const plan = sum(lines.map(l => l.plan)), spent = sum(lines.map(l => l.spent)) - sum(outside.map(t => t.amt));
  const wait = sum(lines.filter(l => l.state === 'wait').map(l => l.plan)), stale = live ? today.getDate() - lastDay : 0;
  const cum = x => { let a = 0; return Array.from({ length: dim }, (_, i) => a -= sum(x.tx.filter(t => (t.day === i + 1 || (i + 1 === dim && t.day > dim)) && t.amt < 0 && t.key !== SAVE).map(t => t.amt))); };
  const past = M.months.filter(x => x.iso < m.iso && x.iso <= M.last).slice(-12).map(cum);
  return { iso: m.iso, live, dim, lastDay, left, stale, lines, outside, plan, spent, wait, remain: plan - spent, free: plan - spent - wait,
    cum: cum(m).map((v, i) => i < (live || m.iso > M.last ? lastDay : dim) ? v : null), usual: Array.from({ length: dim }, (_, i) => sum(past.map(p => p[i])) / (past.length || 1)) };
}

/* ---------- 4. voyages ---------- */
const TRIPS = [['Lisbonne', /lisbonne/], ['Écosse', /ecosse/], ['Japon', /japon/], ['Rome', /^rome/], ['Porto', /^porto/], ['Ski', /^ski$/], ['Voyage', /^voyage$/], ['Avions et trajets', /^avion|^voyages/, 1], ['Vacances', /^vacances/, 1]];
/** Coût net = lignes de Détail + mouvements d'épargne. Un virement de l'épargne vers le compte s'annule donc tout seul. */
export function trips(M, extra = []) {
  const defs = [...extra.filter(Boolean).map(w => [w, { test: s => s.includes(norm(w)) }]), ...TRIPS], bag = new Map();
  const rows = [...M.tx.filter(t => t.key !== SAVE && t.key !== PAY).map(t => ({ iso: t.iso, day: t.day, label: t.label, amt: t.amt, src: 'account' })), ...moves(M).filter(l => !isInvest(l)).map(l => ({ iso: l.iso, day: null, label: l.label, amt: l.amt, src: 'savings' }))];
  for (const r of rows) { const d = defs.find(([, re]) => re.test(norm(r.label))); if (d) bag.set(d[0], [...(bag.get(d[0]) ?? []), r]); }
  const out = [], num = i => +i.slice(0, 4) * 12 + +i.slice(5);
  for (const [name, list] of bag) {
    const yearly = defs.find(d => d[0] === name)[2];
    list.sort((a, b) => a.iso.localeCompare(b.iso) || (a.day ?? 0) - (b.day ?? 0));
    let cur = null;
    for (const r of list) {
      if (!cur || (yearly ? cur.last.slice(0, 4) !== r.iso.slice(0, 4) : num(r.iso) - num(cur.last) > 9)) out.push(cur = { name, first: r.iso, rows: [] });
      cur.last = r.iso; cur.rows.push(r);
    }
  }
  for (const t of out) { t.cost = -sum(t.rows.map(r => r.amt)); t.id = `${t.name}|${t.first}`; }
  return out.filter(t => t.cost > 1).sort((a, b) => b.last.localeCompare(a.last));
}

/* ---------- 3. bilan de l'année ---------- */
export function yearRecap(M, y, tripList = trips(M)) {
  const pick = (yy, upto) => M.months.filter(m => m.iso.startsWith(yy) && m.iso <= M.last && m.iso.slice(5) <= upto), ms = pick(String(y), '12');
  if (!ms.length) return null;
  const upto = ms.at(-1).iso.slice(5), before = pick(String(y - 1), upto).filter(m => m.iso.slice(5) >= ms[0].iso.slice(5)), tx = ms.flatMap(m => m.tx), by = {};
  const out = tx.filter(t => t.amt < 0 && t.key !== SAVE && t.key !== PAY);
  for (const t of tx) if (t.key !== SAVE && t.key !== PAY) { const c = by[t.key] ??= { key: t.key, name: M.cats.get(t.key).name, v: 0, n: 0 }; c.v += t.amt; c.n++; }
  const cats = Object.values(by).sort((a, b) => a.v - b.v), max = (a, f) => a.reduce((p, q) => f(q) > f(p) ? q : p), tot = (a, k) => sum(a.map(m => m[k]));
  const busy = new Set(out.map(t => t.iso + t.day)), fixed = new Set(['loyer', 'prêt', 'remboursement prêt']);
  return { y, months: ms, full: ms.length === 12, first: ms[0].iso, last: ms.at(-1).iso, salary: sum(tx.filter(t => t.key === PAY).map(t => t.amt)), spend: tot(ms, 'spend'), saved: tot(ms, 'saved'),
    dear: max(ms, m => m.spend), best: max(ms, m => m.saved), cats: cats.filter(c => c.v < 0).slice(0, 5), often: max(Object.values(by), c => c.n), one: out.filter(t => !fixed.has(t.key)).sort((a, b) => a.amt - b.amt)[0] ?? null,
    quiet: Math.max(0, sum(ms.map(m => daysIn(m.iso))) - busy.size), trips: tripList.filter(t => t.last?.startsWith(String(y))), before: before.length === ms.length ? { spend: tot(before, 'spend'), saved: tot(before, 'saved') } : null };
}

/* ---------- 5. coût de la vie ---------- */
const LIFE = { rent: t => t.key === 'loyer', food: t => t.group === 'food', transport: t => t.group === 'transport', energy: t => ['edf', 'eau', 'elec'].includes(t.key), telecom: t => ['internet', 'téléphone'].includes(t.key) };
export function costOfLife(M) {
  const years = [...new Set(M.months.map(m => m.iso.slice(0, 4)))].map(y => ({ y, ms: M.months.filter(m => m.iso.startsWith(y) && m.iso <= M.last) })).filter(x => x.ms.length >= 6);
  const items = Object.entries(LIFE).map(([k, f]) => ({ k, v: years.map(({ ms }) => -sum(ms.flatMap(m => m.tx).filter(f).map(t => t.amt)) / ms.length) })).filter(i => i.v.some(v => v > 0));
  const ticket = years.map(({ ms }) => { const b = ms.flatMap(m => m.tx).filter(t => t.key === 'nourriture' && t.amt < 0); return b.length ? -sum(b.map(t => t.amt)) / b.length : null; });
  return { years: years.map(x => x.y), items, ticket, total: years.map((_, i) => sum(items.map(x => x.v[i]))), spend: years.map(({ ms }) => sum(ms.map(m => m.spend)) / ms.length) };
}

/* ---------- 6. ce que Claude peut consulter ---------- */
const r2 = v => Math.round(v * 100) / 100;
export function lookup(M, { text = '', group = '', from = '', to = '9999', min = 0 } = {}) {
  const words = norm(text).split(/[,;|]/).map(s => s.trim()).filter(Boolean);
  const list = M.tx.filter(t => (!words.length || words.some(w => norm(t.label).includes(w))) && (!group || t.group === group) && t.iso >= from && t.iso <= to + '~' && Math.abs(t.amt) >= min), add = f => { const o = {}; for (const t of list) o[f(t)] = r2((o[f(t)] ?? 0) + t.amt); return o; };
  const cats = Object.entries(add(t => t.key)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 25), mon = add(t => t.iso);
  return { count: list.length, total: r2(sum(list.map(t => t.amt))), by_category: Object.fromEntries(cats), ...(Object.keys(mon).length > 24 ? { by_year: add(t => t.iso.slice(0, 4)) } : { by_month: mon }), biggest_lines: list.toSorted((a, b) => Math.abs(b.amt) - Math.abs(a.amt)).slice(0, 20).map(t => [`${t.iso}-${String(t.day).padStart(2, '0')}`, t.label, t.amt]) };
}
export const monthTable = (M, from = '', to = '9999') => M.months.filter(m => m.iso >= from && m.iso <= to + '~').slice(-36).map(m => ({ month: m.iso, income: r2(m.income), spent: r2(m.spend), set_aside: r2(m.saved), fixed: r2(m.groups.fixed), food: r2(m.groups.food), transport: r2(m.groups.transport), rest: r2(m.groups.rest) }));
