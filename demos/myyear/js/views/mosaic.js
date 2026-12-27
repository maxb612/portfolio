(function (app) {
  "use strict";

  // Mosaïque de Tendances : pour chaque heure, un carré par jour, rangé par activité.
  // Dessinée sur un canvas : 8 760 carrés par an seraient trop lourds en éléments de page.
  const COLUMNS = 10;
  const HOUR_GAP = 3; // comme .aligned-hour-labels
  const GAP = 1;

  const charts = new WeakMap();
  const observer = new ResizeObserver(entries => entries.forEach(entry => draw(entry.target)));

  function sortByActivity(rows, hour) {
    const { ACTIVITY_CODES } = app.config;
    const rank = new Map(ACTIVITY_CODES.map((code, index) => [code, index]));
    const order = row => rank.get(row.hours[hour]) ?? ACTIVITY_CODES.length;
    return [...rows].sort((a, b) => order(a) - order(b) || (a.date < b.date ? -1 : 1));
  }

  function layout(chart, width) {
    const { HOURS } = app.config;
    const bin = (width - (HOURS - 1) * HOUR_GAP) / HOURS;
    const cell = (bin - (COLUMNS - 1) * GAP) / COLUMNS;
    const rows = Math.ceil(chart.bins[0].length / COLUMNS);
    return { bin, cell, height: Math.ceil(rows * (cell + GAP)) };
  }

  function draw(canvas) {
    const chart = charts.get(canvas);
    const width = canvas.parentElement?.clientWidth;
    if (!chart || !width) return;
    const { bin, cell, height } = layout(chart, width);
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr);

    const style = getComputedStyle(canvas);
    const blank = style.getPropertyValue("--mosaic-blank").trim();
    const colors = Object.fromEntries(app.config.ACTIVITY_CODES.map(code =>
      [code, style.getPropertyValue(`--activity-${code}`).trim()]));
    chart.bins.forEach((days, hour) => {
      const left = hour * (bin + HOUR_GAP);
      days.forEach((day, index) => {
        g.fillStyle = colors[day.hours[hour]] || blank;
        g.fillRect(left + (index % COLUMNS) * (cell + GAP), Math.floor(index / COLUMNS) * (cell + GAP), cell, cell);
      });
    });
  }

  function onMove(event) {
    const { bins, ctx } = charts.get(event.currentTarget);
    const box = event.currentTarget.getBoundingClientRect();
    const { bin, cell } = layout({ bins }, box.width);
    const x = event.clientX - box.left;
    const hour = Math.floor(x / (bin + HOUR_GAP));
    const column = Math.floor((x - hour * (bin + HOUR_GAP)) / (cell + GAP));
    const row = Math.floor((event.clientY - box.top) / (cell + GAP));
    const day = column < COLUMNS && row >= 0 ? bins[hour]?.[row * COLUMNS + column] : null;
    if (!day || event.pointerType === "touch") {
      app.views.tooltip.hide();
      return;
    }
    const code = day.hours[hour];
    const name = code ? ctx.tr.activity(code) : ctx.tr.t("unrecorded");
    app.views.tooltip.show(day.date, `${ctx.fmt.hour(hour)}h · ${name}`, event);
  }

  function create(rows, ctx) {
    const { tr, fmt } = ctx;
    const canvas = app.dom.el("canvas", {
      className: "hour-mosaic",
      dataset: { ownTip: "" },
      attrs: { role: "img", "aria-label": `${tr.t("hourlyMosaic")} · ${fmt.number(rows.length)} ${tr.t("datesCount")}` }
    });
    const bins = Array.from({ length: app.config.HOURS }, (_, hour) => sortByActivity(rows, hour));
    charts.set(canvas, { bins, ctx });
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", () => app.views.tooltip.hide());
    observer.observe(canvas);
    return app.dom.el("div", { className: "hour-mosaic-wrap" }, canvas);
  }

  // Couleurs du style affiché : à rappeler après un changement de style.
  function redraw(container) {
    for (const canvas of container.querySelectorAll(".hour-mosaic")) draw(canvas);
  }

  app.views = app.views || {};
  app.views.mosaic = { create, redraw };
})(globalThis.MyYear ??= {});
