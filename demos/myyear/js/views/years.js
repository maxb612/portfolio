(function (app) {
  "use strict";

  function missingByYear(days, missingStatus) {
    const map = new Map();
    for (const day of days) {
      const current = map.get(day.year);
      map.set(day.year, (current === undefined ? true : current) && day.status === missingStatus);
    }
    return map;
  }

  // Les boutons sont gardés d’un affichage à l’autre : les recréer ferait perdre le focus.
  function renderList(container, ctx, missingMap) {
    const { el } = app.dom;
    const { years, selectedYears } = ctx.state;
    if (container.dataset.years !== years.join()) {
      container.dataset.years = years.join();
      container.replaceChildren(...years.map(year => el(
        "button",
        { dataset: { year }, attrs: { type: "button" } },
        el("span", { className: "year-check", attrs: { "aria-hidden": "true" } }),
        el("span", { className: "year-label", text: String(year) })
      )));
    }
    for (const button of container.children) {
      const year = Number(button.dataset.year);
      const selected = selectedYears.has(year);
      button.className = `year-link${selected ? " active" : ""}${missingMap.get(year) === true ? " missing" : ""}`;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
      button.firstChild.textContent = selected ? "✓" : "";
    }
  }

  function renderFilter(labelEl, optionsEl, ctx) {
    const { el } = app.dom;
    const selected = [...ctx.state.selectedYears].sort((a, b) => a - b);
    const joined = selected.join(", ");
    labelEl.textContent = joined;
    labelEl.title = joined;

    const fragment = document.createDocumentFragment();
    for (const year of ctx.state.years) {
      const checkbox = el("input", {
        dataset: { year },
        attrs: { type: "checkbox", value: String(year) }
      });
      checkbox.checked = ctx.state.selectedYears.has(year);
      fragment.append(
        el(
          "label",
          { className: "year-filter-option" },
          checkbox,
          el("span", { text: String(year) })
        )
      );
    }

    optionsEl.replaceChildren(fragment);
  }

  function render(roots, ctx) {
    const missingMap = missingByYear(ctx.days, app.config.STATUS.MISSING_YEAR);
    renderList(roots.yearList, ctx, missingMap);
    renderFilter(roots.selectedYearsLabel, roots.yearFilterOptions, ctx);
  }

  app.views = app.views || {};
  app.views.years = { render };
})(globalThis.MyYear ??= {});
