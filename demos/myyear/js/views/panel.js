(function (app) {
  "use strict";

  function statusExplanation(status, tr) {
    const { STATUS } = app.config;
    const keys = {
      [STATUS.EMPTY]: "statusExplanationNoData",
      [STATUS.MISSING_YEAR]: "statusExplanationMissingYear",
      [STATUS.MISSING_DATE]: "statusExplanationMissingDate",
      [STATUS.FUTURE]: "statusExplanationFuture"
    };
    const key = keys[status];
    return key ? tr.t(key) : "";
  }

  function flagCard(icon, label, value, tr) {
    const { el } = app.dom;
    const text = value === "1" ? tr.t("yes") : value === "0" ? tr.t("unchecked") : tr.t("na");
    return el(
      "div",
      { className: "flag-card" },
      el("span", { className: "flag-icon", text: icon }),
      el("span", { text: label }),
      el("span", { className: `flag-value${value === "NA" ? " na" : ""}`, text })
    );
  }

  // Un bloc d’activité : il occupe autant de rangées que d’heures.
  function dayRun(run, partStart, day, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const length = run.end - run.start;
    const blank = tr.t(day.status === app.config.STATUS.FUTURE ? "future" : "notEntered");
    const name = run.code ? tr.activity(run.code) : blank;
    return el(
      "li",
      {
        className: `day-run${run.code ? "" : " is-blank"}`,
        title: `${fmt.hour(run.start)}h – ${fmt.hour(run.end)}h · ${name}`,
        style: {
          gridRow: `${run.start - partStart + 1} / span ${length}`,
          ...(run.code && { "--activity-tone": ctx.activityColor(run.code) })
        }
      },
      el("span", { className: "day-run-hour", text: `${fmt.hour(run.start)}h` }),
      el(
        "div",
        { className: "day-run-block" },
        el("span", { className: "day-run-name", text: name }),
        length > 1 ? el("span", { className: "day-run-length", text: `${length} h` }) : null
      )
    );
  }

  // Une colonne, Matin ou Soir.
  function dayPart({ part, start, runs }, day, ctx) {
    const { el } = app.dom;
    return el(
      "section",
      { className: "day-part" },
      el("h3", { className: "day-part-title", text: ctx.tr.t(part) }),
      el("ol", { className: "day-runs" }, ...runs.map(run => dayRun(run, start, day, ctx)))
    );
  }

  function renderDay(panel, ctx) {
    const { el } = app.dom;
    // Pendant une saisie, le même emplacement affiche l’éditeur.
    if (app.views.editor.isOpen()) {
      app.views.editor.render(panel, ctx);
      return;
    }
    const { tr, fmt } = ctx;
    const day = ctx.days.find(item => item.date === ctx.state.selectedDate) || null;
    if (!day) {
      panel.replaceChildren();
      return;
    }

    const { STATUS } = app.config;
    const canEdit = day.status !== STATUS.MISSING_YEAR && day.status !== STATUS.MISSING_DATE;
    const { filled, top } = app.stats.dayProfile(day);
    const fragment = document.createDocumentFragment();

    fragment.append(
      el(
        "div",
        { className: "day-title-row" },
        el("div", { className: "detail-date-label", text: tr.t("daySelected") }),
        canEdit ? el("button", { className: "edit-day-button", text: tr.t("editDay"), dataset: { editDay: day.date }, attrs: { type: "button" } }) : null
      ),
      el("h2", { className: "detail-date", text: fmt.longDate(day.date).replace(/\s\d{4}$/, "") }),
      el("div", { className: "detail-subdate", text: `${day.date} · ${ctx.statusLabel(day.status)}` }),
      ctx.notes.has(day.date) ? el("p", { className: "day-note", text: ctx.notes.get(day.date) }) : "",
      el(
        "div",
        { className: "detail-kpis" },
        el(
          "div",
          { className: "detail-kpi" },
          el("strong", { text: `${filled}/24` }),
          el("span", { text: tr.t("hoursEntered") })
        ),
        el(
          "div",
          { className: "detail-kpi" },
          el("strong", { text: top ? tr.activity(top[0]) : "—" }),
          el("span", { text: tr.t("mostFrequent") })
        )
      )
    );

    fragment.append(
      el("div", { className: "day-parts" }, ...app.stats.dayParts(day).map(part => dayPart(part, day, ctx)))
    );

    fragment.append(
      el(
        "div",
        { className: "flag-grid" },
        flagCard("🍺", tr.t("alcohol"), day.alcohol, tr),
        flagCard("🥩", tr.t("redMeat"), day.redMeat, tr)
      )
    );

    const note = statusExplanation(day.status, tr);
    if (note) {
      fragment.append(el("div", { className: "detail-note", text: note }));
    }

    panel.replaceChildren(fragment);
  }

  function renderYearSummary(container, ctx) {
    const { el } = app.dom;
    const { tr, fmt } = ctx;
    const { ACTIVITY_SOURCE } = app.config;
    const selectedYears = ctx.state.selectedYears;
    const s = app.stats.summary(ctx.selectedDays);
    const rankedList = app.stats.ranked(s.byActivity);
    const max = rankedList[0] ? rankedList[0][1] : 1;

    const bars = el("div", { className: "bars-list" });
    for (const [code, count] of rankedList) {
      bars.append(
        el(
          "div",
          { className: "bar-row" },
          el("span", { text: tr.activity(code), title: ACTIVITY_SOURCE[code] || "" }),
          el(
            "span",
            { className: "bar-track" },
            el("span", {
              className: "bar-fill",
              style: {
                width: `${(100 * count) / max}%`,
                "--bar-color": ctx.activityColor(code)
              }
            })
          ),
          el("span", { className: "bar-count", text: fmt.number(count) })
        )
      );
    }

    const headingText = selectedYears.size === 1
      ? String([...selectedYears][0])
      : `${fmt.number(selectedYears.size)} ${tr.t("yearsSelected")}`;

    container.replaceChildren(
      el("div", {
        className: "detail-date-label",
        text: tr.t(selectedYears.size > 1 ? "multiYearSummary" : "yearSummary")
      }),
      el("h2", { className: "detail-date", text: headingText }),
      el("div", {
        className: "year-summary",
        text: `${fmt.number(s.hours)} ${tr.t("hoursEnteredYear")} ${fmt.number(s.days * 24)} ${tr.t("possibleSlots")} ${fmt.number(s.loggedDays)} ${tr.t("loggedDaysSuffix")}`
      }),
      el(
        "div",
        { className: "detail-section-title" },
        el("span", { text: tr.t("activities") }),
        el("span", { text: tr.t("hours") })
      ),
      bars
    );
  }

  function renderLegend(container, ctx) {
    const { el } = app.dom;
    const { tr } = ctx;
    const { ACTIVITY_CODES, ACTIVITY_SOURCE } = app.config;
    const list = el("div", { className: "legend-list" });

    for (const code of ACTIVITY_CODES) {
      list.append(
        el(
          "div",
          { className: "legend-item" },
          el("span", {
            className: "legend-swatch",
            text: code,
            style: { background: ctx.activityColor(code) }
          }),
          el("span", { text: tr.activity(code), title: ACTIVITY_SOURCE[code] })
        )
      );
    }

    container.replaceChildren(
      el("div", { className: "detail-date-label", text: tr.t("legendTitle") }),
      el("h2", { className: "detail-date", text: tr.t("codes") }),
      list,
      el("div", { className: "detail-note", text: tr.t("emptyMeaning") })
    );
  }

  function render(roots, ctx) {
    for (const button of roots.detailTabs) {
      const active = button.dataset.panel === ctx.state.panel;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    }
    if (ctx.state.panel === "legend") renderLegend(roots.detail, ctx);
    else renderYearSummary(roots.detail, ctx);
    renderDay(roots.dayDetail, ctx);
  }

  app.views = app.views || {};
  app.views.panel = { render, renderDay };
})(globalThis.MyYear ??= {});
