(function (app) {
  "use strict";

  const MODES = ["day", "month", "year"];
  const SIDES = ["a", "b"];

  let root = null;
  let ctx = null;
  let idx = null;
  let mode = "year";
  let unit = "average";
  let activity = null;     // activité du zoom ; null = celle qui change le plus
  let selection = {};      // { day: { a, b }, month: …, year: … }
  let parts = {};          // conteneurs réutilisés
  let journalDate = null;  // dernier jour repris du Journal

  const el = (...args) => app.dom.el(...args);
  const t = (key, values = {}) =>
    ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);

  /* ---------- Libellés ---------- */

  function periodLabel(key) {
    if (mode === "year") return key;
    const [year, month, day] = key.split("-").map(Number);
    if (mode === "month") return `${ctx.tr.months[month - 1]} ${year}`;
    return new Date(year, month - 1, day)
      .toLocaleDateString(ctx.tr.locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }

  const daysOf = side => app.periods.daysOf(idx, mode, selection[mode][side]);
  const labelOf = side => periodLabel(selection[mode][side]);

  function chip(side) {
    return el("span", { className: `compare-chip is-${side}`, attrs: { "aria-hidden": "true" } });
  }

  function legend(side, withNote = false) {
    const note = withNote && mode === "day" && ctx.notes.get(selection.day[side]);
    return el("span", { className: "compare-legend" }, chip(side), labelOf(side),
      note ? el("span", { className: "compare-legend-note", text: note }) : null);
  }

  /* ---------- Sélecteurs ---------- */

  function buildModes() {
    return el(
      "div",
      { className: "compare-modes", attrs: { role: "group", "aria-label": t("compareMode") } },
      MODES.map(value => el("button", {
        text: t({ day: "modeDay", month: "modeMonth", year: "modeYear" }[value]),
        dataset: { mode: value },
        attrs: { type: "button", "aria-pressed": value === mode ? "true" : "false" }
      }))
    );
  }

  function select(field, side, label, options) {
    return el(
      "select",
      { dataset: { field, side }, attrs: { "aria-label": label } },
      options.map(([value, text]) => el("option", { text, attrs: { value } }))
    );
  }

  function buildFields(side) {
    const years = idx.available.year.map(year => [year, year]);
    if (mode === "year") return [select("year", side, t("pickYear"), years)];
    if (mode === "month") {
      return [
        select("month", side, t("pickMonth"), ctx.tr.months.map((name, i) => [String(i + 1).padStart(2, "0"), name])),
        select("year", side, t("pickYear"), years)
      ];
    }
    return [el("input", {
      dataset: { field: "day", side },
      attrs: { type: "date", "aria-label": t("pickDay"), min: idx.available.day[0], max: idx.available.day.at(-1) }
    })];
  }

  function buildPicker(side) {
    const title = t(side === "a" ? "firstPeriod" : "secondPeriod");
    const step = (direction, key, sign) => el("button", {
      className: "compare-step",
      text: sign,
      title: t(key),
      dataset: { step: direction, side },
      attrs: { type: "button", "aria-label": `${title} : ${t(key)}` }
    });
    return el(
      "div",
      { className: `compare-picker is-${side}`, attrs: { role: "group", "aria-label": title } },
      el("span", { className: "compare-picker-title" }, chip(side), title),
      el(
        "div",
        { className: "compare-picker-fields" },
        step(-1, "previousPeriod", "‹"),
        buildFields(side),
        step(1, "nextPeriod", "›")
      )
    );
  }

  function buildControls() {
    parts.shortcuts = el("div", { className: "compare-shortcuts" });
    parts.controls.replaceChildren(
      buildModes(),
      el(
        "div",
        { className: "compare-pickers" },
        buildPicker("a"),
        el("button", {
          className: "compare-swap",
          text: "⇄",
          title: t("swapPeriods"),
          attrs: { type: "button", "aria-label": t("swapPeriods") }
        }),
        buildPicker("b")
      ),
      parts.shortcuts
    );
  }

  // Met à jour les champs sans les recréer : le focus et la saisie en cours sont conservés.
  function syncControls() {
    const { available } = idx;
    for (const side of SIDES) {
      const key = selection[mode][side];
      for (const field of parts.controls.querySelectorAll(`[data-field][data-side="${side}"]`)) {
        const value = { day: key, month: key.slice(5, 7), year: key.slice(0, 4) }[field.dataset.field];
        if (field.value !== value) field.value = value;
        if (field.dataset.field === "month") {
          for (const option of field.options) {
            option.disabled = !available.month.includes(`${key.slice(0, 4)}-${option.value}`);
          }
        }
      }
      for (const button of parts.controls.querySelectorAll(`[data-step][data-side="${side}"]`)) {
        button.disabled = !app.periods.neighbour(idx, mode, key, Number(button.dataset.step));
      }
    }
    const { a, b } = selection[mode];
    parts.shortcuts.replaceChildren(
      el("span", { text: t("compareTo", { period: labelOf("b") }) }),
      ...app.periods.shortcuts(mode, b).map(item => el("button", {
        text: t(item.id),
        dataset: { shortcut: item.key },
        attrs: {
          type: "button",
          "aria-pressed": item.key === a ? "true" : "false",
          disabled: !available[mode].includes(item.key)
        }
      }))
    );
  }

  /* ---------- Résultats ---------- */

  function section(className, title, help, ...content) {
    return el(
      "section",
      { className: `compare-card ${className}` },
      el("h2", { text: title }),
      help ? el("p", { className: "compare-help", text: help }) : null,
      content
    );
  }

  function changeClass(diff) {
    return diff > 0 ? "is-up" : diff < 0 ? "is-down" : "";
  }

  function renderChanges(rows, profiles) {
    const { duration, durationChange } = app.format;
    const top = rows
      .filter(row => durationChange(row.diff) !== "=")
      .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
      .slice(0, 3);
    const suffix = mode === "day" ? "" : ` ${t("perDay")}`;
    const coverage = SIDES.map(side => el(
      "li",
      null,
      chip(side),
      el("strong", { text: labelOf(side) }),
      ` ${t("coverage", {
        hours: ctx.fmt.number(profiles[side].hours),
        total: ctx.fmt.number(profiles[side].days * app.config.HOURS)
      })}`
    ));
    return section(
      "compare-changes",
      t("biggestChanges"),
      null,
      top.length
        ? el("ul", { className: "compare-tiles" }, top.map(row => el(
          "li",
          { className: "compare-tile", style: { "--activity-tone": ctx.activityColor(row.code) } },
          el("span", { className: "compare-tile-name", text: ctx.tr.activity(row.code) }),
          el("strong", { className: "compare-tile-change", text: `${durationChange(row.diff)}${suffix}` }),
          el("span", { className: "compare-tile-values", text: `${duration(row.avgA)} → ${duration(row.avgB)}` })
        )))
        : el("p", { className: "compare-help", text: t("noChange") }),
      el("ul", { className: "compare-coverage" }, coverage)
    );
  }

  // Deux bandes de 24 heures alignées ; les heures consécutives identiques forment un bloc.
  function renderStrips(hours) {
    const { tr, fmt } = ctx;
    const same = hours.a.map((code, hour) => Boolean(code) && code === hours.b[hour]);
    const strip = side => {
      const runs = app.stats.dayParts({ hours: hours[side] }).flatMap(part => part.runs);
      return el(
        "ol",
        { className: "compare-strip", attrs: { "aria-label": labelOf(side) } },
        runs.map(run => {
          const name = run.code ? tr.activity(run.code) : tr.t("notEntered");
          return el(
            "li",
            {
              className: `${run.code ? "" : "is-blank"}${run.end - run.start === 1 ? " is-hour" : ""}`,
              title: `${fmt.hour(run.start)}h – ${fmt.hour(run.end)}h · ${name}`,
              style: {
                gridColumn: `${run.start + 1} / ${run.end + 1}`,
                ...(run.code && { "--activity-tone": ctx.activityColor(run.code) })
              }
            },
            el("span", { text: name })
          );
        })
      );
    };
    return section(
      "compare-hours",
      t("hourByHour"),
      t(mode === "day" ? "hourByHourDay" : "hourByHourPeriod"),
      el(
        "div",
        { className: "compare-strips-scroll" },
        el(
          "div",
          { className: "compare-strips" },
          el("div", { className: "compare-hour-labels", attrs: { "aria-hidden": "true" } },
            same.map((_, hour) => el("span", { text: fmt.hour(hour) }))),
          legend("a", true),
          strip("a"),
          el("div", { className: "compare-same", attrs: { "aria-hidden": "true" } },
            same.map(match => el("span", { className: match ? "is-same" : "" }))),
          strip("b"),
          legend("b", true)
        )
      ),
      el(
        "p",
        { className: "compare-same-note" },
        el("span", { className: "compare-same-mark", attrs: { "aria-hidden": "true" } }),
        t("sameHours", { count: same.filter(Boolean).length })
      )
    );
  }

  function renderActivities(rows, current) {
    const { duration, durationChange } = app.format;
    const isTotal = mode !== "day" && unit === "total";
    const value = (row, side) => (isTotal || mode === "day" ? row[side] : row[side === "a" ? "avgA" : "avgB"]);
    const text = hours => (isTotal ? `${ctx.fmt.number(hours)} h` : duration(hours));
    const max = Math.max(1 / 60, ...rows.flatMap(row => SIDES.map(side => value(row, side))));
    const tag = mode === "day" ? "div" : "button";

    const list = el("div", { className: "compare-rows" }, rows.map(row => {
      const diff = value(row, "b") - value(row, "a");
      const change = isTotal
        ? diff ? `${diff > 0 ? "+" : "−"}${ctx.fmt.number(Math.abs(diff))} h` : "="
        : durationChange(diff);
      return el(
        tag,
        {
          className: "compare-row",
          dataset: mode === "day" ? null : { activity: row.code },
          attrs: mode === "day" ? null : { type: "button", "aria-pressed": row.code === current ? "true" : "false" }
        },
        el("span", { className: "compare-row-name" },
          el("i", { style: { background: ctx.activityColor(row.code) } }), ctx.tr.activity(row.code)),
        el("span", { className: "compare-row-bars" }, SIDES.map(side => el(
          "span",
          { className: "compare-row-bar" },
          el("span", { className: `compare-bar is-${side}`, style: { width: `${(value(row, side) / max) * 100}%` } }),
          el("span", { className: "compare-row-value", text: text(value(row, side)) })
        ))),
        el("strong", { className: `compare-row-change ${change === "=" ? "" : changeClass(diff)}`, text: change })
      );
    }));

    const units = mode === "day" ? null : el(
      "div",
      { className: "compare-units", attrs: { role: "group", "aria-label": t("unitLabel") } },
      ["average", "total"].map(id => el("button", {
        text: t(id === "average" ? "unitAverage" : "unitTotal"),
        dataset: { unit: id },
        attrs: { type: "button", "aria-pressed": id === unit ? "true" : "false" }
      }))
    );
    const help = mode === "day" ? null : `${t("timeByActivityHelp")} ${t(isTotal ? "totalHelp" : "averageHelp")}`;
    return section(
      "compare-activities",
      t("timeByActivity"),
      help,
      el("div", { className: "compare-rows-head" }, legend("a"), legend("b"), units,
        el("span", { className: "compare-diff-head", text: t("difference") })),
      list
    );
  }

  // Colonnes côte à côte, une paire par heure, mois ou jour de la semaine.
  function renderColumns(title, help, labels, values, format) {
    const max = Math.max(...SIDES.flatMap(side => values[side].map(Number)), 0);
    const describe = (side, i) => {
      const value = values[side][i];
      return `${labelOf(side)} : ${value === null ? ctx.tr.t("notEntered") : format(value)}`;
    };
    return el(
      "div",
      { className: "compare-chart" },
      el("h3", { text: title }),
      el("p", { className: "compare-help", text: help }),
      el("div", { className: "compare-chart-max", text: max ? format(max) : "" }),
      el(
        "ul",
        { className: "compare-columns", style: { "--count": labels.length } },
        labels.map((label, i) => {
          const summary = `${label.full} · ${describe("a", i)} · ${describe("b", i)}`;
          return el(
            "li",
            { title: summary, attrs: { "aria-label": summary } },
            el("div", { className: "compare-column-pair" }, SIDES.map(side => el("span", {
              className: `compare-bar is-${side}${values[side][i] === null ? " is-missing" : ""}`,
              style: { height: `${max && values[side][i] ? (values[side][i] / max) * 100 : 0}%` }
            }))),
            el("span", { className: "compare-column-label", text: label.short })
          );
        })
      )
    );
  }

  function weekdayLabels() {
    // Le 1er janvier 2024 est un lundi.
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(2024, 0, 1 + i);
      const name = style => date.toLocaleDateString(ctx.tr.locale, { weekday: style }).replace(".", "");
      return { short: name("short"), full: name("long") };
    });
  }

  function renderZoom(rows, current, days) {
    const { stats } = app;
    const both = compute => ({ a: compute(days.a), b: compute(days.b) });
    const hours = Array.from({ length: app.config.HOURS }, (_, h) => ({
      short: h % 3 === 0 ? ctx.fmt.hour(h) : "",
      full: `${ctx.fmt.hour(h)}h`
    }));
    const picker = el(
      "select",
      { dataset: { zoom: "" }, attrs: { "aria-label": t("zoomActivity") } },
      rows.map(row => el("option", {
        text: ctx.tr.activity(row.code),
        attrs: { value: row.code, selected: row.code === current }
      }))
    );
    const second = mode === "year"
      ? renderColumns(
        t("zoomByMonth"), t("zoomPerDayHelp"),
        ctx.tr.months.map(name => ({ short: name.slice(0, 1), full: name })),
        both(list => stats.averageByGroup(list, current, 12, day => day.month - 1)),
        app.format.duration
      )
      : renderColumns(
        t("zoomByWeekday"), t("zoomPerDayHelp"), weekdayLabels(),
        both(list => stats.averageByGroup(list, current, 7, stats.weekdayIndex)),
        app.format.duration
      );
    return el(
      "section",
      { className: "compare-card compare-zoom" },
      el("div", { className: "compare-zoom-heading" }, el("h2", { text: t("zoomOn") }), picker),
      el("div", { className: "compare-zoom-legend" }, legend("a"), legend("b")),
      renderColumns(
        t("zoomByHour"), t("zoomByHourHelp"), hours,
        both(list => stats.shareByHour(list, current)),
        share => ctx.fmt.percent(share, 1)
      ),
      second
    );
  }

  function renderHabits(profiles, days) {
    const text = (side, field) => {
      if (mode === "day") {
        const value = days[side][0][field];
        return value === "1" ? ctx.tr.t("yes") : value === "0" ? ctx.tr.t("unchecked") : t("notTracked");
      }
      const { checked, known } = profiles[side][field];
      if (!known) return t("notTracked");
      const fmt = ctx.fmt;
      return `${fmt.percent(checked, known)} · ${t("daysChecked", { checked: fmt.number(checked), known: fmt.number(known) })}`;
    };
    return section(
      "compare-habits",
      t("habits"),
      null,
      ["alcohol", "redMeat"].map(field => el(
        "div",
        { className: "compare-habit" },
        el("h3", { text: ctx.tr.t(field) }),
        SIDES.map(side => el("p", null, legend(side), el("strong", { text: text(side, field) })))
      ))
    );
  }

  function message(text) {
    parts.results.replaceChildren(el("p", { className: "compare-message", text }));
  }

  function renderResults() {
    const { a, b } = selection[mode];
    if (a === b) return message(t("samePeriods"));

    const { stats } = app;
    const days = { a: daysOf("a"), b: daysOf("b") };
    const profiles = { a: stats.summary(days.a), b: stats.summary(days.b) };
    const empty = SIDES.find(side => !profiles[side].hours);
    if (empty) return message(t("periodWithoutData", { period: labelOf(empty) }));

    const rows = stats.compareActivities(profiles.a, profiles.b);
    const biggest = rows.reduce((best, row) => (Math.abs(row.diff) > Math.abs(best.diff) ? row : best));
    const current = rows.some(row => row.code === activity) ? activity : biggest.code;
    const hours = mode === "day"
      ? { a: days.a[0].hours, b: days.b[0].hours }
      : { a: stats.dominantHours(days.a), b: stats.dominantHours(days.b) };
    // Un jour partiel se compare en heures réelles, pas en moyenne ramenée à 24 h.
    const changes = mode === "day"
      ? rows.map(row => ({ ...row, avgA: row.a, avgB: row.b, diff: row.b - row.a }))
      : rows;

    parts.results.replaceChildren(
      renderChanges(changes, profiles),
      renderStrips(hours),
      el(
        "div",
        { className: `compare-grid${mode === "day" ? " is-day" : ""}` },
        renderActivities(rows, current),
        el(
          "div",
          { className: "compare-side" },
          mode === "day" ? null : renderZoom(rows, current, days),
          renderHabits(profiles, days)
        )
      )
    );
  }

  /* ---------- Événements ---------- */

  function choose(side, key) {
    selection[mode][side] = key;
    syncControls();
    renderResults();
  }

  function onChange(event) {
    const field = event.target;
    if ("zoom" in field.dataset) {
      activity = field.value;
      renderResults();
      parts.results.querySelector("[data-zoom]")?.focus({ preventScroll: true });
      return;
    }
    const { side } = field.dataset;
    if (!side) return;
    if (mode !== "month") {
      // Date en cours de saisie ou hors du journal : on attend une valeur valable.
      if (field.value && (mode === "year" || field.validity.valid)) choose(side, field.value);
      return;
    }
    const [year, month] = selection.month[side].split("-");
    const key = field.dataset.field === "year" ? `${field.value}-${month}` : `${year}-${field.value}`;
    // Mois absent de la nouvelle année : on prend un mois renseigné de cette année.
    const sameYear = idx.available.month.filter(item => item.startsWith(key.slice(0, 4)));
    choose(side, sameYear.includes(key) ? key : sameYear.findLast(item => item < key) || sameYear[0]);
  }

  function refocus(selector) {
    root.querySelector(selector)?.focus({ preventScroll: true });
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button) return;
    const { dataset } = button;
    if (dataset.mode) {
      mode = dataset.mode;
      buildControls();
      syncControls();
      renderResults();
      refocus(`[data-mode="${mode}"]`);
    } else if (dataset.step) {
      choose(dataset.side, app.periods.neighbour(idx, mode, selection[mode][dataset.side], Number(dataset.step)));
    } else if (dataset.shortcut) {
      choose("a", dataset.shortcut);
      refocus(`[data-shortcut="${dataset.shortcut}"]`);
    } else if (button.classList.contains("compare-swap")) {
      const { a, b } = selection[mode];
      selection[mode] = { a: b, b: a };
      syncControls();
      renderResults();
    } else if (dataset.unit) {
      unit = dataset.unit;
      renderResults();
      refocus(`[data-unit="${unit}"]`);
    } else if (dataset.activity) {
      activity = dataset.activity;
      renderResults();
      refocus(`[data-activity="${activity}"]`);
    }
  }

  function render(container, next) {
    const newData = !ctx || ctx.days !== next.days;
    ctx = next;
    if (root !== container) {
      root = container;
      parts = { controls: el("div", { className: "compare-card compare-controls" }), results: el("div", { className: "compare-results" }) };
      root.replaceChildren(parts.controls, parts.results);
      root.addEventListener("change", onChange);
      root.addEventListener("click", onClick);
      // Une date refusée (hors du journal) reprend la dernière valeur valable.
      root.addEventListener("focusout", event => {
        if (event.target.type === "date") syncControls();
      });
    }
    if (newData) {
      idx = app.periods.index(ctx.days);
      selection = Object.fromEntries(MODES.map(value => [
        value,
        app.periods.defaults(idx, value)
      ]));
      journalDate = null;
    }
    // Le jour sélectionné dans le Journal devient la deuxième période du mode Jours.
    const { selectedDate } = ctx.state;
    if (selectedDate !== journalDate && idx.available.day.includes(selectedDate)) {
      selection.day = app.periods.defaults(idx, "day", selectedDate);
      journalDate = selectedDate;
    }
    if (!selection[mode].b) return;
    buildControls();
    syncControls();
    renderResults();
  }

  app.views = app.views || {};
  app.views.compare = { render };
})(globalThis.MyYear ??= {});
