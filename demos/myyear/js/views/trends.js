(function (app) {
  "use strict";

  function renderModule(className, kickerKey, titleKey, descriptionKey, content, tr) {
    const { el } = app.dom;
    return el(
      "section",
      { className: `trend-module ${className}` },
      el(
        "div",
        { className: "trend-module-heading" },
        el(
          "div",
          null,
          el("span", { className: "trend-kicker", text: tr.t(kickerKey) }),
          el("h3", { text: tr.t(titleKey) }),
          el("p", { className: "trend-description", text: tr.t(descriptionKey) })
        )
      ),
      content
    );
  }

  function renderTypicalDay(hourly, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const cells = el("div", { className: "typical-day" });

    hourly.forEach((counts, index) => {
      const top = app.stats.ranked(counts)[0];
      const [code, count] = top || [];
      const hourText = fmt.hour(index);
      const hourTotal = top ? Object.values(counts).reduce((sum, n) => sum + n, 0) : 0;
      const title = code
        ? `${hourText}h · ${tr.activity(code)} · ${fmt.percent(count, hourTotal)}`
        : `${hourText}h · ${tr.t("notEntered")}`;

      cells.append(
        el(
          "div",
          {
            className: `typical-slot${code ? "" : " is-empty"}`,
            title,
            attrs: { "aria-label": title }
          },
          el("span", { className: "typical-hour", text: hourText }),
          el("span", {
            className: "typical-swatch",
            style: code ? { background: ctx.activityColor(code) } : null
          }),
          el("span", { className: "typical-code", text: code ? tr.activity(code) : "—" })
        )
      );
    });

    return el("div", { className: "typical-scroll" }, cells);
  }

  function renderHourlyDistribution(rows, hourly, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const { ACTIVITY_CODES, HOURS } = app.config;

    // Exactement 24 étiquettes alignées sur les 24 colonnes (sans span vide en tête).
    const labels = el("div", { className: "aligned-hour-labels" });
    for (let h = 0; h < HOURS; h++) {
      labels.append(el("span", { text: fmt.hour(h) }));
    }

    const bars = el("div", {
      className: "stacked-hour-chart",
      attrs: { role: "img", "aria-label": tr.t("distributionTitle") }
    });
    hourly.forEach((counts, h) => {
      const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
      const column = el("div", {
        className: "stacked-hour-column",
        title: `${fmt.hour(h)}h · ${fmt.number(total)} ${tr.t("hoursUnit")}`
      });
      for (const code of ACTIVITY_CODES) {
        const count = counts[code];
        if (!count) continue;
        column.append(
          el("span", {
            title: `${tr.activity(code)} · ${fmt.percent(count, total)}`,
            style: {
              height: `${(count / Math.max(1, total)) * 100}%`,
              background: ctx.activityColor(code)
            }
          })
        );
      }
      bars.append(column);
    });

    return el("div", { className: "hourly-visual-pair" }, labels, bars, app.views.mosaic.create(rows, ctx));
  }

  function renderYearDistribution(totals, totalHours, ctx) {
    const { el, svg } = app.dom;
    const { tr, fmt } = ctx;
    const rankedList = app.stats.ranked(totals);
    const circumference = 2 * Math.PI * 70;
    let offset = 0;

    const donut = svg("svg", {
      viewBox: "0 0 200 200",
      role: "img",
      "aria-label": tr.t("activityBreakdown"),
      class: "donut-svg"
    });
    const legend = el("div", { className: "year-distribution-legend" });

    for (const [code, count] of rankedList) {
      const length = (count / totalHours) * circumference;
      const circle = svg(
        "circle",
        {
          cx: 100,
          cy: 100,
          r: 70,
          fill: "none",
          stroke: ctx.activityColor(code),
          "stroke-width": 30,
          "stroke-dasharray": `${length} ${circumference - length}`,
          "stroke-dashoffset": String(-offset),
          transform: "rotate(-90 100 100)"
        },
        svg("title", null, `${tr.activity(code)} · ${fmt.number(count)} ${tr.t("hoursUnit")} · ${fmt.percent(count, totalHours)}`)
      );
      donut.append(circle);
      offset += length;

      legend.append(
        el(
          "div",
          { className: "year-distribution-row" },
          el("span", { className: "activity-legend-swatch", style: { background: ctx.activityColor(code) } }),
          el("span", { className: "activity-legend-name", text: tr.activity(code) }),
          el("span", { className: "activity-legend-value", text: fmt.percent(count, totalHours) })
        )
      );
    }

    donut.append(
      svg("text", { x: 100, y: 96, "text-anchor": "middle", class: "donut-total" }, fmt.number(totalHours)),
      svg("text", { x: 100, y: 116, "text-anchor": "middle", class: "donut-unit" }, tr.t("hoursUnit"))
    );

    const insights = el(
      "aside",
      { className: "distribution-insights" },
      el("strong", { text: tr.t("yearHighlights") })
    );
    const highlights = [
      [tr.t("mostUsed"), rankedList[0]],
      [tr.t("secondMostUsed"), rankedList[1]],
      [tr.t("leastUsed"), rankedList.at(-1)]
    ];
    for (const [label, entry] of highlights) {
      if (!entry) continue;
      insights.append(
        el(
          "div",
          { className: "distribution-insight" },
          el("span", { text: label }),
          el("strong", { text: `${tr.activity(entry[0])} · ${fmt.percent(entry[1], totalHours)}` })
        )
      );
    }

    return el("div", { className: "year-distribution" }, donut, legend, insights);
  }

  function renderActivityByHour(hourly, totals, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const { HOURS } = app.config;

    const headRow = el("tr", null, el("th", { text: tr.t("activities") }));
    for (let h = 0; h < HOURS; h++) {
      headRow.append(el("th", { text: fmt.hour(h), title: `${tr.t("hourLabel")} ${h}` }));
    }
    headRow.append(el("th", { text: tr.t("totalLabel") }));

    const tbody = el("tbody");
    for (const [code, total] of app.stats.ranked(totals)) {
      const rowMax = Math.max(...hourly.map(column => column[code]));
      const peakHours = new Set(app.stats.topHours(hourly, code, 3).map(item => item.hour));

      const trEl = el(
        "tr",
        null,
        el(
          "th",
          { attrs: { scope: "row" } },
          el("i", { style: { background: ctx.activityColor(code) }, attrs: { "aria-hidden": "true" } }),
          el("span", { text: tr.activity(code) })
        )
      );

      hourly.forEach((column, hour) => {
        const count = column[code];
        const relative = rowMax ? count / rowMax : 0;
        const opacity = count ? Math.max(18, Math.pow(relative, 0.62) * 100) : 0;
        const title = `${tr.activity(code)} · ${fmt.hour(hour)}h · ${fmt.number(count)} ${tr.t("hoursUnit")} · ${fmt.percent(count, total)}`;

        trEl.append(
          el(
            "td",
            {
              className: count ? "has-value" : "",
              title,
              attrs: { "aria-label": title },
              style: {
                "--cell-opacity": `${opacity}%`,
                "--cell-saturation": String(0.55 + relative * 1.05),
                "--activity-tone": ctx.activityColor(code)
              }
            },
            peakHours.has(hour) ? el("span", { className: "cell-top-value", text: fmt.number(count) }) : null
          )
        );
      });

      trEl.append(el("td", { className: "activity-total", text: `${fmt.number(total)} ${tr.t("hourAbbr")}` }));
      tbody.append(trEl);
    }

    return el(
      "div",
      { className: "activity-hour-scroll" },
      el("table", { className: "activity-hour-table" }, el("thead", null, headRow), tbody)
    );
  }

  function renderYearPanel(year, rows, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const headingId = `trend-year-${year}`;
    const panel = el(
      "section",
      { className: "year-trend-panel", attrs: { "aria-labelledby": headingId } },
      el(
        "header",
        { className: "year-trend-heading" },
        el("h2", { text: `${tr.t("yearTrends")} ${year}`, attrs: { id: headingId } }),
        el("span", { text: `${fmt.number(rows.length)} ${tr.t("datesCount")}` })
      )
    );

    const hourly = app.stats.byHour(rows);
    const totals = app.stats.totals(hourly);
    const totalHours = Object.values(totals).reduce((sum, n) => sum + n, 0);

    if (!totalHours) {
      panel.append(el("p", { className: "trends-empty", text: tr.t("noYearHours") }));
      return panel;
    }

    panel.append(
      renderModule("typical-module", "typicalKicker", "typicalTitle", "typicalDescription", renderTypicalDay(hourly, ctx), tr),
      renderModule("hourly-distribution-module", "distributionKicker", "hourlyMosaic", "mosaicDescription", renderHourlyDistribution(rows, hourly, ctx), tr),
      renderModule("distribution-module", "distributionKicker", "distributionTitle", "distributionDescription", renderYearDistribution(totals, totalHours, ctx), tr),
      renderModule("activity-hour-module", "hourlyProfileKicker", "activityByHour", "activityByHourDescription", renderActivityByHour(hourly, totals, ctx), tr)
    );
    return panel;
  }

  // Dessins et chiffres qui dépendent des couleurs du style : à rappeler après un changement de style.
  function updateContrast(container) {
    app.views.mosaic.redraw(container);
    for (const value of container.querySelectorAll(".cell-top-value")) {
      const background = getComputedStyle(value.parentElement).backgroundColor;
      value.classList.toggle("on-dark", app.format.isDark(background));
    }
  }

  function render(roots, ctx) {
    const { el } = app.dom;
    const { tr } = ctx;
    const years = [...ctx.state.selectedYears].sort((a, b) => a - b);
    const groups = app.stats.groupByYear(ctx.selectedDays);

    roots.trendYears.replaceChildren(
      el("span", { className: "trend-years-label", text: tr.t("annualTrends") }),
      ...years.map(year => el("span", { className: "trend-year-chip", text: String(year) }))
    );

    const panels = years.map(year => renderYearPanel(year, groups.get(year) || [], ctx));
    roots.trendYearPanels.replaceChildren(...panels);
    updateContrast(roots.trendYearPanels);
  }

  app.views = app.views || {};
  app.views.trends = { render, updateContrast };
})(globalThis.MyYear ??= {});
