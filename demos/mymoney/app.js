import { readWorkbook } from './xlsx.js';
import { build, addM, norm } from './model.js';
import { chart, clearCharts } from './charts.js';
import { TXT, label } from './i18n.js';
import { wheel, gauge, petal } from './orbit.js';
import { readTravel } from './travel.js';
import { makeTools } from './tools.js';
import { budgetKeys } from './insights.js';

const FILE_ID = 'comptes', DRIVE = 'Google Drive';
const TRAVEL_ID = 'voyages', XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const NAV = { day: ['overview', 'now', 'month', 'search', 'ask'], why: ['categories', 'year', 'trips', 'prices', 'salary'], wealth: ['savings', 'invest', 'projection', 'loans'], file: ['budget', 'backup', 'checks'] };
const VIEWS = Object.values(NAV).flat(), groupOf = v => Object.keys(NAV).find(g => NAV[g].includes(v));
const app = document.getElementById('app'), fileIn = document.getElementById('file');
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- état ---------- */
const pref = (() => { try { return JSON.parse(localStorage.getItem('comptes') ?? '{}'); } catch { return {}; } })();
const METS = ['left', 'income', 'spend', 'free'];
const st = { ver: ['a', 'b', 'c'].includes(pref.ver) ? pref.ver : 'a', lang: pref.lang ?? (/^fr/i.test(navigator.language) ? 'fr' : 'en'), range: pref.range ?? 'y3', view: 'overview', iso: null, cat: null, acc: 'pea', heat: METS.includes(pref.met) ? pref.met : 'left', mini: !!pref.mini, trip: null, q: { t: '', g: '', y: '', min: '' }, catq: '', yr: '', slide: 0, tsort: 'date', life: 'rent', hor: 5 };
const keep = () => { try { localStorage.setItem('comptes', JSON.stringify({ ver: st.ver, lang: st.lang, range: st.range, met: st.heat, mini: st.mini })); } catch { /* stockage indisponible */ } };
const sync = { busy: false, at: null, modified: null, err: null, local: null };
let M = null, T = TXT[st.lang], specs = [];

/* ---------- formats ---------- */
const loc = () => st.lang === 'fr' ? 'fr-FR' : 'en-IE';
const nf = {}, money = d => nf[st.lang + d] ??= new Intl.NumberFormat(loc(), { style: 'currency', currency: 'EUR', minimumFractionDigits: d, maximumFractionDigits: d });
const eur = v => v == null ? '–' : money(2).format(v), eur0 = v => v == null ? '–' : money(0).format(Math.round(v) || 0);
const pct = v => new Intl.NumberFormat(loc(), { style: 'percent', maximumFractionDigits: 1 }).format(v);
const sign = v => v == null ? '–' : (v > 0 ? '+' : '') + eur(v);
const dt = (iso, o) => { const [y, m] = iso.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(loc(), o); };
const mLong = iso => iso ? dt(iso, { month: 'long', year: 'numeric' }) : '–', mShort = iso => dt(iso, { month: 'short', year: '2-digit' });
const cap = s => s[0].toUpperCase() + s.slice(1), lb = s => esc(label(s, st.lang));
const avg = a => { const b = a.filter(x => x != null); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : null; };
const cut = a => a.slice(st.range === 'y1' ? -12 : st.range === 'y3' ? -36 : 0);
const flagOf = (type, iso, field) => M.checks.some(c => c.type === type && (!iso || c.iso === iso) && (!field || c.field === field));
const badge = on => on ? ` <a class="flag" href="#checks">${T.flagged}</a>` : '';

