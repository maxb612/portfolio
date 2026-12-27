(function (app) {
  "use strict";

  // Liens entre activités : que se passe-t-il les jours avec X, et le lendemain ?
  // Chaque jour est comparé à ceux du même trimestre tombant le même jour de la semaine :
  // sinon « travail » ne ferait que refléter la semaine, et « école » les années d’études.
  // Seules les journées complètes (24 h) comptent.
  const DAY = 86400000;
  const FLAGS = ["alcohol", "redMeat"];
  const MIN_DAYS = 30;     // de chaque côté
  const CLEAR = 4;         // écart / marge d’erreur ; élevé, car on teste des centaines de liens
  const MIN_GAP = 0.25;    // 15 minutes
  const PER_LIST = 4;
  const NEVER = 0.1;       // moins de 6 minutes par jour

  const cache = new WeakMap();

  function prepare(days) {
    const { ACTIVITY_CODES } = app.config;
    const full = days.filter(day => day.hours.every(Boolean));
    const position = new Map(full.map((day, index) => [day.date, index]));
    return full.map(day => {
      const time = Date.parse(day.date);
      return {
        day,
        group: `${day.year}-${Math.ceil(day.month / 3)}-${new Date(time).getUTCDay()}`,
        counts: Object.fromEntries(ACTIVITY_CODES.map(code => [code, day.hours.filter(hour => hour === code).length])),
        next: position.get(new Date(time + DAY).toISOString().slice(0, 10))
      };
    });
  }

  // Une activité presque quotidienne n’a pas de « jours sans » : on prend alors les jours où elle dépasse
  // d’une heure sa médiane.
  function buildFactor(id, items) {
    if (FLAGS.includes(id)) {
      return { id, hours: null, test: item => (item.day[id] === "NA" ? null : item.day[id] === "1") };
    }
    const values = items.map(item => item.counts[id]).sort((a, b) => a - b);
    const present = values.filter(Boolean).length / values.length;
    const hours = present > 0.8 ? values[Math.floor(values.length / 2)] + 1 : 1;
    return { id, hours, test: item => item.counts[id] >= hours };
  }

  function sums(values) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return { n: values.length, mean, spread: values.reduce((sum, value) => sum + (value - mean) ** 2, 0) };
  }

  // Moyennes avec et sans, à jours comparables. null s’il y a trop peu de jours.
  function compare(pairs) {
    const groups = new Map();
    for (const { group, on, value } of pairs) {
      if (!groups.has(group)) groups.set(group, { on: [], off: [] });
      groups.get(group)[on ? "on" : "off"].push(value);
    }
    const kept = [...groups.values()]
      .filter(({ on, off }) => on.length > 1 && off.length > 1)
      .map(({ on, off }) => ({ a: sums(on), b: sums(off) }));
    const total = pick => kept.reduce((sum, item) => sum + pick(item), 0);
    const daysWith = total(({ a }) => a.n);
    const daysWithout = total(({ b }) => b.n);
    if (daysWith < MIN_DAYS || daysWithout < MIN_DAYS) return null;

    const weight = ({ a, b }) => (a.n * b.n) / (a.n + b.n);
    const all = total(weight);
    const withX = total(item => weight(item) * item.a.mean) / all;
    const withoutX = total(item => weight(item) * item.b.mean) / all;
    const varianceA = total(({ a }) => a.spread) / total(({ a }) => a.n - 1);
    const varianceB = total(({ b }) => b.spread) / total(({ b }) => b.n - 1);
    const error = Math.sqrt(total(item => weight(item) ** 2 * (varianceA / item.a.n + varianceB / item.b.n))) / all;
    const diff = withX - withoutX;
    return {
      withX, withoutX, diff, daysWith, daysWithout,
      score: error ? diff / error : 0,
      clear: error > 0 && Math.abs(diff / error) >= CLEAR && Math.abs(diff) >= MIN_GAP
    };
  }

  function analyse(days) {
    if (cache.has(days)) return cache.get(days);
    const { ACTIVITY_CODES } = app.config;
    const items = prepare(days);
    const factors = [];
    for (const id of [...ACTIVITY_CODES, ...FLAGS]) {
      const { hours, test } = buildFactor(id, items);
      const known = items.map(item => ({ item, on: test(item) })).filter(({ on }) => on !== null);
      const effects = {};
      for (const when of ["same", "next"]) {
        const rows = when === "same" ? known : known.filter(({ item }) => item.next !== undefined);
        effects[when] = ACTIVITY_CODES.filter(code => code !== id).map(code => ({
          code,
          ...compare(rows.map(({ item, on }) => ({
            group: item.group,
            on,
            value: (when === "same" ? item : items[item.next]).counts[code]
          })))
        }))
          .filter(effect => effect.daysWith && (effect.withX || effect.withoutX))
          .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
      }
      if (effects.same.length) factors.push({ id, hours, effects });
    }
    const result = { days: items.length, factors };
    cache.set(days, result);
    return result;
  }

  // Les liens les plus nets, sans répéter le même déclencheur ni remplir la liste d’une seule activité.
  // Le jour même, seules les hausses comptent : une journée fait 24 h, donc toute activité en réduit d’autres.
  // Deux activités qui ne se croisent jamais (école, puis travail) relèvent de périodes de vie, pas d’un lien.
  function findings(analysis, when) {
    const telling = effect => effect.clear && Math.min(effect.withX, effect.withoutX) >= NEVER
      && (when === "next" || effect.diff > 0);
    const all = analysis.factors
      .flatMap(({ id, hours, effects }) => effects[when].filter(telling).map(effect => ({ id, hours, ...effect })))
      .sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
    const kept = [];
    for (const item of all) {
      if (kept.length === PER_LIST) break;
      const mirror = kept.some(other => other.id === item.code && other.code === item.id);
      if (mirror || kept.some(other => other.id === item.id)) continue;
      if (kept.filter(other => other.code === item.code).length > 1) continue;
      kept.push(item);
    }
    return kept;
  }

  app.links = { analyse, findings, compare };
})(globalThis.MyYear ??= {});
