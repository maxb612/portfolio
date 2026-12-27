// Calculs de la vue « Toutes les années », sans DOM.
(function (app) {
  "use strict";

  const MIN_MONTH_HOURS = 72;
  const FULL_YEAR_DAYS = 330;
  const MIN_BREAK_MONTHS = 3;
  const BREAK_UNITS = 4;

  const cache = new WeakMap();

  const emptyBucket = () => ({ hours: 0, days: 0, byActivity: {} });

  function add(bucket, day) {
    let filled = 0;
    for (const code of day.hours) {
      if (!code) continue;
      filled++;
      bucket.byActivity[code] = (bucket.byActivity[code] || 0) + 1;
    }
    bucket.hours += filled;
    if (filled) bucket.days++;
  }

  // Heures sur 24, calculées sur les seules heures renseignées.
  function averages(bucket, codes) {
    return Object.fromEntries(codes.map(code => [code, ((bucket.byActivity[code] || 0) / bucket.hours) * app.config.HOURS]));
  }

  function compute(days) {
    const total = emptyBucket();
    const byYear = new Map();
    const byMonth = new Map();
    for (const day of days) {
      const serial = day.year * 12 + day.month - 1;
      if (!byMonth.has(serial)) byMonth.set(serial, emptyBucket());
      if (!byYear.has(day.year)) byYear.set(day.year, emptyBucket());
      add(total, day);
      add(byMonth.get(serial), day);
      add(byYear.get(day.year), day);
    }

    // Tri stable : à égalité, l’ordre de ACTIVITY_CODES est conservé.
    const order = app.config.ACTIVITY_CODES
      .filter(code => total.byActivity[code])
      .sort((a, b) => total.byActivity[b] - total.byActivity[a]);

    const recorded = [...byMonth].filter(([, bucket]) => bucket.hours).map(([serial]) => serial);
    const months = [];
    if (recorded.length) {
      for (let serial = Math.min(...recorded); serial <= Math.max(...recorded); serial++) {
        const bucket = byMonth.get(serial) || emptyBucket();
        months.push({
          year: Math.floor(serial / 12),
          month: (serial % 12) + 1,
          hours: bucket.hours,
          avg: bucket.hours >= MIN_MONTH_HOURS ? averages(bucket, order) : null
        });
      }
    }

    const years = [...byYear]
      .filter(([, bucket]) => bucket.hours)
      .sort((a, b) => a[0] - b[0])
      .map(([year, bucket]) => ({
        year,
        days: bucket.days,
        partial: bucket.days < FULL_YEAR_DAYS,
        avg: averages(bucket, order)
      }));

    return { order, months, years };
  }

  function data(days) {
    let result = cache.get(days);
    if (!result) {
      result = compute(days);
      cache.set(days, result);
    }
    return result;
  }

  // Écart entre la première et la dernière année complète ; null s’il n’y en a pas deux.
  function changes({ order, years }) {
    const full = years.filter(year => !year.partial);
    if (full.length < 2) return null;
    const first = full[0];
    const last = full.at(-1);
    const rows = order.map(code => ({
      code,
      first: first.avg[code],
      last: last.avg[code],
      diff: last.avg[code] - first.avg[code]
    }));
    return { first: first.year, last: last.year, rows };
  }

  function biggest(rows, limit = 3) {
    return rows
      .filter(row => Math.round(Math.abs(row.diff) * 60) > 0)
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, limit);
  }

  function defaultActivity(result) {
    const change = changes(result);
    return (change && biggest(change.rows, 1)[0]?.code) || result.order[0] || null;
  }

  // Abscisses en « mois » ; une longue période vide devient une coupure de largeur fixe.
  function layout(months) {
    const items = [];
    let x = 0;
    for (let i = 0; i < months.length;) {
      let end = i;
      while (end < months.length && !months[end].avg) end++;
      if (end - i >= MIN_BREAK_MONTHS) {
        items.push({ type: "break", x, width: BREAK_UNITS, from: months[i], to: months[end - 1] });
        x += BREAK_UNITS;
        i = end;
      } else {
        items.push({ type: "month", x, width: 1, data: months[i] });
        x += 1;
        i++;
      }
    }
    return { items, width: x };
  }

  // Les activités les plus présentes d’un mois, plus celle demandée.
  function monthTop(month, order, extra, limit = 5) {
    if (!month.avg) return [];
    const top = order
      .filter(code => month.avg[code] > 0)
      .sort((a, b) => month.avg[b] - month.avg[a])
      .slice(0, limit);
    if (extra && order.includes(extra) && !top.includes(extra)) top.push(extra);
    return top.map(code => ({ code, value: month.avg[code] }));
  }

  // Années × 12 mois pour une activité, années sans données comprises.
  function grid({ months }, code) {
    const rows = new Map();
    let max = 0;
    for (const item of months) {
      if (!rows.has(item.year)) rows.set(item.year, Array(12).fill(null));
      if (!item.avg) continue;
      const value = item.avg[code] || 0;
      rows.get(item.year)[item.month - 1] = value;
      if (value > max) max = value;
    }
    return { rows: [...rows].map(([year, values]) => ({ year, values })), max };
  }

  app.allYears = { data, changes, biggest, defaultActivity, layout, monthTop, grid };
})(globalThis.MyYear ??= {});