/* ---------- morceaux ---------- */
const fig = (title, spec, note) => { specs.push({ title, ...spec }); return `<figure><figcaption><h3>${esc(title)}</h3>${note ? `<p>${esc(note)}</p>` : ''}</figcaption><div data-chart="${specs.length - 1}"></div></figure>`; };
const seg = (name, items, on, lab) => `<div class="seg" role="group" aria-label="${esc(lab)}">${items.map(([v, t]) => `<button type="button" data-act="${name}" data-v="${v}" aria-pressed="${v === on}">${esc(t)}</button>`).join('')}</div>`;
const rangeSeg = () => seg('range', [['y1', T.y1], ['y3', T.y3], ['all', T.all]], st.range, T.range);
const stats = a => `<dl class="stats">${a.map(([k, v, s, f]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}${badge(f)}</dd>${s ? `<dd class="sub">${esc(s)}</dd>` : ''}</div>`).join('')}</dl>`;
const barRows = (rows, act) => { const max = Math.max(1, ...rows.map(r => Math.abs(r.v))); return `<ul class="bars">${rows.map(r => `<li><button type="button" data-act="${act}" data-v="${esc(r.k)}"><span>${r.html ?? lb(r.name)}</span><b>${esc(eur(r.v))}</b><i class="${r.v > 0 ? 'in' : ''}" style="width:${(Math.abs(r.v) / max * 100).toFixed(1)}%"></i></button></li>`).join('')}</ul>`; };
const table = (head, rows, cls = '') => `<div class="scroll ${cls}"><table><thead><tr>${head.map(h => `<th${h[1] ? ' class="n"' : ''}>${esc(h[0])}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const td = (v, n) => `<td${n ? ' class="n"' : ''}>${v}</td>`;
const none = () => `<p class="empty">${T.missing}</p>`;
const picker = () => `<div class="picker"><button type="button" data-act="step" data-v="-1" aria-label="${T.prev}" ${st.iso === M.months[0].iso ? 'disabled' : ''}>${arrow(1)}</button>
<label><span class="vh">${T.pick}</span><select id="mpick" data-act="mpick">${M.months.toReversed().map(m => `<option value="${m.iso}" ${m.iso === st.iso ? 'selected' : ''}>${esc(cap(mLong(m.iso)))}${m.iso > M.last ? ` (${T.inprog})` : ''}</option>`).join('')}</select></label>
<button type="button" data-act="step" data-v="1" aria-label="${T.next}" ${st.iso === M.months.at(-1).iso ? 'disabled' : ''}>${arrow(0)}</button></div>`;
const arrow = l => `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${l ? 'M11 3 5 9l6 6' : 'm7 3 6 6-6 6'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const xs = isos => ({ labels: isos.map(mShort), tips: isos.map(i => cap(mLong(i))), sel: isos.indexOf(st.iso), onPick: i => go(isos[i], 'month') });
const C = i => `var(--c${i})`;
const GROUPS = ['fixed', 'food', 'transport', 'rest'];

/* ---------- vues ---------- */
const view = {
  overview() {
    const m = M.byIso[st.iso], h = M.hist.find(x => x.iso === st.iso), w = M.wealth.find(x => x.iso === st.iso);
    const bad = w && flagOf('invest', st.iso, 'value'), title = w ? T.wealthIn(eur0(w.total), mLong(st.iso)) : T.monthIn(eur0(m.saved), mLong(st.iso));
    const last12 = M.months.filter(x => x.iso <= M.last && x.iso > addM(M.last, -12)), ws = cut(M.wealth), ms = cut(M.months.filter(x => x.iso <= M.last));
    const wChart = () => fig(T.wealth, { ...xs(ws.map(x => x.iso)), stack: true, h: st.ver === 'a' ? 340 : 240, series: [{ name: T.savingsAcc, color: C(1), kind: 'bar', v: ws.map(x => x.savings) }, { name: T.investments, color: C(2), kind: 'bar', v: ws.map(x => x.invested) }] }, T.wealthNote(M.offset ? eur0(M.offset) : ''));
    const sChart = () => fig(T.spendBy, { ...xs(ms.map(x => x.iso)), stack: true, series: GROUPS.map((g, i) => ({ name: T.g[g], color: C(i + 1), kind: 'bar', v: ms.map(x => x.groups[g]) })) }, T.whereNote);
    const top = m.tx.filter(t => t.amt < 0 && t.group !== 'save').sort((a, b) => a.amt - b.amt).slice(0, 6);
    const big = `<section><h3>${T.biggest}</h3>${top.length ? barRows(top.map(t => ({ k: t.key, html: `${lb(t.label)} <small>${t.day} ${esc(mShort(t.iso))}</small>`, v: t.amt })), 'cat') : `<p class="empty">${T.nothing}</p>`}<p><a href="#month">${T.openMonth}</a></p></section>`;
    if (st.ver === 'a') return `<header class="lead"><h1>${esc(title)}</h1>${badge(bad)}${picker()}</header>
      <div class="two wide">${wChart()}<div>${stats([
        [T.salary, eur(h?.salary), h && T.avg(eur0(M.avgs.salary)), flagOf('summary', st.iso, 'salary')],
        [T.saved, eur(h?.saved), h && T.avg(eur0(M.avgs.saved)), flagOf('summary', st.iso, 'saved')],
        [T.food, eur(h?.food), h && T.avg(eur0(M.avgs.food)), flagOf('summary', st.iso, 'food')],
        [T.transport, eur(h?.transport), h && T.avg(eur0(M.avgs.transport)), flagOf('summary', st.iso, 'transport')]])}</div></div>
      <div class="bar">${rangeSeg()}</div><div class="two wide">${sChart()}${big}</div>`;
    if (st.ver === 'c') {
      const parts = [...GROUPS.map((g, i) => [T.g[g], Math.max(m.groups[g], 0), C(i + 1)]), [T.saved, Math.max(m.saved, 0), 'var(--good)']], sum = parts.reduce((a, p) => a + p[1], 0) || 1;
      const same = M.months.filter(q => q.iso.slice(5) === st.iso.slice(5) && q.iso <= M.last).reverse(), max = Math.max(1, ...same.map(q => Math.abs(val(q))));
      return `<header class="lead"><h1>${esc(title)}</h1>${badge(bad)}</header>
        <section class="beam"><h3>${T.whereWent}</h3><div aria-hidden="true">${parts.filter(p => p[1] > 0).map(p => `<i style="flex:${(p[1] / sum).toFixed(4)};background:${p[2]}"></i>`).join('')}</div><ul>${parts.map(p => `<li><i style="background:${p[2]}"></i><span>${esc(p[0])}</span><b>${esc(eur(p[1]))}</b></li>`).join('')}</ul></section>
        <section class="same"><h3>${esc(T.same(cap(dt(st.iso, { month: 'long' }))))}</h3><p class="note">${T[st.heat]}</p><ul>${same.map(q => `<li><button type="button" data-act="iso" data-v="${q.iso}" aria-pressed="${q.iso === st.iso}"><span>${q.iso.slice(0, 4)}</span><i><u style="width:${(Math.abs(val(q)) / max * 100).toFixed(1)}%;background:var(--c${val(q) < 0 ? 2 : 1})"></u></i><b>${esc(eur0(val(q)))}</b></button></li>`).join('')}</ul></section>
        ${big}<div class="bar">${rangeSeg()}</div>${wChart()}${sChart()}`;
    }
    /* version Frise : le mois d'abord, la cascade rentrées -> dépenses -> épargne */
    const base = Math.max(m.income, m.spend + Math.max(m.saved, 0), 1);
    let x = m.income;
    const rest = m.income - m.spend - m.saved;
    const steps = [[T.income, m.income, 0, 'in'], ...GROUPS.map((g, i) => { x -= m.groups[g]; return [T.g[g], -m.groups[g], Math.max(x, 0), 'c' + (i + 1)]; }), [T.saved, m.saved, 0, 'save'], ...(Math.abs(rest) > .01 ? [[T.remain, rest, 0, 'none']] : [])];
    return `<header class="lead"><h1>${esc(title)}</h1>${badge(bad)}</header>
      <div class="two wide"><section class="flow"><h3>${T.whereWent}</h3><ol>${steps.map(([n, v, s, c]) => `<li><span>${esc(n)}</span><div><i class="${c}" style="margin-left:${(Math.min(s, base) / base * 100).toFixed(2)}%;width:${(Math.min(Math.abs(v), base) / base * 100).toFixed(2)}%"></i></div><b>${esc(eur(v))}</b></li>`).join('')}</ol><p class="note">${esc(T.whereNote)}</p></section>${big}</div>
      ${stats([[T.income, eur(m.income), T.avg12(eur0(avg(last12.map(q => q.income))))], [T.spend, eur(m.spend), T.avg12(eur0(avg(last12.map(q => q.spend))))], [T.saved, eur(m.saved), T.avg12(eur0(avg(last12.map(q => q.saved))))], [T.investments, eur(w?.invested), w ? '' : T.noWealth, bad]])}
      <div class="bar">${rangeSeg()}</div><div class="two">${wChart()}${sChart()}</div>`;
  },

  month() {
    const m = M.byIso[st.iso], by = {};
    for (const t of m.tx) if (t.key !== 'salaire') (by[t.key] ??= { k: t.key, name: M.cats.get(t.key).name, v: 0 }).v += t.amt;
    const cats = Object.values(by).sort((a, b) => a.v - b.v);
    let d = 0;
    return `<header class="lead"><h1>${esc(cap(mLong(st.iso)))}</h1>${st.ver === 'a' ? picker() : ''}</header>
      ${stats([[T.income, eur(m.income)], [T.spend, eur(m.spend)], [T.saved, eur(m.saved)]])}
      ${m.tx.length ? `<div class="two"><section><h3>${T.byCat}</h3>${barRows(cats, 'cat')}</section><section><h3>${T.byDay}</h3>${table([[T.day], [T.cat], [T.amt, 1]], m.tx.map(t => { const n = t.day !== d; d = t.day; return `<tr class="${n ? 'new' : ''}" title="${T.cell} ${t.cell}">${td(n ? t.day : '')}${td(`<button type="button" class="lnk" data-act="cat" data-v="${esc(t.key)}">${lb(t.label)}</button>`)}<td class="n ${t.amt > 0 ? 'pos' : ''}">${esc(eur(t.amt))}</td></tr>`; }))}</section></div>` : `<p class="empty">${T.nothing}</p>`}`;
  },

  categories() {
    if (st.cat && M.cats.has(st.cat)) {
      const c = M.cats.get(st.cat), list = M.tx.filter(t => t.key === st.cat).reverse(), ms = cut(M.months.filter(m => m.iso <= M.last || m.tx.length));
      return `<header class="lead"><h1>${lb(c.name)}</h1><button type="button" class="btn" data-act="cat" data-v="">${T.back}</button></header>
        ${stats([[T.total, eur(c.total), T.lines(c.n)], [T.g[c.group], eur(c.total / c.n), T.mean], [T.date, T.since(mShort(c.first), mShort(c.last))]])}
        <div class="bar">${rangeSeg()}</div>${fig(T.perMonth, { ...xs(ms.map(m => m.iso)), series: [{ name: label(c.name, st.lang), color: C(1), kind: 'bar', v: ms.map(m => m.tx.filter(t => t.key === c.key).reduce((a, t) => a + t.amt, 0)) }] })}
        ${txTable(list)}`;
    }
    return `<header class="lead"><h1>${T.v.categories}</h1><label class="field"><span>${T.catFind}</span><input id="catq" type="search" data-act="catq" value="${esc(st.catq)}"></label></header><div class="bar">${rangeSeg()}</div><div id="catlist">${catList()}</div>`;
  },

  search() {
    const years = [...new Set(M.months.map(m => m.iso.slice(0, 4)))].reverse(), q = st.q;
    return `<header class="lead"><h1>${T.v.search}</h1></header><form class="filters" onsubmit="return false">
      <label class="field grow"><span>${T.sFind}</span><input id="q-t" type="search" data-act="q" data-k="t" value="${esc(q.t)}" placeholder="${T.sPh}"></label>
      <label class="field"><span>${T.sGroup}</span><select id="q-g" data-act="q" data-k="g"><option value="">${T.any}</option>${Object.entries(T.g).map(([k, v]) => `<option value="${k}" ${q.g === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <label class="field"><span>${T.sYear}</span><select id="q-y" data-act="q" data-k="y"><option value="">${T.anyY}</option>${years.map(y => `<option ${q.y === y ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
      <label class="field"><span>${T.sMin}</span><input id="q-min" type="number" min="0" inputmode="decimal" data-act="q" data-k="min" value="${esc(q.min)}"></label></form><div id="results" aria-live="polite">${results()}</div>`;
  },

  savings() {
    if (!M.ledger.length) return none();
    const hs = cut(M.hist), isos = cut(Object.keys(M.savingsEnd)), inv = {};
    for (const l of M.ledger) if (l.invested != null) inv[l.iso] = l.invested;
    const lastIso = Object.keys(M.savingsEnd).at(-1), ok = new Set(isos);
    return `<header class="lead"><h1>${T.v.savings}</h1>${rangeSeg()}</header>
      ${stats([[T.balNow(mLong(lastIso)), eur(M.savingsEnd[lastIso])], [T.invested, eur(inv[lastIso]), '', flagOf('ledger')], [T.savMonth, eur(M.hist.at(-1).saved), T.avg(eur0(M.avgs.saved))]])}
      ${fig(T.savCum, { ...xs(isos), h: 300, series: [{ name: T.balance, color: C(1), kind: 'line', v: isos.map(i => M.savingsEnd[i]) }, { name: T.invested, color: C(2), kind: 'line', v: isos.map(i => inv[i] ?? null) }] }, T.savCumN)}
      <div class="two">${fig(T.savMonth, { ...xs(hs.map(h => h.iso)), series: [{ name: T.saved, color: C(1), kind: 'bar', v: hs.map(h => h.saved) }] })}${fig(T.savCumD, { ...xs(hs.map(h => h.iso)), series: [{ name: T.cum, color: C(1), kind: 'area', v: hs.map(h => h.cum) }] }, T.savCumDN)}</div>
      <section><h3>${T.moves}</h3>${table([[T.pick], [T.move], [T.amt, 1], [T.balance, 1], [T.invested, 1]], M.ledger.filter(l => ok.has(l.iso)).toReversed().map(l => `<tr class="${l.month ? 'new' : ''}">${td(esc(mShort(l.iso)))}${td((l.month ? `<b>${T.monthSaved}</b>` : lb(l.label)) + (l.note ? ` <small>${esc(l.note)}</small>` : ''))}<td class="n ${l.amt > 0 ? 'pos' : ''}">${esc(eur(l.amt))}</td>${td(esc(eur(l.total)), 1)}${td(esc(eur(l.invested)), 1)}</tr>`), 'tall')}</section>`;
  },

  invest() {
    if (!M.invest.length) return none();
    const l = M.invest.at(-1), rows = cut(M.invest), isos = rows.map(r => r.iso), A = ['pea', 'av', 'tr', 'btc'], a = M.acc[st.acc] ?? [], ac = cut(a);
    const on = (n, i, f) => M.acc[n].find(x => x.iso === i)?.[f] ?? null;
    return `<header class="lead"><h1>${T.v.invest}</h1>${rangeSeg()}</header>
      ${stats([[T.invNow(mLong(l.iso)), eur(l.value), '', flagOf('invest', l.iso, 'value')], [T.invested, eur(l.invested), '', flagOf('invest', l.iso, 'invested')], [T.invGain, sign(l.gain), '', flagOf('invest', l.iso, 'gain')], [T.interest, eur(M.interest.at(-1)?.total)]])}
      ${fig(T.invTot, { ...xs(isos), h: 300, series: [{ name: T.value, color: C(1), kind: 'area', v: rows.map(r => r.value) }, { name: T.invested, color: C(2), kind: 'line', v: rows.map(r => r.invested) }] })}
      <section><h3>${T.account}</h3>${table([[T.account], [T.invested, 1], [T.value, 1], [T.gain, 1], ['%', 1]], A.filter(n => M.acc[n]?.some(x => x.value != null)).map(n => { const x = M.acc[n].filter(z => z.value != null).at(-1); return `<tr>${td(`${esc(T.acc[n])} <small>${esc(mShort(x.iso))}</small>`)}${td(esc(eur(x.invested)), 1)}${td(esc(eur(x.value)), 1)}<td class="n ${x.gain > 0 ? 'pos' : ''}">${esc(sign(x.gain))}</td>${td(x.invested ? esc(pct(x.gain / x.invested)) : '–', 1)}</tr>`; }))}<p class="note">${esc(T.btcNote)}</p></section>
      <div class="two">${fig(T.invGain, { ...xs(isos), series: [{ name: T.gain, color: C(1), kind: 'bar', v: rows.map(r => r.gain) }] })}${fig(T.invBy, { ...xs(isos), stack: true, series: A.slice(0, 3).map((n, i) => ({ name: T.acc[n], color: C(i + 1), kind: 'bar', v: isos.map(k => on(n, k, 'invested')) })) })}</div>
      <div class="bar">${seg('acc', A.map(n => [n, T.acc[n]]), st.acc, T.account)}</div>
      ${fig(`${T.invAcc} : ${T.acc[st.acc]}`.replace(' :', st.lang === 'en' ? ':' : ' :'), { ...xs(ac.map(x => x.iso)), series: [{ name: T.value, color: C(1), kind: 'line', v: ac.map(x => x.value) }, { name: T.invested, color: C(2), kind: 'line', v: ac.map(x => x.invested) }] })}`;
  },

  salary() {
    const all = M.hist.filter(h => h.salary != null), hs = cut(all), l = all.at(-1), y = {};
    for (const h of all) (y[h.iso.slice(0, 4)] ??= []).push(h.salary);
    return `<header class="lead"><h1>${T.v.salary}</h1>${rangeSeg()}</header>${stats([[T.salNow(mLong(l.iso)), eur(l.salary)], [T.mean, eur(M.avgs.salary), '', flagOf('average', null, 'salary')]])}
      ${fig(T.salT, { ...xs(hs.map(h => h.iso)), h: 320, series: [{ name: T.salary, color: C(1), kind: 'area', v: hs.map(h => h.salary) }] })}
      <section><h3>${T.salY}</h3>${table([[T.year], [T.monthsN, 1], [T.mean, 1], [T.total, 1]], Object.entries(y).reverse().map(([k, v]) => `<tr>${td(k)}${td(v.length, 1)}${td(esc(eur(avg(v))), 1)}${td(esc(eur(avg(v) * v.length)), 1)}</tr>`))}</section>`;
  },

  budget() {
    const b = M.budget;
    if (!b.income.length && !b.charges.length) return none();
    const last = M.months.filter(m => m.iso <= M.last).slice(-12);
    const real = name => { const keys = budgetKeys(name), t = last.flatMap(m => m.tx).filter(t => keys.includes(norm(t.key))); return t.length ? t.reduce((a, x) => a + x.amt, 0) / last.length : null; };
    const block = (title, rows, inc, foot) => `<section><h3>${title}</h3>${table([[T.cat], [T.plan, 1], [T.real, 1], [T.diff, 1]], [...rows.map(r => { const v = real(r.label), a = v == null ? null : inc ? v : -v; return `<tr>${td(lb(r.label))}${td(esc(eur(r.amt)), 1)}${td(a == null ? `<small>${T.noMatch}</small>` : esc(eur(a)), 1)}${td(a == null ? '–' : esc(sign(a - r.amt)), 1)}</tr>`; }), ...(foot == null ? [] : [`<tr class="foot">${td(T.bTotal)}${td(esc(eur(foot)), 1)}<td></td><td></td></tr>`])])}</section>`;
    return `<header class="lead"><h1>${T.v.budget}</h1></header><p class="intro">${T.budP}</p>${stats([[T.bIncome, eur(b.totals.income)], [T.bCharges, eur(b.totals.charges)], [T.bResult, eur(b.totals.result)], [T.bLeft, eur(b.totals.left)]])}
      <div class="two">${block(T.bCharges, b.charges, 0, b.totals.charges)}<div>${block(T.bIncome, b.income, 1, b.totals.income)}${block(T.bFun, b.fun, 0)}</div></div>`;
  },

  loans() {
    if (!M.loans.length) return none();
    return `<header class="lead"><h1>${T.v.loans}</h1></header>${M.loans.map(l => `<section><h3>${lb(l.name)}</h3>${stats([[T.amt, eur(l.amt)], [T.lRate, l.rate == null ? '–' : pct(l.rate)], [T.lDone, label(l.done ?? '–', st.lang)], [T.lPay, l.pay ?? '–'], [T.lDate, mLong(l.date)], [T.lFirst, mLong(l.first)], [T.lLast, mLong(l.last)]])}</section>`).join('')}`;
  },

  backup() {
    if (!M.backup.length) return none();
    const f = ['saved', 'cum', 'transport', 'food', 'other', 'salary'], names = [T.saved, T.cum, T.transport, T.food, T.other, T.salary];
    return `<header class="lead"><h1>${T.v.backup}</h1></header><p class="intro">${T.bkP}</p>${table([[T.pick], ...names.map(n => [n, 1]), [T.bkExtra, 1]], M.backup.toReversed().map(b => `<tr>${td(esc(mShort(b.iso)))}${f.map(k => b.diff.includes(k) ? `<td class="n off">${esc(eur(b[k]))}<small>${esc(T.bkNow(eur(M.hist.find(h => h.iso === b.iso)?.[k])))}</small></td>` : td(esc(eur(b[k])), 1)).join('')}${td(esc(eur(b.extra)), 1)}</tr>`), 'tall')}`;
  },

  checks() {
    const by = Object.groupBy(M.checks, c => c.type), order = Object.keys(T.ckT).filter(k => by[k]);
    if (!order.length) return `<header class="lead"><h1>${T.v.checks}</h1></header><p class="empty">${T.ck0}</p>`;
    const what = c => c.type === 'label' ? `${esc(T.maybe(c.a, c.b))} <small>${esc(T.lines(c.n))}</small>` : c.type === 'template' ? esc(c.list) : c.type === 'ledger' ? `${esc(c.a)} <small>${esc(mShort(c.iso))}</small>` : [c.name ? lb(cap(c.name)) : '', c.field ? T.f[c.field] : '', c.type === 'wealth' ? T.wealth : '', c.iso ? `<small>${esc(mLong(c.iso))}</small>` : ''].filter(Boolean).join(' ');
    return `<header class="lead"><h1>${T.v.checks}</h1></header><p class="intro">${T.ckP}</p>${order.map(k => `<section><h3>${T.ckT[k]}</h3><p class="note">${esc(T.ckH[k])}</p>${table(k === 'label' ? [[T.cat], [T.where], [T.amt, 1]] : k === 'template' ? [[T.pick], [T.where]] : [[''], [T.where], [T.shown, 1], [T.exp, 1]], by[k].map(c => `<tr>${td(what(c))}${td(`${esc(c.sheet)}, ${esc(c.cell)}${c.formula ? `<small class="fx">=${esc(c.formula)}</small>` : ''}`)}${k === 'label' ? td(esc(eur(c.amt)), 1) : k === 'template' ? '' : td(esc(eur(c.shown)), 1) + td(`<b>${esc(eur(c.expected))}</b>`, 1)}</tr>`))}</section>`).join('')}`;
  },
};

const txTable = list => { const n = 200; return `${list.length > n ? `<p class="note">${T.sMore(n)}</p>` : ''}${table([[T.date], [T.cat], [T.amt, 1]], list.slice(0, n).map(t => `<tr title="${T.cell} ${t.cell}">${td(`<button type="button" class="lnk" data-act="month" data-v="${t.iso}">${t.day} ${esc(mShort(t.iso))}</button>`)}${td(lb(t.label))}<td class="n ${t.amt > 0 ? 'pos' : ''}">${esc(eur(t.amt))}</td></tr>`))}`; };
function catList() {
  const from = cut(M.months)[0].iso, by = {}, q = norm(st.catq);
  for (const t of M.tx) if (t.iso >= from) { const c = by[t.key] ??= { k: t.key, name: M.cats.get(t.key).name, v: 0, n: 0 }; c.v += t.amt; c.n++; }
  const rows = Object.values(by).filter(c => !q || norm(c.name).includes(q) || norm(label(c.name, st.lang)).includes(q)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  return rows.length ? `<p class="note">${T.catCount(rows.length)}</p><div class="cols">${barRows(rows.map(c => ({ ...c, html: `${lb(c.name)} <small>${esc(T.lines(c.n))}</small>` })), 'cat')}</div>` : `<p class="empty">${T.noCat}</p>`;
}
function results() {
  const { t, g, y, min } = st.q, q = norm(t);
  const r = M.tx.filter(x => (!q || norm(x.label).includes(q) || norm(label(x.label, st.lang)).includes(q)) && (!g || x.group === g) && (!y || x.iso.startsWith(y)) && (!min || Math.abs(x.amt) >= +min)).reverse();
  return r.length ? `<p class="sum">${esc(T.sRes(r.length, eur(r.reduce((a, x) => a + x.amt, 0))))}</p>${txTable(r)}` : `<p class="empty">${T.sNone}</p>`;
}

const tools = makeTools({ st, esc, eur, eur0, pct, mLong, mShort, cap, lb, seg, stats, fig, table, td, C, none, $, loc, calm, name: s => label(s, st.lang), get T() { return T; }, get M() { return M; }, get V() { return V; }, get vState() { return vState; },
  rerender: () => { const y = scrollY; render(); scrollTo(0, y); }, redraw: (box, f) => { clearCharts(); specs = []; box.innerHTML = f(); mount(box); } });
Object.assign(view, tools.view);

/* ---------- habillage ---------- */
function shell() {
  T = TXT[st.lang];
  document.documentElement.lang = st.lang;
  document.body.className = 'v-' + st.ver;
  const nav = `<nav id="nav" aria-label="${T.sections}"></nav>`;
  app.innerHTML = `<a class="skip" href="#main" data-act="skip">${T.skip}</a><header class="top"><strong>${T.title}</strong><div class="sync"><span id="status" role="status"></span><button type="button" class="btn" data-act="sync">${T.sync}</button></div>
    ${seg('ver', [['a', T.lookA], ['b', T.lookB], ['c', T.lookC]], st.ver, T.look)}${seg('lang', [['fr', 'FR'], ['en', 'EN']], st.lang, T.lang)}</header>
    ${M ? (st.ver === 'b' ? `<div class="frise"><div class="fh"><div id="fpick"></div><p>${T.strip}</p></div><div class="strip" id="strip"></div></div>` : '') + `<div class="body ${st.ver === 'c' && st.mini ? 'folded' : ''}">${nav}${st.ver === 'c' ? orbitBox() : ''}<main id="main" tabindex="-1"></main></div>` : `<main id="main" class="gate" tabindex="-1"></main>`}`;
  if (M && st.ver === 'b') {
    const max = Math.max(...M.months.map(m => m.spend));
    $('#strip').innerHTML = M.months.map(m => `<button type="button" data-act="iso" data-v="${m.iso}" aria-label="${esc(cap(mLong(m.iso)))}, ${esc(eur0(m.spend))}" title="${esc(cap(mLong(m.iso)))} : ${esc(eur0(m.spend))}"><i style="height:${Math.max(3, m.spend / max * 100).toFixed(1)}%"></i>${m.iso.endsWith('-01') ? `<span>${m.iso.slice(0, 4)}</span>` : ''}</button>`).join('');
  }
  if (M && st.ver === 'c') { face = ''; drawDial(); stick.disconnect(); stick.observe($('.orbit')); }
  status(); render();
}

/* ---------- roue « Orbite » ---------- */
let playing = 0, shown = 0, count = 0, morph = 0, face = '', cur = [];
/** La colonne reste à l'écran : si elle est plus haute que la fenêtre, elle se cale par le bas. */
const stick = new ResizeObserver(() => { const o = $('.orbit'); if (o) o.style.top = Math.min(0, innerHeight - o.offsetHeight) + 'px'; });
addEventListener('resize', () => { const o = $('.orbit'); if (o) o.style.top = Math.min(0, innerHeight - o.offsetHeight) + 'px'; });
const val = (m, k = st.heat) => k === 'left' ? m.income - m.spend : k === 'free' ? m.spend - m.groups.fixed : m[k];
/** Habitude = moyenne des 12 mois d'avant (rien si moins de 6 mois). */
const usual = (iso, k = st.heat) => { const i = M.months.indexOf(M.byIso[iso]), a = M.months.slice(Math.max(0, i - 12), i); return a.length < 6 ? null : avg(a.map(m => val(m, k))); };
const tone = (v, u, k = st.heat) => u == null || Math.abs(v - u) < Math.max(20, Math.abs(u) * .03) ? 'even' : (v > u) === !['spend', 'free'].includes(k) ? 'good' : 'bad';
const gap = (v, u, k) => u == null ? '' : tone(v, u, k) === 'even' ? T.asUsual : T.gap(eur0(Math.abs(v - u)), v > u);
const short = v => new Intl.NumberFormat(loc(), { notation: 'compact', maximumFractionDigits: 1 }).format(Math.round(v) || 0);
const arrows = d => `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const orbitBox = () => `<aside class="orbit" aria-label="${T.wheel}"><div class="ctl"><button type="button" class="btn fold" data-act="mini" aria-expanded="${!st.mini}" aria-label="${st.mini ? T.unfold : T.fold}" title="${st.mini ? T.unfold : T.fold}">${arrows(st.mini ? 'M8 4l6 6-6 6' : 'M12 4l-6 6 6 6')}<span>${T.foldS}</span></button>
  <div class="yrs"><button type="button" class="btn" data-act="wyear" data-v="-1" aria-label="${T.yPrev}">${arrows('M12 4l-6 6 6 6')}</button><b id="wy"></b><button type="button" class="btn" data-act="wyear" data-v="1" aria-label="${T.yNext}">${arrows('M8 4l6 6-6 6')}</button></div><button type="button" class="btn playb" data-act="play">${T.play}</button></div>
  <div id="dial" tabindex="0" role="slider" aria-label="${T.dial}" aria-valuemin="0" aria-valuemax="${M.months.length - 1}"><div id="rings"></div><div class="core" aria-hidden="true"><span id="cm"></span><b id="cv"></b><small id="cd"></small></div></div>
  <ul class="key"><li><i class="good"></i>${T.kGood}</li><li><i class="bad"></i>${T.kBad}</li><li><i class="even"></i>${T.asUsual}</li><li><i class="was"></i>${T.kWas}</li></ul>
  <div class="under"><div id="fpick"></div></div><ul class="mets" id="mets"></ul></aside>`;
/** Redessine la roue seulement si l'année ou la mesure change ; les pétales glissent alors vers leur nouvelle valeur. */
function drawDial() {
  const y = st.iso.slice(0, 4), key = y + st.heat;
  if (face === key) return;
  const g = gauge(M.months.filter(m => m.iso <= M.last).map(m => val(m))), from = face ? cur : [];
  const cells = Array.from({ length: 12 }, (_, i) => {
    const iso = `${y}-${String(i + 1).padStart(2, '0')}`, m = M.byIso[iso], name = esc(dt(`2024-${i + 1}`, { month: 'short' }));
    if (!m) return { name, txt: '' };
    const v = val(m), u = usual(iso), was = M.byIso[addM(iso, -12)], open = iso > M.last;
    return { iso, v, was: was ? val(was) : null, open, tone: open ? 'even' : tone(v, u), name, txt: esc(short(v)), tip: esc(`${cap(mLong(iso))} : ${eur0(v)}${open ? ` (${T.open})` : u == null ? '' : `, ${gap(v, u)}`}`) };
  });
  face = key; $('#rings').innerHTML = wheel(cells, g); $('#wy').textContent = y;
  const to = cells.map(c => c.v ?? 0), pets = [...document.querySelectorAll('#rings .pet')], t0 = performance.now();
  cur = to; cancelAnimationFrame(morph);
  if (calm() || !pets.length) return;
  const start = to.map((v, i) => from[i] ?? 0), draw = k => pets.forEach(p => { const i = +p.dataset.i; p.setAttribute('d', petal(i, start[i] + (to[i] - start[i]) * k, g)); });
  const tick = t => { const k = Math.min(1, Math.max(0, (t - t0) / 340)); draw(1 - (1 - k) ** 3); if (k < 1 && pets[0].isConnected) morph = requestAnimationFrame(tick); };
  morph = requestAnimationFrame(tick);
}
function core(iso, slide) {
  const m = M.byIso[iso], v = val(m);
  $('#cm').textContent = st.mini ? cap(mShort(iso)) : cap(mLong(iso));
  $('#cd').textContent = iso > M.last ? T.open : gap(v, usual(iso)) || T[st.heat];
  cancelAnimationFrame(count);
  const from = shown, t0 = performance.now(), el = $('#cv'), set = x => { shown = x; el.textContent = st.mini ? short(x) : eur0(x); };
  if (!slide || calm()) return set(v);
  const tick = t => { const k = Math.min(1, Math.max(0, (t - t0) / 260)); set(from + (v - from) * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) count = requestAnimationFrame(tick); };
  count = requestAnimationFrame(tick);
}
/** Les grandes mesures du mois ; un clic choisit celle que montre la roue. */
function metrics() {
  const m = M.byIso[st.iso], i = M.months.indexOf(m), run = M.months.slice(Math.max(0, i - 11), i + 1), had = document.activeElement?.closest('#mets button')?.dataset.v;
  $('#mets').innerHTML = METS.map(k => {
    const v = val(m, k), u = usual(st.iso, k), t = st.iso > M.last ? 'even' : tone(v, u, k), top = Math.max(1, ...run.map(q => Math.abs(val(q, k))));
    return `<li><button type="button" data-act="heat" data-v="${k}" aria-pressed="${k === st.heat}" title="${esc(T.met[k])}"><span class="mk">${T[k]}</span><b>${esc(eur0(v))}</b><b class="sm">${esc(short(v))}</b><small class="${t}">${esc(st.iso > M.last ? T.open : gap(v, u, k))}</small><span class="spark" aria-hidden="true">${run.map(q => { const w = val(q, k); return `<i class="${w < 0 ? 'neg' : ''} ${q === m ? 'on' : ''}" style="height:${Math.max(4, Math.abs(w) / top * 100).toFixed(0)}%"></i>`; }).join('')}</span></button></li>`;
  }).join('');
  if (had) $(`#mets [data-v=${had}]`)?.focus({ preventScroll: true });
}
function aim() {
  drawDial();
  const d = $('#dial'), m = M.byIso[st.iso], y = +st.iso.slice(0, 4);
  d.setAttribute('aria-valuenow', M.months.indexOf(m)); d.setAttribute('aria-valuetext', `${mLong(st.iso)}, ${T[st.heat]} ${eur0(val(m))}`);
  for (const g of d.querySelectorAll('g[data-v]')) g.classList.toggle('on', g.dataset.v === st.iso);
  $('[data-act=wyear][data-v="-1"]').disabled = y <= +M.months[0].iso.slice(0, 4); $('[data-act=wyear][data-v="1"]').disabled = y >= +M.months.at(-1).iso.slice(0, 4);
  $('#fpick').innerHTML = picker();
  metrics(); core(st.iso, true);
}
/** Même mois, année voisine ; à défaut le mois existant le plus proche. */
const hop = n => { const iso = addM(st.iso, 12 * n), a = M.months[0].iso, z = M.months.at(-1).iso; go(iso < a ? a : iso > z ? z : iso); };
function play(on) {
  clearInterval(playing); playing = 0;
  if (on) {
    const month = st.iso.slice(5), end = M.last;
    go(M.months.find(m => m.iso.endsWith('-' + month)).iso);
    playing = setInterval(() => { if (st.ver !== 'c' || document.hidden || addM(st.iso, 12) > end) return play(false); go(addM(st.iso, 12)); }, 1300);
  }
  const b = $('[data-act=play]'); if (b) b.textContent = on ? T.pause : T.play;
}
function fold() {
  const o = $('.orbit'), a = o.getBoundingClientRect(), y = scrollY;
  st.mini = !st.mini; keep(); shell(); scrollTo(0, y);
  const n = $('.orbit'), b = n.getBoundingClientRect();
  if (!calm()) { n.animate([{ transformOrigin: '0 0', transform: `scale(${(a.width / b.width).toFixed(3)})`, opacity: .3 }, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' }); $('#main').animate([{ transform: `translateX(${a.width - b.width}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
  $('[data-act=mini]').focus({ preventScroll: true });
}

function menu() {
  const n = $('#nav'), on = groupOf(st.view), key = st.ver + st.lang + (st.ver === 'b' ? '' : on), had = n.contains(document.activeElement) && document.activeElement.className;
  const link = v => `<a href="#${v}" class="it">${T.v[v]}${v === 'checks' ? ` <small>${M.checks.length}</small>` : ''}</a>`;
  if (n.dataset.key !== key) {
    n.dataset.key = key;
    n.innerHTML = st.ver === 'b' ? `<div class="items"><i class="ind" aria-hidden="true"></i>${Object.entries(NAV).map(([g, vs]) => `<p>${T.nav[g]}</p>${vs.map(link).join('')}`).join('')}</div>`
      : `<div class="groups">${Object.entries(NAV).map(([g, vs]) => `<a href="#${vs[0]}" class="gr ${g === on ? 'on' : ''}">${T.nav[g]}</a>`).join('')}</div><div class="items"><i class="ind" aria-hidden="true"></i>${NAV[on].map(link).join('')}</div>`;
    if (had) n.querySelector('.gr.on')?.focus({ preventScroll: true });
  }
  for (const a of n.querySelectorAll('.it')) a.hash === '#' + st.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
}
const mount = root => { for (const d of root.querySelectorAll('[data-chart]')) chart(d, { fmt: eur, axis: eur0, words: { table: T.table, month: T.pick }, ...specs[+d.dataset.chart] }); };
function render(dir) {
  const main = $('#main');
  clearCharts(); specs = [];
  if (!M) { main.innerHTML = sync.err ? `<h1>${T.errT}</h1><p>${esc(sync.err)}</p><p><button type="button" class="btn main" data-act="sync">${T.retry}</button></p><p>${T.importP}</p><button type="button" class="btn" data-act="import">${T.importB}</button>` : `<h1>${T.loadT}</h1><p>${T.loadP}</p><div class="load" aria-hidden="true"><i></i></div><p>${T.importP}</p><button type="button" class="btn" data-act="import">${T.importB}</button>`; return; }
  main.innerHTML = view[st.view]();
  mount(main); menu();
  indicator();
  if (st.ver === 'b') {
    $('#fpick').innerHTML = picker();
    for (const b of document.querySelectorAll('#strip button')) { const on = b.dataset.v === st.iso; b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1; if (on) { const s = $('#strip'); s.scrollLeft = b.offsetLeft - s.clientWidth / 2; } }
  }
  if (st.ver === 'c') { $('.body').dataset.view = st.view; aim(); }
  if (dir && !calm() && st.ver !== 'c') main.animate([{ transform: `translateX(${dir * 24}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
}
function indicator() {
  const a = $('#nav [aria-current]'), i = $('#nav .ind');
  if (!a) return;
  i.style.transform = `translate(${a.offsetLeft}px,${a.offsetTop}px)`; i.style.width = a.offsetWidth + 'px'; i.style.height = a.offsetHeight + 'px';
  const n = $('#nav .items');
  if (n.scrollWidth > n.clientWidth) n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2 });
}
addEventListener('resize', () => M && indicator());
document.fonts?.ready.then(() => M && indicator());

function status() {
  const s = $('#status'), hm = d => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  s.textContent = sync.busy ? T.syncing : sync.err && M ? `${sync.err} ${T.keep}` : sync.local ? T.local(sync.local) : sync.at ? [T.synced(hm(sync.at)), sync.modified && T.edited(new Date(sync.modified).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }))].filter(Boolean).join(', ') : '';
  s.classList.toggle('bad', !!sync.err && !sync.busy);
  $('.top [data-act=sync]').disabled = sync.busy;
}
function go(iso, v) {
  if (!M.byIso[iso]) return;
  const dir = Math.sign(M.months.findIndex(m => m.iso === iso) - M.months.findIndex(m => m.iso === st.iso));
  st.iso = iso;
  if (v && v !== st.view) { location.hash = v; return; }
  render(dir);
}
function route() {
  const v = location.hash.slice(1);
  if (playing) play(false);
  if (v === 'main') return;
  st.view = VIEWS.includes(v) ? v : 'overview'; st.trip = null;
  if (M) { render(); scrollTo(0, 0); }
}
addEventListener('hashchange', route);

/* ---------- actions ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('button[data-act],a[data-act],g[data-act]');
  if (!b) return;
  const { act, v } = b.dataset;
  if (act === 'play') return play(!playing);
  if (playing) play(false);
  const again = () => app.querySelector(`[data-act="${act}"][data-v="${CSS.escape(v ?? '')}"]`)?.focus({ preventScroll: true });
  if (tools.click(act, v)) return;
  if (act === 'skip') { e.preventDefault(); $('#main').focus(); }
  if (act === 'ver' || act === 'lang') { st[act] = v; keep(); shell(); again(); }
  if (act === 'heat') { st.heat = v; keep(); const y = scrollY; render(); scrollTo(0, y); }
  if (act === 'mini') fold();
  if (act === 'wyear') { hop(+v); again(); }
  if (act === 'range') { st.range = v; keep(); render(); again(); }
  if (act === 'acc') { st.acc = v; const y = scrollY; render(); scrollTo(0, y); again(); }
  if (act === 'step') { go(addM(st.iso, +v)); again(); }
  if (act === 'iso') { go(v); $('#strip [aria-pressed=true]')?.focus({ preventScroll: true }); }
  if (act === 'month') go(v, 'month');
  if (act === 'cat') { st.cat = v || null; st.view === 'categories' ? (render(), scrollTo(0, 0)) : location.hash = 'categories'; }
  if (act === 'sync') load(true);
  if (act === 'import') fileIn.click();
});
app.addEventListener('click', e => { if (e.target.closest('#nav a[href="#categories"]') && st.cat) { st.cat = null; if (st.view === 'categories') render(); } });
app.addEventListener('click', e => { if (e.target.closest('#nav a[href="#trips"]') && st.trip) { st.trip = null; if (st.view === 'trips') { render(); scrollTo(0, 0); } } });
app.addEventListener('submit', e => { e.preventDefault(); tools.submit(e.target); });
app.addEventListener('change', e => { tools.change(e.target); if (e.target.dataset.act === 'mpick') { go(e.target.value); $('#mpick')?.focus({ preventScroll: true }); } });
app.addEventListener('input', e => {
  const { act, k } = e.target.dataset;
  tools.input(e.target);
  if (act === 'q') { st.q[k] = e.target.value; $('#results').innerHTML = results(); }
  if (act === 'catq') { st.catq = e.target.value; $('#catlist').innerHTML = catList(); }
});
app.addEventListener('keydown', e => { if (e.target.closest('#strip') && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); go(addM(st.iso, e.key === 'ArrowLeft' ? -1 : 1)); $('#strip [aria-pressed=true]')?.focus({ preventScroll: true }); } });

app.addEventListener('keydown', e => {
  if (e.target.id !== 'dial') return;
  const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 12, ArrowDown: -12 }[e.key], iso = e.key === 'Home' ? M.months[0].iso : e.key === 'End' ? M.last : n && addM(st.iso, n);
  if (iso) { e.preventDefault(); if (playing) play(false); go(iso); }
});
app.addEventListener('pointerover', e => { if (st.ver === 'c' && M && e.pointerType === 'mouse' && !playing && e.target.closest('#dial')) core(e.target.closest('g[data-v]')?.dataset.v ?? st.iso); });
app.addEventListener('pointerout', e => { if (e.target.closest('#dial g[data-v]') && !playing) core(st.iso); });

/* ---------- synchronisation ---------- */
async function accept(bytes) {
  const m = build(await readWorkbook(bytes));
  const fresh = !M;
  M = m;
  if (fresh || !M.byIso[st.iso]) st.iso = M.wealth.at(-1)?.iso ?? M.last;
}
/** Cherche dans une réponse de connecteur le classeur en base64 (tout .xlsx commence par "UEsD"). */
function findB64(x, depth = 0) {
  if (typeof x === 'string') { if (/^UEsD/.test(x)) return x; if (x.length > 1000 && x[0] === '{') try { return findB64(JSON.parse(x), depth + 1); } catch { return null; } return null; }
  if (x && typeof x === 'object' && depth < 8) for (const v of Object.values(x)) { const r = findB64(v, depth + 1); if (r) return r; }
  return null;
}
function findKey(x, k, depth = 0) {
  if (typeof x === 'string' && x[0] === '{') try { x = JSON.parse(x); } catch { return null; }
  if (!x || typeof x !== 'object' || depth > 6) return null;
  if (typeof x[k] === 'string') return x[k];
  for (const v of Object.values(x)) { const r = findKey(v, k, depth + 1); if (r) return r; }
  return null;
}
const bytesOf = b => { const s = atob(b.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

/** Second fichier, facultatif : s'il ne répond pas, le reste de l'app marche sans lui. */
let V = null, vState = 'load';
async function loadTravel(mcp) {
  try {
    const b = findB64(await mcp.callTool(DRIVE, 'download_file_content', { fileId: TRAVEL_ID, exportMimeType: XLSX }));
    if (!b) throw { code: 'empty' };
    V = readTravel(await readWorkbook(bytesOf(b))); vState = V.length ? 'ok' : 'fail';
  } catch (e) { console.warn('voyages', e?.code ?? e); vState = V ? 'old' : 'fail'; }
  if (M && ['trips', 'year'].includes(st.view) && !$('#main').contains(document.activeElement?.closest('input'))) { const y = scrollY; render(); scrollTo(0, y); }
}
async function load(force) {
  if (sync.busy) return;
  sync.busy = true; sync.err = null;
  M ? status() : shell();
  let redraw = false, link = null;
  try {
    const mcp = await window.claude?.use?.('mcp');
    if (!mcp) throw { say: 'errNo' };
    link = mcp;
    let modified = null;
    try { modified = findKey(await mcp.callTool(DRIVE, 'get_file_metadata', { fileId: FILE_ID }), 'modifiedTime'); } catch (e) { if (/auth|denied|not_connected|consent/i.test(e?.code ?? '')) throw e; }
    if (!M || sync.local || force || !modified || modified !== sync.modified) {
      const b = findB64(await mcp.callTool(DRIVE, 'download_file_content', { fileId: FILE_ID }));
      if (!b) throw { say: 'errFile' };
      await accept(bytesOf(b)); redraw = true;
    }
    sync.modified = modified; sync.at = new Date(); sync.local = null;
  } catch (e) {
    console.warn('sync', e);
    if (!sync.local) sync.err = e?.say ? T[e.say] : /auth|denied|not_connected|consent/i.test(e?.code ?? '') ? T.errAuth : `${T.errAny}${e?.code ? ` (${e.code})` : ''}`;
  }
  sync.busy = false;
  redraw || !M ? shell() : status();
  if (link && M) loadTravel(link);
}
fileIn.addEventListener('change', async () => {
  const f = fileIn.files[0];
  fileIn.value = '';
  if (!f) return;
  try { await accept(new Uint8Array(await f.arrayBuffer())); sync.local = f.name; sync.err = null; } catch (e) { console.warn('import', e); sync.err = T.errT; }
  shell();
});
// Au retour sur la page, on vérifie si le fichier a changé (au plus toutes les 5 minutes).
document.addEventListener('visibilitychange', () => { if (!document.hidden && M && !sync.local && Date.now() - (sync.at ?? 0) > 3e5) load(false); });

st.view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
load(true);
