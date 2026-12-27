(function (app) {
  "use strict";

  function renderMonthOptions(monthSelect, ctx) {
    const { el } = app.dom;
    const previous = ctx.state.month;
    const fragment = document.createDocumentFragment();

    fragment.append(el("option", { text: ctx.tr.t("allYear"), attrs: { value: "all" } }));
    ctx.tr.months.forEach((name, index) => {
      fragment.append(el("option", { text: name, attrs: { value: String(index + 1) } }));
    });

    monthSelect.replaceChildren(fragment);
    monthSelect.value = previous;
  }

  function renderHeading(roots, ctx) {
    const { el } = app.dom;
    const { STATUS } = app.config;
    const absent = ctx.selectedDays.every(day => day.status === STATUS.MISSING_YEAR);
    const selected = [...ctx.state.selectedYears].sort((a, b) => a - b);

    roots.heading.replaceChildren(
      el("span", { text: selected.length === 1 ? String(selected[0]) : String(selected.length) }),
      el("span", { text: selected.length === 1 ? ctx.tr.t("yearReview") : ` ${ctx.tr.t("yearsSelected")}` })
    );
    roots.eyebrow.textContent = absent ? ctx.tr.t("absentEyebrow") : ctx.tr.t("yearEyebrow");
    roots.subtitle.textContent = absent
      ? ctx.tr.t("absentSubtitle")
      : selected.length > 1
        ? ctx.tr.t("multiYearSubtitle")
        : ctx.tr.t("yearSubtitle");
  }

  function renderStats(statsEl, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const s = app.stats.summary(ctx.selectedDays);
    const top = app.stats.ranked(s.byActivity)[0];

    const cards = [
      {
        label: tr.t("statHours"),
        value: fmt.number(s.hours),
        detail: tr.t("recordedHours")
      },
      {
        label: tr.t("statDays"),
        value: `${fmt.number(s.loggedDays)} / ${fmt.number(s.days)}`,
        detail: tr.t("completeOrPartial")
      },
      {
        label: tr.t("statMain"),
        value: top ? tr.activity(top[0]) : "—",
        detail: top ? `${fmt.number(top[1])} ${tr.t("hours").toLowerCase()}` : tr.t("noData")
      },
      {
        label: tr.t("statChecks"),
        value: `${fmt.number(s.alcohol.checked)} · ${fmt.number(s.redMeat.checked)}`,
        detail: `${tr.t("percentKnown")}: ${fmt.percent(s.alcohol.checked, s.alcohol.known)} ${tr.t("alcohol")} · ${fmt.percent(s.redMeat.checked, s.redMeat.known)} ${tr.t("redMeat")}`,
        className: "stat-check-card"
      }
    ];

    const nodes = cards.map(card =>
      el(
        "div",
        { className: card.className ? `stat-card ${card.className}` : "stat-card" },
        el("span", { className: "stat-label", text: card.label }),
        el("strong", { className: "stat-value", text: card.value }),
        el("span", { className: "stat-detail", text: card.detail })
      )
    );

    statsEl.replaceChildren(...nodes);
  }

  function countByMonth(days) {
    const counts = new Map();
    for (const day of days) counts.set(day.month, (counts.get(day.month) || 0) + 1);
    return counts;
  }

  function renderTableHead(tableHead, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const headRow = el(
      "tr",
      null,
      el("th", { className: "day-col", text: tr.t("date") }),
      el("th", { className: "weekday-col", text: tr.t("weekday") })
    );

    for (let i = 0; i < app.config.HOURS; i++) {
      const hh = fmt.hour(i);
      headRow.append(el("th", { className: "hour-col", text: hh, title: `${hh}h — ${tr.t("hourSlot")}` }));
    }

    tableHead.replaceChildren(headRow);
  }

  // Lecteurs d’écran : la journée en clair, « 00h – 07h Sommeil, … ».
  function hoursLabel(row, { tr, fmt }) {
    if (!row.hours.some(Boolean)) return tr.t(row.status === app.config.STATUS.FUTURE ? "future" : "notEntered");
    return app.stats.hourRuns(row.hours)
      .map(({ code, start, end }) => `${fmt.hour(start)}h – ${fmt.hour(end)}h ${code ? tr.activity(code) : tr.t("notEntered")}`)
      .join(", ");
  }

  function buildDayRow(row, ctx) {
    const { el } = app.dom;
    const { fmt } = ctx;
    const cell = app.views.hours.props(row, "hours-cell");

    return el(
      "tr",
      {
        className: `day-row${ctx.notes.has(row.date) ? " has-note" : ""}`,
        dataset: { date: row.date },
        attrs: { tabindex: "0", "aria-current": "false" }
      },
      el("td", { className: "day-cell", text: row.date.slice(8) }),
      el("td", { className: "weekday-cell", text: fmt.shortWeekday(row.date) }),
      el("td", { ...cell, attrs: { colspan: String(app.config.HOURS), "aria-label": hoursLabel(row, ctx) } })
    );
  }

  // Une année du tableau : bandeau, puis chaque mois et ses jours.
  function yearRows(year, days, ctx) {
    const { el } = app.dom;
    const { tr } = ctx;
    const rows = [el("tr", { className: "year-row" }, el("td", { text: String(year), attrs: { colspan: "26" } }))];
    const monthCounts = countByMonth(days);
    let lastMonth = null;
    for (const day of days) {
      if (day.month !== lastMonth) {
        lastMonth = day.month;
        rows.push(el(
          "tr",
          { className: "month-row" },
          el(
            "td",
            { attrs: { colspan: "26" } },
            tr.months[day.month - 1] || tr.t("unknownPeriod"),
            el("span", { text: `${monthCounts.get(day.month)} ${tr.t("dayCount")}` })
          )
        ));
      }
      rows.push(buildDayRow(day, ctx));
    }
    return rows;
  }

  function renderTable(roots, ctx) {
    const { tr, fmt } = ctx;
    renderTableHead(roots.tableHead, ctx);

    const monthFilter = ctx.state.month;
    const visibleRows = monthFilter === "all"
      ? ctx.selectedDays
      : ctx.selectedDays.filter(day => day.month === Number(monthFilter));

    const groups = app.stats.groupByYear(visibleRows);
    app.dom.updateBlocks(
      roots.tableBody,
      [ctx.days, tr.lang, monthFilter],
      [...groups.keys()],
      year => yearRows(year, groups.get(year), ctx)
    );
    app.dom.selectDate(roots.tableBody, ".day-row", ctx.state.selectedDate);
    roots.visibleDays.textContent = `${fmt.number(visibleRows.length)} ${tr.t("daysShown")}`;
  }

  function render(roots, ctx) {
    renderMonthOptions(roots.month, ctx);
    renderHeading(roots, ctx);
    renderStats(roots.stats, ctx);
    renderTable(roots, ctx);
  }

  app.views = app.views || {};
  app.views.journal = { render, renderTable };
})(globalThis.MyYear ??= {});
