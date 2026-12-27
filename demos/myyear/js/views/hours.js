(function (app) {
  "use strict";

  // Une journée tient dans un seul élément : ses 24 heures sont un dégradé à bords nets.
  // Avec un élément par heure, plusieurs années dépassaient 250 000 éléments et la page ralentissait.
  function background(hours) {
    const { HOURS } = app.config;
    const at = hour => `${+((hour / HOURS) * 100).toFixed(3)}%`;
    const stops = app.stats.hourRuns(hours).map(({ code, start, end }) =>
      `${code ? `var(--activity-${code})` : "transparent"} ${at(start)} ${at(end)}`);
    return `linear-gradient(90deg, ${stops.join(", ")})`;
  }

  // Propriétés communes au tableau et à la carte de l’année.
  function props(day, className) {
    const { FUTURE, MISSING_YEAR } = app.config.STATUS;
    const inactive = day.status === FUTURE || day.status === MISSING_YEAR;
    return {
      className: `${className}${inactive ? " is-future" : ""}`,
      style: day.hours.some(Boolean) ? { "--hours": background(day.hours) } : null
    };
  }

  app.views = app.views || {};
  app.views.hours = { background, props };
})(globalThis.MyYear ??= {});
