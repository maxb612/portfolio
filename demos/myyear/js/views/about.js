(function (app) {
  "use strict";

  // Ces deux activités n’ont pas de définition dans le Sheet.
  const WITHOUT_DEFINITION = new Set(["DP", "A"]);
  const SCALE_HOURS = [0, 6, 12, 18, 24];
  const REDDIT_URL = "https://www.reddit.com/r/dataisbeautiful/comments/5lh6tc/every_hour_of_my_2016_charted_by_category_oc/dcx5jrb/";

  // Calcul coûteux : fait une fois par jeu de jours, pas à chaque changement de langue.
  const rowsCache = new WeakMap();

  const el = (...args) => app.dom.el(...args);
  const t = (ctx, key, values = {}) =>
    ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
  const pad = hour => String(hour).padStart(2, "0");

  function computeRows(days) {
    const groups = app.stats.groupByYear(days);
    return [...groups.keys()]
      .sort((a, b) => a - b)
      .filter(year => app.stats.summary(groups.get(year)).hours > 0)
      .map(year => ({ year, codes: app.stats.dominantHours(groups.get(year)) }));
  }

  // Le cache se rafraîchit si le nombre de jours change (ex. après une synchronisation).
  function typicalRows(days) {
    const hit = rowsCache.get(days);
    if (hit && hit.length === days.length) return hit.rows;
    const rows = computeRows(days);
    rowsCache.set(days, { length: days.length, rows });
    return rows;
  }

  function section(id, title, ...children) {
    return el(
      "section",
      { className: "about-section", attrs: { "aria-labelledby": id } },
      el("h2", { text: title, attrs: { id } }),
      ...children
    );
  }

  /* ---------- 1. Ce qu’est l’application ---------- */

  function renderWhat(ctx) {
    return section("about-what", t(ctx, "aboutWhatTitle"),
      el("p", { text: t(ctx, "aboutWhat1") }),
      el("p", { text: t(ctx, "aboutWhat2") }));
  }

  /* ---------- 2. Définitions des activités ---------- */

  function definition(ctx, code) {
    const text = WITHOUT_DEFINITION.has(code)
      ? el("p", { className: "about-muted", text: t(ctx, "aboutNoDefinition") })
      : el("p", { text: t(ctx, `aboutDef_${code}`) });
    return el(
      "li",
      { className: "about-def" },
      el("span", { className: "about-swatch", style: { "--swatch": ctx.activityColor(code) }, attrs: { "aria-hidden": "true" } }),
      el("div", null, el("strong", { text: ctx.tr.activity(code) }), text)
    );
  }

  function renderActivities(ctx) {
    return section("about-activities", t(ctx, "aboutActivitiesTitle"),
      el("ul", { className: "about-defs" }, app.config.ACTIVITY_CODES.map(code => definition(ctx, code))));
  }

  /* ---------- 3. La journée type de chaque année ---------- */

  function cell(ctx, code, hour) {
    const title = code
      ? t(ctx, "aboutHourCell", { hour: pad(hour), activity: ctx.tr.activity(code) })
      : t(ctx, "aboutHourEmpty", { hour: pad(hour) });
    return el("span", {
      className: code ? "about-cell" : "about-cell is-empty",
      title,
      style: { "--cell": code ? ctx.activityColor(code) : null },
      attrs: { "aria-hidden": "true" }
    });
  }

  function typicalRow(ctx, row) {
    return el(
      "div",
      { className: "about-row", attrs: { role: "img", "aria-label": t(ctx, "aboutTypicalRow", { year: row.year }) } },
      el("span", { className: "about-year", text: row.year }),
      el("div", { className: "about-cells" }, row.codes.map((code, hour) => cell(ctx, code, hour)))
    );
  }

  function hourScale() {
    return el(
      "div",
      { className: "about-row is-scale", attrs: { "aria-hidden": "true" } },
      el("span", { className: "about-year" }),
      el("div", { className: "about-scale" }, SCALE_HOURS.map(hour => el("span", {
        className: "about-scale-label",
        text: pad(hour),
        style: { left: `${(hour / app.config.HOURS) * 100}%` }
      })))
    );
  }

  function renderTypical(ctx) {
    const rows = typicalRows(ctx.days);
    const body = rows.length
      ? el("div", { className: "about-typical" }, rows.map(row => typicalRow(ctx, row)), hourScale())
      : el("p", { className: "about-muted", text: t(ctx, "aboutNoRecords") });
    return section("about-typical", t(ctx, "aboutTypicalTitle"),
      el("p", { text: t(ctx, "aboutTypicalHelp") }),
      body);
  }

  /* ---------- 4. Commencer une nouvelle année ---------- */

  function renderNewYear(ctx) {
    return section("about-new-year", t(ctx, "aboutNewYearTitle"),
      el("ol", null,
        el("li", { text: t(ctx, "aboutNewYear1") }),
        el("li", { text: t(ctx, "aboutNewYear2") }),
        el("li", { text: t(ctx, "aboutNewYear3") })),
      el("p", { text: t(ctx, "aboutNewYearSlow") }),
      el("p", { text: t(ctx, "aboutNewYearLocale") }));
  }

  /* ---------- 5. Origine et remerciements ---------- */

  function renderOrigin(ctx) {
    const link = el("a", {
      text: t(ctx, "aboutRedditLink"),
      attrs: { href: REDDIT_URL, target: "_blank", rel: "noopener noreferrer" }
    });
    return section("about-origin", t(ctx, "aboutOriginTitle"),
      el("p", { text: t(ctx, "aboutOrigin1") }),
      el("p", { text: t(ctx, "aboutOrigin2") }),
      el("p", { text: t(ctx, "aboutOrigin3") }),
      el("p", null, link),
      el("p", { className: "about-muted", text: t(ctx, "aboutRedditNote") }));
  }

  function render(root, ctx) {
    root.replaceChildren(
      renderWhat(ctx),
      renderActivities(ctx),
      renderTypical(ctx),
      renderNewYear(ctx),
      renderOrigin(ctx)
    );
  }

  app.views = app.views || {};
  app.views.about = { render };
})(globalThis.MyYear ??= {});
