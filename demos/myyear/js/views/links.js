(function (app) {
  "use strict";

  // Tendances > Liens entre activités. Les calculs sont dans js/links.js.
  let root = null;
  let ctx = null;
  let analysis = null;
  let factorId = "alcohol";
  let when = "next";

  const el = (...args) => app.dom.el(...args);
  const t = (key, values = {}) => ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const nameOf = id => (["alcohol", "redMeat"].includes(id) ? ctx.tr.t(id) : ctx.tr.activity(id));
  const toneOf = code => ({ "--activity-tone": ctx.activityColor(code) });

  // « Travail », ou « Sommeil (8 h ou plus) » pour une activité presque quotidienne.
  function factorName({ id, hours }) {
    return hours > 1 ? t("linksAtLeast", { name: nameOf(id), hours }) : nameOf(id);
  }

  function card(className, title, help, ...content) {
    return el(
      "section",
      { className: `all-card ${className}` },
      el("h2", { text: title }),
      help ? el("p", { className: "all-help", text: help }) : null,
      content
    );
  }

  function finding(item, list) {
    const { duration, durationChange } = app.format;
    const button = el(
      "button",
      { className: "links-finding", dataset: { factor: item.id, when: list }, style: toneOf(item.code), attrs: { type: "button" } },
      el("span", { text: t(list === "next" ? "linksAfter" : "linksWith", { name: factorName(item) }) }),
      el("strong", { text: `${ctx.tr.activity(item.code)} ${durationChange(item.diff)}` }),
      el("small", { text: t("linksInstead", {
        with: duration(item.withX), without: duration(item.withoutX), days: ctx.fmt.number(item.daysWith)
      }) })
    );
    return el("li", null, button);
  }

  function findingList(list) {
    const items = app.links.findings(analysis, list);
    return el(
      "div",
      null,
      el("h3", { text: t(list === "next" ? "linksNextTitle" : "linksSameTitle") }),
      items.length
        ? el("ul", { className: "links-findings" }, items.map(item => finding(item, list)))
        : el("p", { className: "all-help", text: t("linksNone") })
    );
  }

  /* ---------- Exploration ---------- */

  // Barre centrée sur zéro : à gauche moins de temps, à droite plus.
  function effectRow(effect, max) {
    const { duration, durationChange } = app.format;
    const share = `${(Math.abs(effect.diff) / max) * 50}%`;
    return el(
      "tr",
      { className: effect.clear ? "" : "is-unclear", style: toneOf(effect.code) },
      el("th", { attrs: { scope: "row" } },
        el("i", { className: "all-swatch", style: { background: ctx.activityColor(effect.code) }, attrs: { "aria-hidden": "true" } }),
        ctx.tr.activity(effect.code)),
      el("td", { className: "links-track-cell" },
        el("span", { className: "links-track", attrs: { "aria-hidden": "true" } },
          el("i", { style: { width: share, [effect.diff < 0 ? "right" : "left"]: "50%" } }))),
      el("td", { className: "links-diff", text: durationChange(effect.diff) }),
      el("td", { text: duration(effect.withX) }),
      el("td", { text: duration(effect.withoutX) }),
      el("td", { className: "links-verdict", text: t(effect.clear ? "linksClear" : "linksUnclear") })
    );
  }

  function results() {
    const factor = analysis.factors.find(item => item.id === factorId);
    const effects = factor.effects[when];
    const max = Math.max(...effects.map(effect => Math.abs(effect.diff)), 0.01);
    if (!effects.length) return [el("p", { className: "all-help", text: t("linksNone") })];
    const { daysWith, daysWithout } = effects[0];
    return [
      el("p", { className: "links-sentence" },
        t(when === "next" ? "linksReadNext" : "linksReadSame", {
          name: factorName(factor), days: ctx.fmt.number(daysWith), others: ctx.fmt.number(daysWithout)
        })),
      el("div", { className: "all-scroll", attrs: { tabindex: "0", role: "region", "aria-label": t("linksExplore") } },
        el("table", { className: "links-table" },
          el("thead", null, el("tr", null,
            ["allActivity", "linksLessMore", "linksGap", "linksColWith", "linksColWithout", "linksReliability"]
              .map(key => el("th", { text: t(key), attrs: { scope: "col" } })))),
          el("tbody", null, effects.map(effect => effectRow(effect, max)))))
    ];
  }

  function explorer() {
    const picker = el("select", { attrs: { id: "links-factor" } }, analysis.factors.map(factor =>
      el("option", { text: factorName(factor), attrs: { value: factor.id, selected: factor.id === factorId } })));
    const switcher = el("div", { className: "compare-units", attrs: { role: "group", "aria-label": t("linksWhen") } },
      ["same", "next"].map(value => el("button", {
        text: t(value === "next" ? "linksNextTitle" : "linksSameTitle"),
        dataset: { when: value },
        attrs: { type: "button", "aria-pressed": value === when ? "true" : "false" }
      })));
    const output = el("div", { className: "links-results", attrs: { "aria-live": "polite" } }, results());

    const update = () => {
      picker.value = factorId;
      for (const button of switcher.children) button.setAttribute("aria-pressed", button.dataset.when === when ? "true" : "false");
      output.replaceChildren(...results());
    };
    picker.addEventListener("change", () => {
      factorId = picker.value;
      update();
    });
    switcher.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      when = button.dataset.when;
      update();
    });

    const node = card(
      "links-explorer",
      t("linksExplore"),
      t("linksExploreHelp"),
      el("div", { className: "links-controls" },
        el("label", { attrs: { for: "links-factor" }, text: t("linksChoose") }),
        picker,
        switcher),
      output
    );
    return { node, update };
  }

  function render(container, next) {
    root = container;
    ctx = next;
    analysis = app.links.analyse(ctx.days);
    root.classList.add("all-view");
    if (!analysis.factors.length) {
      root.replaceChildren(el("p", { className: "all-help", text: t("linksEmpty") }));
      return;
    }
    if (!analysis.factors.some(item => item.id === factorId)) factorId = analysis.factors[0].id;

    const { node, update } = explorer();
    const lists = card("links-top", t("linksTopTitle"), t("linksTopHelp"),
      el("div", { className: "links-columns" }, findingList("next"), findingList("same")));
    lists.addEventListener("click", event => {
      const button = event.target.closest("[data-factor]");
      if (!button) return;
      factorId = button.dataset.factor;
      when = button.dataset.when;
      update();
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    });
    root.replaceChildren(lists, node, el(
      "details",
      { className: "links-method" },
      el("summary", { text: t("linksMethod") }),
      ["linksMethod1", "linksMethod2", "linksMethod3"].map(key => el("p", { text: t(key, { days: ctx.fmt.number(analysis.days) }) }))
    ));
  }

  app.views = app.views || {};
  app.views.links = { render };
})(globalThis.MyYear ??= {});
