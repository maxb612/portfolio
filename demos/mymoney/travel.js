// Lit le Google Sheet « Voyages budget » (mise en page libre) et le rapproche des voyages vus dans les comptes.
import { colNum, colName } from './xlsx.js';
import { norm } from './model.js';

export const KINDS = ['travel', 'stay', 'food', 'rest'];
/** Catégorie fine -> famille affichée en couleur. */
export const FAMILY = { flight: 'travel', move: 'travel', stay: 'stay', food: 'food', fun: 'rest', shop: 'rest', gifts: 'rest', cash: 'rest', misc: 'rest', pay: 'rest', none: 'none' };
const WORDS = [['pay', /salary|salaire/], ['cash', /retrait|cash/], ['misc', /mobile|medecin|medicament|^autre$/], ['gifts', /cadeaux/], ['shop', /habit|chaussure|cadeau perso/], ['flight', /avion|\bvol\b|airways|airling/],
  ['stay', /hotel|logement|\bbnb\b|camping/], ['move', /train|\bbus\b|metro|taxi|uber|ferry|essence|voiture|parking|transport/], ['food', /bouffe|courses|food|repas|restau/], ['fun', /activite/]];
const kindOf = s => WORDS.find(([, re]) => re.test(norm(s)))?.[0] ?? null;
const NAMES = { japon: { fr: 'Japon', en: 'Japan' }, ecosse: { fr: 'Écosse', en: 'Scotland' }, rome: { fr: 'Rome', en: 'Rome' } };
const sum = a => a.reduce((x, y) => x + y, 0), day = n => new Date((n - 25569) * 864e5).toISOString().slice(0, 10);

