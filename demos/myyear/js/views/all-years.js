(function (app) {
  "use strict";

  let root = null;
  let ctx = null;
  let data = null;
  let layout = null;
  let isolated = null;  // activité isolée dans la frise
  let activity = null;  // activité de la grille ; null = celle qui change le plus
  let river = {};       // éléments réutilisés du graphique
  let cursor = null;    // mois pointé : index dans river.months
  let observer = null;

  const el = (...args) => app.dom.el(...args);
  const svg = (...args) => app.dom.svg(...args);
  const t = (key, values = {}) =>
    ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);

  const monthName = item => `${ctx.tr.months[item.month - 1]} ${item.year}`;
  const percent = (x, width) => `${(x / width) * 100}%`;
  const swatch = code => el("i", { className: "all-swatch", style: { background: ctx.activityColor(code) }, attrs: { "aria-hidden": "true" } });

  function section(className, title, help, ...content) {
    return el(
      "section",
      { className: `all-card ${className}` },
      el("h2", { text: title }),
      el("p", { className: "all-help", text: help }),
      content
    );
  }

  /* ---------- Frise ---------- */

  function drawRiver() {
    const nodes = [6, 12, 18, 24].map(hour => svg("line", {
      class: "all-gridline", x1: 0, x2: layout.width, y1: 24 - hour, y2: 24 - hour
    }));
    const lone = [];
    let year = null;
    for (const item of layout.items) {
      if (item.type !== "month") continue;
      if (item.data.year !== year) {
        year = item.data.year;
        nodes.push(svg("line", { class: "all-yearline", x1: item.x, x2: item.x, y1: 0, y2: 24 }));
      }
      const { avg } = item.data;
      if (!avg) continue;
      let base = 0;
      for (const code of data.order) {
        const value = avg[code];
        if (!value) continue;
        const rect = (y, className) => svg("rect", {
          x: item.x + 0.05, y, width: 0.9, height: value, class: className,
          style: `fill:${ctx.activityColor(code)}`, "data-code": code
        });
        nodes.push(rect(24 - base - value, isolated ? "is-faded" : null));
        // L’activité isolée est redessinée depuis zéro, par-dessus les autres.
        if (code === isolated) lone.push(rect(24 - value, "is-lone"));
        base += value;
      }
    }
    river.svg.replaceChildren(...nodes, ...lone);
    for (const button of river.legend.children) {
      button.setAttribute("aria-pressed", button.dataset.code === isolated ? "true" : "false");
    }
  }

  function clearCursor() {
    cursor = null;
    river.marker.hidden = true;
    river.tip.hidden = true;
    river.live.textContent = "";
  }

  function showMonth(index, hovered, announce) {
    cursor = index;
    const item = river.months[index];
    const month = item.data;
    const extra = isolated || hovered;
    const rows = app.allYears.monthTop(month, data.order, extra);
    const { duration } = app.format;

    river.tip.replaceChildren(
      el("strong", { text: monthName(month) }),
      rows.length
        ? el("ul", null, rows.map(row => el(
          "li",
          { className: row.code === extra ? "is-hovered" : "" },
          swatch(row.code),
          el("span", { text: ctx.tr.activity(row.code) }),
          el("b", { text: duration(row.value) })
        )))
        : el("p", { text: t("notEntered") })
    );
    river.marker.style.left = percent(item.x + 0.5, layout.width);
    river.marker.hidden = false;
    river.tip.hidden = false;
    const x = ((item.x + 0.5) / layout.width) * river.plot.clientWidth;
    const width = river.tip.offsetWidth;
    const left = x + 12 + width > river.plot.clientWidth ? x - 12 - width : x + 12;
    river.tip.style.left = `${Math.max(0, left)}px`;

    if (announce) {
      const values = rows.map(row => `${ctx.tr.activity(row.code)} ${duration(row.value)}`).join(", ");
      river.live.textContent = `${monthName(month)} : ${values || t("notEntered")}`;
    }
  }

  function onPointer(event) {
    const box = river.plot.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * layout.width;
    const index = river.months.findIndex(item => x >= item.x && x < item.x + 1);
    if (index === -1) return clearCursor();
    showMonth(index, event.target.dataset?.code, false);
  }

  function onKey(event) {
    const last = river.months.length - 1;
    if (event.key === "Escape") return clearCursor();
    const from = cursor ?? last;
    const next = {
      ArrowLeft: Math.max(0, from - 1),
      ArrowRight: Math.min(last, from + 1),
      Home: 0,
      End: last
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showMonth(next, null, true);
  }

  function renderRiver() {
    layout = app.allYears.layout(data.months);
    cursor = null;
    const chart = svg("svg", {
      viewBox: `0 0 ${layout.width} 24`, preserveAspectRatio: "none", "aria-hidden": "true", class: "all-river-svg"
    });
    const marker = el("div", { className: "all-marker", attrs: { hidden: true, "aria-hidden": "true" } });
    const tip = el("div", { className: "all-tip", attrs: { hidden: true, "aria-hidden": "true" } });
    const live = el("p", { className: "all-sr", attrs: { "aria-live": "polite" } });
    const breaks = layout.items.filter(item => item.type === "break").map(item => {
      const label = t("allGap", { from: shortMonth(item.from), to: shortMonth(item.to) });
      return el(
        "div",
        { className: "all-break", title: label, style: { left: percent(item.x, layout.width), width: percent(item.width, layout.width) } },
        el("span", { text: label })
      );
    });
    const plot = el(
      "div",
      { className: "all-plot", attrs: { tabindex: "0", role: "group", "aria-label": t("allRiverChart") } },
      chart, breaks, marker, tip
    );

    const axis = [];
    let year = null;
    for (const item of layout.items) {
      if (item.type !== "month" || item.data.year === year) continue;
      year = item.data.year;
      axis.push(el("span", { text: String(year), style: { left: percent(item.x, layout.width) } }));
    }

    const legend = el(
      "div",
      { className: "all-legend", attrs: { role: "group", "aria-label": t("allLegend") } },
      data.order.map(code => el(
        "button",
        { dataset: { code }, attrs: { type: "button", "aria-pressed": "false" } },
        swatch(code),
        el("span", { text: ctx.tr.activity(code) })
      ))
    );

    river = { svg: chart, plot, marker, tip, live, legend, months: layout.items.filter(item => item.type === "month") };

    plot.addEventListener("pointermove", onPointer);
    plot.addEventListener("pointerdown", onPointer);
    plot.addEventListener("pointerleave", clearCursor);
    plot.addEventListener("keydown", onKey);
    plot.addEventListener("focus", () => {
      if (cursor === null && plot.matches(":focus-visible")) showMonth(river.months.length - 1, null, true);
    });
    plot.addEventListener("blur", clearCursor);
    legend.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      isolated = isolated === button.dataset.code ? null : button.dataset.code;
      clearCursor();
      drawRiver();
    });

    drawRiver();

    return section(
      "all-river",
      t("allRiverTitle"),
      t("allRiverHelp"),
      el(
        "div",
        { className: "all-chart" },
        el("div", { className: "all-yaxis", attrs: { "aria-hidden": "true" } },
          [0, 6, 12, 18, 24].map(hour => el("span", { text: `${hour} h`, style: { bottom: percent(hour, 24) } }))),
        plot,
        el("div", { className: "all-xaxis", attrs: { "aria-hidden": "true" } }, axis)
      ),
      live,
      legend
    );
  }

  function shortMonth(item) {
    return new Date(item.year, item.month - 1, 1).toLocaleDateString(ctx.tr.locale, { month: "short", year: "numeric" });
  }

  /* ---------- Années côte à côte ---------- */

  function renderTiles(change) {
    const { duration, durationChange } = app.format;
    if (!change) return el("p", { className: "all-help", text: t("allNoFull") });
    const top = app.allYears.biggest(change.rows);
    return [
      el("h3", { text: t("allTiles", { first: change.first, last: change.last }) }),
      top.length
        ? el("ul", { className: "all-tiles" }, top.map(row => el(
          "li",
          { style: { "--activity-tone": ctx.activityColor(row.code) } },
          el("span", { text: ctx.tr.activity(row.code) }),
          el("strong", { text: `${durationChange(row.diff)} ${t("perDay")}` }),
          el("span", { className: "all-tile-values", text: `${duration(row.first)} → ${duration(row.last)}` })
        )))
        : el("p", { className: "all-help", text: t("allNoChange") })
    ];
  }

  function renderYears() {
    const { duration, durationChange } = app.format;
    const change = app.allYears.changes(data);
    const max = Math.max(1 / 60, ...data.years.flatMap(year => data.order.map(code => year.avg[code])));
    const partial = year => (year.partial ? "is-partial" : "");

    const head = el("tr", null,
      el("th", { text: t("allActivity"), attrs: { scope: "col" } }),
      data.years.map(year => el("th", { className: partial(year), attrs: { scope: "col" } },
        String(year.year),
        year.partial ? el("span", { className: "all-flag", text: t("allPartial", { days: ctx.fmt.number(year.days) }) }) : null)),
      change ? el("th", { className: "all-change", text: t("allChange", { first: change.first, last: change.last }), attrs: { scope: "col" } }) : null
    );

    const body = data.order.map((code, i) => el("tr", null,
      el("th", { attrs: { scope: "row" } }, swatch(code), ctx.tr.activity(code)),
      data.years.map(year => {
        const value = year.avg[code];
        return el("td", { className: partial(year) },
          el("span", { text: value ? duration(value) : "–" }),
          el("i", { className: "all-bar", style: { width: `${(value / max) * 100}%`, background: ctx.activityColor(code) }, attrs: { "aria-hidden": "true" } }));
      }),
      change ? el("td", { className: "all-change", text: durationChange(change.rows[i].diff) }) : null
    ));

    return section(
      "all-years",
      t("allYearsTitle"),
      t("allYearsHelp"),
      renderTiles(change),
      el("div", { className: "all-scroll", attrs: { tabindex: "0", role: "region", "aria-label": t("allYearsTitle") } },
        el("table", { className: "all-table" }, el("thead", null, head), el("tbody", null, body)))
    );
  }

  /* ---------- Une activité, tous les mois ---------- */

  // Chiffre noir ou blanc selon le fond calculé : à refaire quand le style change.
  function updateContrast() {
    for (const cell of root.querySelectorAll(".all-cell")) {
      cell.classList.toggle("on-dark", app.format.isDark(getComputedStyle(cell).backgroundColor));
    }
  }

  function buildGrid(code) {
    const { duration } = app.format;
    const { rows, max } = app.allYears.grid(data, code);
    const names = ctx.tr.months.map((full, i) => ({
      full,
      short: new Date(2024, i, 1).toLocaleDateString(ctx.tr.locale, { month: "short" }).replace(".", "")
    }));
    const mix = share => `color-mix(in srgb, ${ctx.activityColor(code)} ${Math.round(share * 100)}%, var(--surface))`;

    const table = el("table", { className: "all-grid", attrs: { "aria-label": `${ctx.tr.activity(code)} · ${t("allMonthTitle")}` } },
      el("thead", null, el("tr", null,
        el("td"),
        names.map(name => el("th", { attrs: { scope: "col", "aria-label": name.full } }, name.short)))),
      el("tbody", null, rows.map(row => el("tr", null,
        el("th", { text: String(row.year), attrs: { scope: "row" } }),
        row.values.map((value, i) => {
          const missing = value === null;
          const text = missing ? t("notEntered") : duration(value);
          return el("td", {
            className: missing ? "is-missing" : "all-cell",
            title: `${names[i].full} ${row.year} · ${text}`,
            style: missing ? null : { background: mix(max ? value / max : 0) }
          }, el("span", { text }));
        })))));

    return [
      el("div", { className: "all-grid-wrap" }, table),
      el("div", { className: "all-scale" },
        el("span", { text: duration(0) }),
        [0, 0.25, 0.5, 0.75, 1].map(share => el("i", { style: { background: mix(share) }, attrs: { "aria-hidden": "true" } })),
        el("span", { text: duration(max) }),
        el("i", { className: "is-missing", attrs: { "aria-hidden": "true" } }),
        el("span", { text: t("notEntered") }))
    ];
  }

  function renderMonths() {
    const current = data.order.includes(activity) ? activity : app.allYears.defaultActivity(data);
    const result = el("div", null, buildGrid(current));
    const picker = el(
      "select",
      { attrs: { "aria-label": t("zoomActivity") } },
      data.order.map(code => el("option", { text: ctx.tr.activity(code), attrs: { value: code, selected: code === current } }))
    );
    picker.addEventListener("change", () => {
      activity = picker.value;
      result.replaceChildren(...buildGrid(activity));
      updateContrast();
    });
    return section("all-months", t("allMonthTitle"), t("allMonthHelp"), picker, result);
  }

  function render(container, next) {
    root = container;
    ctx = next;
    data = app.allYears.data(ctx.days);
    root.classList.add("all-view");
    if (!data.months.length) {
      root.replaceChildren(el("p", { className: "all-help", text: t("allEmpty") }));
      return;
    }
    if (!data.order.includes(isolated)) isolated = null;
    root.replaceChildren(renderRiver(), renderYears(), renderMonths());
    updateContrast();
    if (!observer) {
      observer = new MutationObserver(updateContrast);
      observer.observe(document.body, { attributes: true, attributeFilter: ["data-theme"] });
    }
  }

  app.views = app.views || {};
  app.views.allYears = { render };
})(globalThis.MyYear ??= {});
