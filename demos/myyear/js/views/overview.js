(function (app) {
  "use strict";

  function dayButton(day, ctx) {
    const { tr, fmt } = ctx;
    const { filled } = app.stats.dayProfile(day);
    const detail = `${filled}/24 ${tr.t("hoursEntered")}`;
    const label = [fmt.longDate(day.date), detail, ctx.notes.get(day.date)].filter(Boolean).join(" · ");
    return app.dom.el("button", {
      ...app.views.hours.props(day, "overview-day"),
      dataset: { date: day.date, tip: detail },
      attrs: { type: "button", "aria-current": "false", "aria-label": label }
    });
  }

  function render(container, ctx) {
    const { el, updateBlocks, selectDate } = app.dom;
    const groups = app.stats.groupByYear(ctx.selectedDays);
    updateBlocks(container, [ctx.days, ctx.tr.lang], [...groups.keys()], year => [
      el(
        "section",
        { className: "overview-year-group" },
        el("div", { className: "overview-year-heading", text: String(year) }),
        groups.get(year).map(day => dayButton(day, ctx))
      )
    ]);
    selectDate(container, ".overview-day", ctx.state.selectedDate);
  }

  app.views = app.views || {};
  app.views.overview = { render };
})(globalThis.MyYear ??= {});