function grid(cells) {
  const list = [];
  for (const [ref, o] of cells) { const m = ref.match(/^([A-Z]+)(\d+)$/); if (m && o.v != null) list.push({ ref, c: colNum(m[1]), r: +m[2], v: o.v, f: o.f ?? '' }); }
  list.sort((a, b) => a.r - b.r || a.c - b.c);
  const map = new Map(list.map(x => [x.ref, x])), at = (c, r) => c > 0 ? map.get(colName(c) + r) : undefined;
  return { list, at, map, last: list.at(-1)?.r ?? 0 };
}
const isNum = x => typeof x?.v === 'number', isTxt = x => typeof x?.v === 'string' && x.v.trim() !== '';
const isSum = x => /SUM|!|[A-Z]+\d+\s*[+-]/i.test(x?.f ?? '');
/** Cellules d'où vient un total, en suivant les formules. */
function leaves(g, ref, seen = new Set()) {
  if (seen.has(ref)) return seen;
  seen.add(ref);
  const f = (g.map.get(ref)?.f ?? '').replace(/\$/g, '');
  if (f.includes('!')) return seen;
  for (const m of f.matchAll(/([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?/g))
    for (let c = colNum(m[1]); c <= colNum(m[3] ?? m[1]); c++) for (let r = +m[2]; r <= +(m[4] ?? m[2]); r++) if (g.map.has(colName(c) + r)) leaves(g, colName(c) + r, seen);
  return seen;
}

/** Onglet avec un budget -> { total, budget, items:[{label,kind,amt,ref}], aid, … } ; null sinon. */
function readBudget(tab, g) {
  const b = g.list.find(x => isTxt(x) && /budget/i.test(x.v) && x.r < 5);
  if (!b) return null;
  const budget = isNum(g.at(b.c + 1, b.r)) ? g.at(b.c + 1, b.r).v : +(b.v.match(/budget\D*(\d[\d\s]*)/i)?.[1].replace(/\s/g, '') ?? NaN);
  if (!(budget > 0)) return null;
  const totals = g.list.filter(x => isTxt(x) && /^total/i.test(x.v.trim()) && isNum(g.at(x.c + 1, x.r)));
  const main = totals.findLast(x => /^total\s+\S/i.test(x.v.trim())) ?? totals.find(x => x.v.trim() === 'TOTAL') ?? totals.toSorted((p, q) => g.at(q.c + 1, q.r).v - g.at(p.c + 1, p.r).v)[0];
  const stop = g.list.find(x => isTxt(x) && /d[ée]tails/i.test(x.v))?.r ?? Infinity, used = new Set(), items = [], aid = [];
  const half = new Set(); // dépenses communes : un total marqué « À 2 »
  for (const t of g.list.filter(x => isTxt(x) && norm(x.v) === 'a 2')) if (isNum(g.at(t.c - 1, t.r)) && isSum(g.at(t.c - 1, t.r))) for (const k of leaves(g, colName(t.c - 1) + t.r)) half.add(k);
  const add = (v, label, kind) => { used.add(v.ref); if (v.v) items.push({ ref: v.ref, label: label.trim(), kind: kind ?? 'none', amt: v.v * (half.has(v.ref) ? .5 : 1), shared: half.has(v.ref) }); };
  const above = (c, r) => { for (let k = r - 1; k > b.r; k--) { const x = g.at(c, k); if (isTxt(x) && !/^total/i.test(x.v.trim())) return x.v; } return ''; };
  const skip = s => /^(total|sous-tot|budget|remb|tricount|r[ée]sultat|sem\.|jour$|cash$|dates|d[ée]but|fin$)/i.test(s.trim());
  for (const x of g.list) {
    if (!isTxt(x) || x.r <= b.r || x.r >= stop || skip(x.v)) continue;
    const v = g.at(x.c + 1, x.r), under = g.at(x.c, x.r + 1);
    // Colonne « Autre » : titre, puis des montants juste dessous
    if (!v && isNum(under) && isNum(g.at(x.c - 1, x.r + 1)) && !used.has(under.ref)) { for (let r = x.r + 1; isNum(g.at(x.c, r)) && !isSum(g.at(x.c, r)); r++) add(g.at(x.c, r), x.v, kindOf(x.v)); continue; }
    if (!isNum(v) || isSum(v) || used.has(v.ref)) continue;
    // Bloc : les lignes qui suivent, jusqu'à un total ou une ligne vide
    let end = x.r; while (isNum(g.at(x.c + 1, end + 1)) && !isSum(g.at(x.c + 1, end + 1)) && !(isTxt(g.at(x.c, end + 1)) && skip(g.at(x.c, end + 1).v))) end++;
    const closed = isTxt(g.at(x.c, end + 1)) && /^total/i.test(g.at(x.c, end + 1).v.trim()), tot = closed ? colName(x.c + 1) + (end + 1) : '', head = above(x.c, x.r), hk = kindOf(head);
    if (/^aide/i.test(head)) { aid.push({ label: x.v, amt: v.v }); used.add(v.ref); continue; }
    if (half.has(tot)) for (let r = x.r; r <= end; r++) half.add(colName(x.c + 1) + r); // total recopié à la main
    let kind = null, title = x.v;
    for (let r = x.r; r <= end; r++) {
      const l = g.at(x.c, r), m = g.at(x.c + 1, r), t = isTxt(l) ? l.v : '';
      if (used.has(m.ref)) continue;
      if (r > x.r && !t && !closed) { add(m, '', 'none'); continue; }
      kind = (t && kindOf(t)) || (r > x.r && kind) || hk; if (kind === 'misc' && t && !/autre|mobile|medec|medic/.test(norm(t))) kind = hk ?? 'misc';
      add(m, t || title, kind);
    }
  }
  const listed = sum(items.map(i => i.amt)), total = main ? g.at(main.c + 1, main.r).v : listed;
  const buy = g.list.find(x => isTxt(x) && /^[ée]quipement/i.test(x.v)), gear = [];
  if (buy) for (let r = buy.r + 1; isTxt(g.at(buy.c, r)); r++) { const n = [1, 2, 3].map(k => g.at(buy.c + k, r)).find(isNum); if (n) gear.push({ label: g.at(buy.c, r).v, amt: n.v }); }
  const weeks = new Set(g.list.filter(x => isTxt(x)).map(x => norm(x.v).match(/^semaine\s*(\d+)$/)?.[1]).filter(Boolean)).size;
  return { tab, budget, total, items, listed, rest: total - listed, aid, gear, days: weeks * 7 || null };
}

/** Listes annexes : étapes, lieux, valise, choses à faire, journées, cadeaux. */
function readNotes(g) {
  const n = {}, find = re => g.list.find(x => isTxt(x) && re.test(norm(x.v))), txt = (c, r) => isTxt(g.at(c, r)) ? g.at(c, r).v.trim() : '', num = (c, r) => isNum(g.at(c, r)) ? g.at(c, r).v : null;
  const step = find(/^etape id$/), place = find(/^lieu$/), pack = find(/^a ne pas oublier$/), todo = find(/^to do list$/), gift = find(/^combien$/);
  if (step) {
    n.stages = [];
    for (let r = step.r + 1; r <= g.last; r++) if (txt(step.c + 1, r) && !/->/.test(txt(step.c + 1, r))) n.stages.push({ where: txt(step.c + 1, r), from: num(step.c + 4, r) && day(num(step.c + 4, r)), to: num(step.c + 5, r) && day(num(step.c + 5, r)), plan: num(step.c + 6, r), real: num(step.c + 8, r) });
    const a = g.list.find(x => isTxt(x) && norm(x.v) === 'debut'), z = g.list.find(x => isTxt(x) && norm(x.v) === 'fin');
    if (a && z && num(a.c + 1, a.r) && num(z.c + 1, z.r)) { n.from = day(num(a.c + 1, a.r)); n.to = day(num(z.c + 1, z.r)); n.days = num(z.c + 1, z.r) - num(a.c + 1, a.r) + 1; }
  }
  if (place) { n.places = []; for (let r = place.r + 1; txt(place.c, r) && !/^day \d/i.test(txt(place.c, r)); r++) n.places.push({ where: txt(place.c, r), why: txt(place.c + 1, r), area: txt(place.c + 2, r) }); }
  if (pack) { const who = [1, 2].map(k => txt(pack.c + k, pack.r)); n.pack = { who, rows: [] }; for (let r = pack.r + 1; txt(pack.c, r); r++) n.pack.rows.push({ what: txt(pack.c, r), ok: [1, 2].map(k => !!g.at(pack.c + k, r)?.v) }); }
  if (todo) { n.todo = []; for (let r = todo.r + 1; r < todo.r + 40; r++) if (txt(todo.c, r) && g.at(todo.c + 1, r)) n.todo.push({ what: txt(todo.c, r), ok: !!+g.at(todo.c + 1, r).v }); }
  const d = g.list.filter(x => isTxt(x) && /^day \d+\s*:/i.test(x.v));
  if (d.length) n.route = d.map((x, i) => { const stops = []; for (let r = x.r + 1; r < (d[i + 1]?.r ?? g.last + 1); r++) { const t = txt(x.c, r); if (/^[●○]/.test(t)) stops.push(t.replace(/^[●○]\s*/, '')); } return { title: x.v.trim(), stops }; });
  if (gift && isSum(g.at(gift.c + 1, gift.r))) {
    const won = num(gift.c + 1, gift.r), eur = num(gift.c + 2, gift.r), k = won && eur ? eur / won : 0;
    if (k) { n.gifts = []; for (let r = gift.r + 1; r <= g.last; r++) if (txt(gift.c - 2, r) && num(gift.c, r) != null) n.gifts.push({ what: txt(gift.c - 2, r), who: txt(gift.c - 1, r), amt: num(gift.c, r) * k }); }
  }
  if (!n.days) { const dd = g.list.filter(isTxt).map(x => norm(x.v).match(/^(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (\d{1,2})\b/)?.[1]).filter(Boolean).map(Number); if (dd.length > 1 && dd.at(-1) > dd[0]) n.days = dd.at(-1) - dd[0] + 1; }
  return n;
}

export function readTravel(wb) {
  const key = s => norm(s).replace(/budget|[^a-z0-9]/g, ''), out = [], notes = [];
  let recap = [];
  for (const [tab, cells] of Object.entries(wb)) {
    const g = grid(cells);
    if (key(tab) === 'total') { recap = g.list.filter(x => x.c === 1 && isTxt(x) && isNum(g.at(4, x.r)) && !/^total/i.test(x.v)).map(x => ({ name: x.v, spent: g.at(4, x.r).v })); continue; }
    const b = readBudget(tab, g), n = readNotes(g);
    if (b) out.push({ key: key(tab), names: NAMES[key(tab)] ?? null, ...b, notes: n }); else if (Object.keys(n).length) notes.push({ key: key(tab), n });
  }
  for (const { key: k, n } of notes) { const t = out.find(t => t.key === k); if (t) t.notes = { ...n, ...t.notes }; }
  for (const t of out) { t.days ??= t.notes.days ?? null; t.recap = recap.find(r => key(r.name) === t.key)?.spent ?? null; t.label = t.names?.fr ?? t.tab.replace(/budget/i, '').trim(); }
  return out;
}

/** Une dépense n'est comptée qu'une fois : coût = le plus élevé des deux fichiers, l'écart est montré à part. */
export function mergeTrips(list, sheets) {
  const free = new Set(list), out = [], cents = v => Math.round(Math.abs(v) * 100);
  for (const s of sheets ?? []) {
    const amounts = s.items.map(i => cents(i.amt));
    const score = t => { const left = [...amounts]; let n = 0; for (const r of t.rows) { const i = left.indexOf(cents(r.amt)); if (i >= 0) { left.splice(i, 1); n++; } } return n + (s.key.includes(norm(t.name).replace(/[^a-z0-9]/g, '')) ? 50 : 0); };
    const best = [...free].map(t => [score(t), t]).sort((a, b) => b[0] - a[0])[0], t = best?.[0] >= 3 ? best[1] : null;
    if (t) free.delete(t);
    const seen = t?.cost ?? null, more = Math.max(0, (seen ?? 0) - s.total), cats = {};
    for (const i of s.items) (cats[i.kind] ??= []).push({ label: i.label, amt: i.amt, shared: i.shared });
    if (s.rest > .5) (cats.none ??= []).push({ tag: 'rest', amt: s.rest });
    if (more > .5) (cats.none ??= []).push({ tag: 'more', amt: more });
    const first = s.notes.from?.slice(0, 7) ?? t?.first ?? null, last = s.notes.to?.slice(0, 7) ?? t?.last ?? null;
    out.push({ id: 's|' + s.key, name: s.label, names: s.names, first, last, cost: s.total + more, rows: t?.rows ?? [], sheet: s, seen, cats: Object.entries(cats).map(([kind, items]) => ({ kind, items, v: sum(items.map(i => i.amt)) })).sort((a, b) => (a.kind === 'none') - (b.kind === 'none') || b.v - a.v) });
  }
  for (const t of free) out.push({ ...t, names: null, sheet: null, seen: t.cost, cats: [] });
  return out.sort((a, b) => (b.last ?? '9').localeCompare(a.last ?? '9'));
}
