// Résume les différences d’un jour entre le CSV et le Sheet. Sans DOM.
(function (app) {
  "use strict";

  // Les heures qui se suivent avec le même changement sont regroupées ; end n’est pas comprise.
  function describe({ before, after }) {
    const items = [];
    for (let hour = 0; hour < after.hours.length; hour++) {
      const from = before.hours[hour];
      const to = after.hours[hour];
      if (from === to) continue;
      const last = items.at(-1);
      if (last && last.end === hour && last.from === from && last.to === to) last.end = hour + 1;
      else items.push({ kind: "hours", start: hour, end: hour + 1, from, to });
    }
    for (const kind of ["alcohol", "redMeat"]) {
      if (before[kind] !== after[kind]) items.push({ kind, from: before[kind], to: after[kind] });
    }
    if (after.note !== undefined && (before.note || "") !== after.note) {
      items.push({ kind: "note", from: before.note || "", to: after.note });
    }
    return items;
  }

  // Une heure remplie dans l’app et vide dans le Sheet serait perdue.
  function losesHours({ before, after }) {
    return before.hours.some((code, hour) => code && !after.hours[hour]);
  }

  app.syncChanges = { describe, losesHours };
})(globalThis.MyYear ??= {});
