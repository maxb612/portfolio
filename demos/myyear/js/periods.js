(function (app) {
  "use strict";

  // Périodes de l’onglet Comparaison. Clés : "2026-06-03" (jour), "2026-06" (mois), "2026" (année).
  const LENGTH = { day: 10, month: 7, year: 4 };
  const pad = (value, size = 2) => String(value).padStart(size, "0");

  // Regroupe les jours par période et liste celles qui ont au moins une heure renseignée.
  function index(days) {
    const groups = { day: new Map(), month: new Map(), year: new Map() };
    const available = { day: new Set(), month: new Set(), year: new Set() };
    for (const day of days) {
      const filled = day.hours.some(Boolean);
      for (const mode of Object.keys(LENGTH)) {
        const key = day.date.slice(0, LENGTH[mode]);
        if (!groups[mode].has(key)) groups[mode].set(key, []);
        groups[mode].get(key).push(day);
        if (filled) available[mode].add(key);
      }
    }
    return {
      groups,
      available: Object.fromEntries(Object.entries(available).map(([mode, keys]) => [mode, [...keys].sort()]))
    };
  }

  function daysOf(idx, mode, key) {
    return idx.groups[mode].get(key) || [];
  }

  function shiftDays(key, count) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + count)).toISOString().slice(0, 10);
  }

  function shiftMonths(key, count) {
    const [year, month] = key.split("-").map(Number);
    const total = year * 12 + month - 1 + count;
    return `${pad(Math.floor(total / 12), 4)}-${pad((total % 12) + 1)}`;
  }

  // Même période un an plus tôt (29 février -> 28 février).
  function yearBefore(mode, key) {
    const year = Number(key.slice(0, 4)) - 1;
    if (mode === "day") return app.discGeometry.sameDayInYear(key, year);
    return `${year}${key.slice(4)}`;
  }

  // Raccourcis proposés pour comparer la période à une période antérieure.
  function shortcuts(mode, key) {
    if (mode === "day") {
      return [
        { id: "dayBefore", key: shiftDays(key, -1) },
        { id: "weekBefore", key: shiftDays(key, -7) },
        { id: "yearBefore", key: yearBefore(mode, key) }
      ];
    }
    if (mode === "month") {
      return [
        { id: "monthBefore", key: shiftMonths(key, -1) },
        { id: "yearBefore", key: yearBefore(mode, key) }
      ];
    }
    return [{ id: "previousYear", key: yearBefore(mode, key) }];
  }

  // Période renseignée la plus proche avant (-1) ou après (+1).
  function neighbour(idx, mode, key, direction) {
    const list = idx.available[mode];
    return (direction < 0 ? list.findLast(item => item < key) : list.find(item => item > key)) || null;
  }

  // Au départ : la période récente face à la même un an plus tôt, sinon face à la précédente.
  function defaults(idx, mode, preferred) {
    const list = idx.available[mode];
    // Le dernier mois est souvent en cours : on prend le précédent.
    const recent = mode === "month" ? list.at(-2) || list.at(-1) : list.at(-1);
    const b = list.includes(preferred) ? preferred : recent;
    if (!b) return { a: null, b: null };
    const before = yearBefore(mode, b);
    const a = list.includes(before)
      ? before
      : neighbour(idx, mode, b, -1) || neighbour(idx, mode, b, 1) || b;
    return { a, b };
  }

  app.periods = { index, daysOf, shortcuts, neighbour, defaults };
})(globalThis.MyYear ??= {});
