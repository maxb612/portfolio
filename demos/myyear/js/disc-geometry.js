(function (app) {
  "use strict";

  // Calculs purs du disque : angle = jour (1er janvier en haut, sens horaire), rayon = heure.
  const TAU = Math.PI * 2;
  const TOP = -Math.PI / 2;
  const INNER_RATIO = 0.26;
  const DAY_MS = 86400000;

  function daysInYear(year) {
    return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS;
  }

  function dayIndex(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    return (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / DAY_MS;
  }

  // Même mois et même jour dans une autre année (29 février -> 28 février).
  function sameDayInYear(iso, year) {
    let monthDay = iso.slice(5);
    if (monthDay === "02-29" && daysInYear(year) === 365) monthDay = "02-28";
    return `${year}-${monthDay}`;
  }

  // Angle canvas (radians) du début du secteur ; index + 0.5 donne le milieu.
  function dayAngle(index, count) {
    return TOP + (index / count) * TAU;
  }

  // Marge extérieure réservée aux mois, aux repères et à l'étoile.
  function layout(size) {
    const center = size / 2;
    const outer = Math.max(0, center - Math.max(40, size * 0.07));
    const inner = outer * INNER_RATIO;
    return { size, center, inner, outer, ring: (outer - inner) / 24 };
  }

  function hitTest(x, y, size, count) {
    const { center, inner, outer, ring } = layout(size);
    const dx = x - center;
    const dy = y - center;
    const radius = Math.hypot(dx, dy);
    if (!ring || radius < inner || radius > outer) return null;
    const turn = (Math.atan2(dx, -dy) + TAU) % TAU;
    return {
      dayIndex: Math.min(count - 1, Math.floor((turn / TAU) * count)),
      hour: Math.min(23, Math.floor((radius - inner) / ring))
    };
  }

  app.discGeometry = {
    TAU, TOP, INNER_RATIO,
    daysInYear, dayIndex, sameDayInYear, dayAngle, layout, hitTest
  };
})(globalThis.MyYear ??= {});
