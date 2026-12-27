(function (app) {
  "use strict";

  function emptyCounts() {
    return Object.fromEntries(app.config.ACTIVITY_CODES.map(code => [code, 0]));
  }

  function codeOrder(code) {
    const index = app.config.ACTIVITY_CODES.indexOf(code);
    return index === -1 ? app.config.ACTIVITY_CODES.length : index;
  }

  function summary(days) {
    const { FULL, PARTIAL } = app.config.STATUS;
    const byActivity = emptyCounts();
    let hours = 0;
    let loggedDays = 0;
    let alcoholChecked = 0;
    let alcoholKnown = 0;
    let meatChecked = 0;
    let meatKnown = 0;

    for (const day of days) {
      for (const code of day.hours) {
        if (!code) continue;
        hours++;
        byActivity[code] = (byActivity[code] || 0) + 1;
      }
      if (day.status === FULL || day.status === PARTIAL) loggedDays++;
      if (day.alcohol === "1") alcoholChecked++;
      if (day.alcohol === "0" || day.alcohol === "1") alcoholKnown++;
      if (day.redMeat === "1") meatChecked++;
      if (day.redMeat === "0" || day.redMeat === "1") meatKnown++;
    }

    return {
      hours,
      days: days.length,
      loggedDays,
      byActivity,
      alcohol: { checked: alcoholChecked, known: alcoholKnown },
      redMeat: { checked: meatChecked, known: meatKnown }
    };
  }

  function ranked(counts) {
    return Object.entries(counts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => (b[1] - a[1]) || (codeOrder(a[0]) - codeOrder(b[0])));
  }

  function byHour(days) {
    const known = new Set(app.config.ACTIVITY_CODES);
    const hourly = Array.from({ length: app.config.HOURS }, emptyCounts);
    for (const day of days) {
      for (let h = 0; h < app.config.HOURS; h++) {
        const code = day.hours[h];
        if (known.has(code)) hourly[h][code]++;
      }
    }
    return hourly;
  }

  function totals(hourly) {
    const result = emptyCounts();
    for (const column of hourly) {
      for (const code of app.config.ACTIVITY_CODES) {
        result[code] += column[code] || 0;
      }
    }
    return result;
  }

  // En cas d’égalité, la Map conserve l’ordre de première apparition dans la journée.
  function dayProfile(day) {
    const counts = new Map();
    let filled = 0;
    for (const code of day.hours) {
      if (!code) continue;
      filled++;
      counts.set(code, (counts.get(code) || 0) + 1);
    }
    let top = null;
    for (const entry of counts) {
      if (!top || entry[1] > top[1]) top = entry;
    }
    return { filled, top };
  }

  // Heures consécutives de même activité regroupées, de start à end (exclu).
  function hourRuns(hours, start = 0, end = app.config.HOURS) {
    const runs = [];
    for (let hour = start; hour < end; hour++) {
      const code = hours[hour] || "";
      const last = runs.at(-1);
      if (last && last.code === code) last.end = hour + 1;
      else runs.push({ code, start: hour, end: hour + 1 });
    }
    return runs;
  }

  // La journée, avec une coupure à midi.
  function dayParts(day) {
    const noon = app.config.HOURS / 2;
    return [
      { part: "morning", start: 0, end: noon },
      { part: "evening", start: noon, end: app.config.HOURS }
    ].map(({ part, start, end }) => ({ part, start, end, runs: hourRuns(day.hours, start, end) }));
  }

  function topHours(hourly, code, limit = 3) {
    return hourly
      .map((column, hour) => ({ hour, count: column[code] || 0 }))
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  // Activités de deux périodes. avg = heures sur 24, calculées sur les seules heures renseignées :
  // une période incomplète reste ainsi comparable à une période complète.
  function compareActivities(first, second) {
    const average = (count, hours) => (hours ? (count / hours) * app.config.HOURS : 0);
    const codes = new Set([...Object.keys(first.byActivity), ...Object.keys(second.byActivity)]);
    return [...codes]
      .map(code => {
        const a = first.byActivity[code] || 0;
        const b = second.byActivity[code] || 0;
        const avgA = average(a, first.hours);
        const avgB = average(b, second.hours);
        return { code, a, b, avgA, avgB, diff: avgB - avgA };
      })
      .filter(item => item.a || item.b)
      .sort((x, y) => Math.max(y.avgA, y.avgB) - Math.max(x.avgA, x.avgB) || codeOrder(x.code) - codeOrder(y.code));
  }

  // Pour chaque heure, part (0 à 1) des jours renseignés consacrée à l’activité ; null sans donnée.
  function shareByHour(days, code) {
    return Array.from({ length: app.config.HOURS }, (_, hour) => {
      const known = days.filter(day => day.hours[hour]);
      return known.length ? known.filter(day => day.hours[hour] === code).length / known.length : null;
    });
  }

  // Heures par jour d’une activité pour chaque groupe (mois, jour de la semaine) ; null sans donnée.
  function averageByGroup(days, code, size, groupOf) {
    const groups = Array.from({ length: size }, () => []);
    for (const day of days) groups[groupOf(day)].push(day);
    return groups.map(group => {
      const { hours, byActivity } = summary(group);
      return hours ? ((byActivity[code] || 0) / hours) * app.config.HOURS : null;
    });
  }

  // Lundi = 0.
  function weekdayIndex(day) {
    return (new Date(`${day.date}T00:00:00Z`).getUTCDay() + 6) % 7;
  }

  // Activité la plus fréquente à chaque heure ("" sans donnée). Pour un seul jour : ses heures.
  function dominantHours(days) {
    return byHour(days).map(counts => ranked(counts)[0]?.[0] || "");
  }

  function groupByYear(days) {
    const groups = new Map();
    for (const day of days) {
      let list = groups.get(day.year);
      if (!list) {
        list = [];
        groups.set(day.year, list);
      }
      list.push(day);
    }
    return groups;
  }

  app.stats = {
    groupByYear, summary, ranked, byHour, totals, dayProfile, hourRuns, dayParts, topHours,
    compareActivities, shareByHour, averageByGroup, weekdayIndex, dominantHours
  };
})(globalThis.MyYear ??= {});
