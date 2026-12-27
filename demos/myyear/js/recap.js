(function (app) {
  "use strict";

  const OTHER = "OTHER";
  const TOP_COUNT = 6;
  const RISE_MIN_DAYS = 200;
  const MONTH_MIN_DAYS = 20;
  const RISE_MIN = 0.25; // heures par jour : sous 15 min, la hausse ne raconte rien
  const FULL_YEAR_DAYS = 330;
  const DAY_MS = 86400000;

  const perDay = (count, hours) => (hours ? (count / hours) * app.config.HOURS : 0);
  const isLogged = day => day.hours.some(Boolean);
  const recorded = days => days.filter(isLogged);

  function yearsWithData(days) {
    return [...new Set(recorded(days).map(day => day.year))].sort((a, b) => a - b);
  }

  // Les activités au-delà des six premières rejoignent « Autre » : chaque couleur de l'image a ainsi sa barre.
  function activitiesOf(counts, hidden, total) {
    const visible = app.stats.ranked(counts).filter(([code]) => !hidden.has(code)).slice(0, TOP_COUNT);
    const shown = new Set(visible.map(([code]) => code));
    const list = visible.map(([code, hours]) => ({ code, hours, perDay: perDay(hours, total) }));
    const rest = total - visible.reduce((sum, [, hours]) => sum + hours, 0);
    if (rest > 0) list.push({ code: OTHER, hours: rest, perDay: perDay(rest, total) });
    return { list, shown };
  }

  // Plus forte hausse d'une activité visible par rapport à l'année notée précédente.
  function riseFact(current, previous, hidden) {
    if (!previous || current.loggedDays < RISE_MIN_DAYS || previous.summary.loggedDays < RISE_MIN_DAYS) return null;
    let best = null;
    for (const [code, count] of app.stats.ranked(current.byActivity)) {
      if (hidden.has(code)) continue;
      const delta = perDay(count, current.hours) - perDay(previous.summary.byActivity[code] || 0, previous.summary.hours);
      if (delta >= RISE_MIN && (!best || delta > best.delta)) best = { type: "rise", code, delta, previousYear: previous.year };
    }
    return best;
  }

  // Le mois qui dépasse le plus la moyenne annuelle d'une activité visible.
  function monthFact(days, summary, hidden, excluded) {
    const months = Array.from({ length: 12 }, () => []);
    for (const day of days) months[day.month - 1].push(day);
    const stats = months
      .map((list, index) => ({ month: index + 1, ...app.stats.summary(list) }))
      .filter(item => item.loggedDays >= MONTH_MIN_DAYS);
    if (stats.length < 2) return null;

    let best = null;
    for (const [code, count] of app.stats.ranked(summary.byActivity)) {
      if (hidden.has(code) || code === excluded) continue;
      const average = perDay(count, summary.hours);
      for (const item of stats) {
        const value = perDay(item.byActivity[code] || 0, item.hours);
        const gap = value - average;
        if (gap > 0 && (!best || gap > best.gap)) best = { type: "month", code, month: item.month, perDay: value, gap };
      }
    }
    return best;
  }

  // Une activité visible en jours de 24 h : le sommeil, sinon la plus présente.
  function totalFact(byActivity, hidden) {
    const visible = app.stats.ranked(byActivity).filter(([code]) => !hidden.has(code));
    const [code, hours] = visible.find(item => item[0] === "SL") || visible[0] || [];
    return hours >= app.config.HOURS * 2 ? { type: "total", code, days: Math.round(hours / app.config.HOURS) } : null;
  }

  // Plus longue suite de jours calendaires remplis sur les 24 heures.
  function streakFact(days) {
    let best = 0;
    let length = 0;
    let previous = null;
    for (const day of days) {
      const time = Date.parse(`${day.date}T00:00:00Z`);
      if (day.hours.every(Boolean)) {
        length = previous !== null && time - previous === DAY_MS ? length + 1 : 1;
        previous = time;
        best = Math.max(best, length);
      } else {
        previous = null;
        length = 0;
      }
    }
    return best >= 2 ? { type: "streak", days: best } : null;
  }

  function build(days, year, hiddenCodes) {
    const hidden = new Set(hiddenCodes);
    const byDate = (a, b) => a.date.localeCompare(b.date);
    const list = days.filter(day => day.year === year).sort(byDate);
    const summary = app.stats.summary(list);
    const loggedList = recorded(list);
    const loggedDays = loggedList.length;
    const lastDate = loggedList.at(-1)?.date ?? null;
    const { list: activities, shown } = activitiesOf(summary.byActivity, hidden, summary.hours);

    const previousYear = yearsWithData(days).filter(value => value < year).at(-1);
    const previous = previousYear === undefined ? null
      : { year: previousYear, summary: app.stats.summary(days.filter(day => day.year === previousYear)) };
    const rise = riseFact({ ...summary, loggedDays }, previous, hidden);

    return {
      year,
      hours: summary.hours,
      loggedDays,
      lastDate,
      partial: !lastDate || lastDate < `${year}-12-31` || loggedDays < FULL_YEAR_DAYS,
      activities,
      dates: list.map(day => day.date),
      cells: list.map(day => day.hours.map(code => (!code ? "" : shown.has(code) ? code : OTHER))),
      facts: [totalFact(summary.byActivity, hidden), rise, monthFact(list, summary, hidden, rise?.code), streakFact(list)].filter(Boolean)
    };
  }

  app.recap = { OTHER, build, yearsWithData };
})(globalThis.MyYear ??= {});
