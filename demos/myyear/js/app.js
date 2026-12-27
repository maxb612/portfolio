(function (app) {
  "use strict";

  const { config, i18n, format, csv, notes, dom, views } = app;
  const { STATUS, STORAGE, DATA_URL, THEMES } = config;

  function readStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }

  const state = {
    days: [],
    years: [],
    notes: new Map(),
    selectedYears: new Set(),
    month: "all",
    selectedDate: null,
    panel: "year",
    view: "journal",
    trendMode: "years",
    language: readStorage(STORAGE.language) === "en" ? "en" : "fr",
    theme: normalizeTheme(readStorage(STORAGE.designVersion)),
    sourceLabel: null,
    loadError: null
  };

  const els = {
    appShell: document.querySelector(".app-shell"),
    workspace: document.querySelector(".workspace"),
    yearMapRail: document.querySelector(".year-map-rail"),
    yearList: document.querySelector("#year-list"),
    yearFilterOptions: document.querySelector("#year-filter-options"),
    selectedYearsLabel: document.querySelector("#selected-years-label"),
    yearOverview: document.querySelector("#year-overview"),
    journalView: document.querySelector("#journal-view"),
    trendsView: document.querySelector("#trends-view"),
    compareView: document.querySelector("#compare-view"),
    compareRoot: document.querySelector("#compare-root"),
    giveView: document.querySelector("#give-view"),
    aboutView: document.querySelector("#about-view"),
    aboutRoot: document.querySelector("#about-root"),
    syncButton: document.querySelector("#sync-button"),
    recapButton: document.querySelector("#recap-button"),
    eyebrow: document.querySelector("#page-eyebrow"),
    heading: document.querySelector("#page-title"),
    subtitle: document.querySelector("#year-subtitle"),
    month: document.querySelector("#month-filter"),
    yearDisc: document.querySelector("#year-disc"),
    stats: document.querySelector("#year-stats"),
    tableHead: document.querySelector("#table-head"),
    tableBody: document.querySelector("#table-body"),
    visibleDays: document.querySelector("#visible-days"),
    trendModes: document.querySelector("#trend-modes"),
    trendsIntro: document.querySelector("#trends-intro"),
    trendAll: document.querySelector("#trend-all"),
    trendLinks: document.querySelector("#trend-links"),
    trendYears: document.querySelector("#trend-years"),
    trendYearPanels: document.querySelector("#trend-year-panels"),
    detailTabs: [...document.querySelectorAll(".detail-tab")],
    detail: document.querySelector("#detail-content"),
    dayDetail: document.querySelector("#day-detail-content"),
    styleSwitch: document.querySelector("#style-switch"),
    versionToggle: document.querySelector("#version-toggle"),
    styleMenu: document.querySelector("#style-menu"),
    languageToggle: document.querySelector("#language-toggle"),
    fillDay: document.querySelector("#fill-day"),
    csvFile: document.querySelector("#csv-file"),
    loadMessage: document.querySelector("#load-message"),
    rowCount: document.querySelector("#row-count"),
    toast: document.querySelector("#toast")
  };

  let toastTimer = null;

  function translator() {
    return i18n.create(state.language);
  }

  function statusLabel(status, tr) {
    const keys = {
      [STATUS.FULL]: "statusComplete",
      [STATUS.PARTIAL]: "statusPartial",
      [STATUS.EMPTY]: "statusNoData",
      [STATUS.MISSING_DATE]: "statusMissingDate",
      [STATUS.MISSING_YEAR]: "statusMissingYear",
      [STATUS.FUTURE]: "statusFuture"
    };
    return tr.t(keys[status] || status);
  }

  function buildContext() {
    const tr = translator();
    const selectedDays = state.days.filter(day => state.selectedYears.has(day.year));
    return {
      days: state.days,
      selectedDays,
      state,
      tr,
      fmt: {
        number: n => format.number(n, tr.locale),
        percent: (value, total) => format.percent(value, total, tr.locale, tr.t("na")),
        longDate: iso => format.longDate(iso, tr.locale),
        shortWeekday: iso => format.shortWeekday(iso, tr.locale),
        hour: i => format.hour(i)
      },
      notes: state.notes,
      activityColor: code => `var(--activity-${code})`,
      statusLabel: status => statusLabel(status, tr)
    };
  }

  function errorMessage(error, tr) {
    if (error && error.code === "INVALID_FILE") return tr.t("invalidFile");
    return (error && error.message) || String(error);
  }

  function setToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
  }

  function normalizeTheme(value) {
    return THEMES.includes(value) ? value : "main";
  }

  function themeName(id, tr) {
    return tr.t(`theme_${id}`);
  }

  function renderToggle(tr) {
    const name = themeName(state.theme, tr);
    const separator = tr.lang === "fr" ? " : " : ": ";
    els.versionToggle.textContent = `${tr.t("styleLabel")}${separator}${name}`;
    els.versionToggle.setAttribute("aria-label", `${tr.t("chooseStyle")} (${name})`);
  }

  function themeOption(id, tr) {
    const { el } = dom;
    return el(
      "button",
      {
        className: "style-option",
        dataset: { themeChoice: id },
        attrs: {
          type: "button",
          role: "menuitemradio",
          "aria-checked": id === state.theme ? "true" : "false"
        }
      },
      el("span", { className: `style-swatch style-swatch-${id}`, attrs: { "aria-hidden": "true" } }),
      el("span", { className: "style-name", text: themeName(id, tr) }),
      el("span", { className: "style-desc", text: tr.t(`theme_${id}_desc`) })
    );
  }

  function renderMenu(tr) {
    els.styleMenu.replaceChildren(...THEMES.map(id => themeOption(id, tr)));
  }

  function applyTheme(theme) {
    state.theme = theme;
    const tr = translator();
    document.body.dataset.theme = theme;
    views.nebula.setActive(theme === "observatoire");
    renderToggle(tr);
    renderMenu(tr);
    views.trends.updateContrast(els.trendYearPanels);
  }

  function isMenuOpen() {
    return !els.styleMenu.hidden;
  }

  function menuItems() {
    return [...els.styleMenu.querySelectorAll("[role='menuitemradio']")];
  }

  function openMenu(focusCurrent = false) {
    els.styleMenu.hidden = false;
    els.versionToggle.setAttribute("aria-expanded", "true");
    if (focusCurrent) {
      menuItems().find(item => item.getAttribute("aria-checked") === "true")?.focus();
    }
  }

  function closeMenu(returnFocus = false) {
    els.styleMenu.hidden = true;
    els.versionToggle.setAttribute("aria-expanded", "false");
    if (returnFocus) els.versionToggle.focus();
  }

  // Calcule l’élément suivant du menu, en bouclant aux extrémités.
  function nextIndex(key, index, last) {
    if (key === "Home") return 0;
    if (key === "End") return last;
    if (key === "ArrowDown") return index >= last ? 0 : index + 1;
    return index <= 0 ? last : index - 1;
  }

  function moveMenuFocus(key) {
    const items = menuItems();
    const index = items.indexOf(document.activeElement);
    items[nextIndex(key, index, items.length - 1)].focus();
  }

  function onToggleClick() {
    if (isMenuOpen()) closeMenu(false);
    else openMenu(false);
  }

  function onSwitchKeydown(event) {
    if (event.key === "Escape" && isMenuOpen()) {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    if (isMenuOpen()) {
      event.preventDefault();
      moveMenuFocus(event.key);
    } else if (event.key === "ArrowDown" && event.target === els.versionToggle) {
      event.preventDefault();
      openMenu(true);
    }
  }

  function onSwitchFocusout(event) {
    if (isMenuOpen() && !els.styleSwitch.contains(event.relatedTarget)) closeMenu(false);
  }

  function onDocumentClick(event) {
    if (isMenuOpen() && !els.styleSwitch.contains(event.target)) closeMenu(false);
  }

  function onMenuClick(event) {
    const item = event.target.closest("[data-theme-choice]");
    if (!item) return;
    const theme = item.dataset.themeChoice;
    writeStorage(STORAGE.designVersion, theme);
    closeMenu(true);
    applyTheme(theme);
    renderDisc();
    views.recap.refresh(buildContext());
  }

  function bindStyleMenu() {
    els.versionToggle.addEventListener("click", onToggleClick);
    els.styleMenu.addEventListener("click", onMenuClick);
    els.styleSwitch.addEventListener("keydown", onSwitchKeydown);
    els.styleSwitch.addEventListener("focusout", onSwitchFocusout);
    document.addEventListener("click", onDocumentClick);
  }

  function applyStaticLanguage() {
    const tr = translator();
    document.documentElement.lang = tr.lang;
    document.title = tr.t("documentTitle");
    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = tr.t(element.dataset.i18n);
    }
    for (const element of document.querySelectorAll("[data-i18n-aria]")) {
      element.setAttribute("aria-label", tr.t(element.dataset.i18nAria));
    }
    els.languageToggle.textContent = tr.lang === "fr" ? "EN" : "FR";
    els.languageToggle.setAttribute("aria-label", tr.t("switchLanguage"));
    applyTheme(state.theme);
    els.month.setAttribute("aria-label", tr.t("filterMonth"));

    if (state.days.length) {
      els.loadMessage.textContent = loadedMessage(tr);
      els.rowCount.textContent = `${format.number(state.days.length, tr.locale)} ${tr.t("days")}`;
    } else {
      els.heading.textContent = `2026${tr.t("yearReview")}`;
      els.eyebrow.textContent = tr.t("yearEyebrow");
      els.subtitle.textContent = tr.t("yearSubtitle");
      if (state.loadError) renderLoadError(state.loadError, tr);
    }
  }

  function loadedMessage(tr) {
    const last = state.days.findLast(day => day.hours.some(Boolean));
    const until = last ? ` ${tr.t("dataUntil")} ${format.longDate(last.date, tr.locale)}` : "";
    return `${state.sourceLabel || tr.t("imported")}${until}`;
  }

  function renderLoadError(error, tr) {
    const { el } = dom;
    els.loadMessage.textContent = tr.t("loadError");
    const box = el(
      "div",
      { className: "load-error" },
      el("strong", { text: tr.t("importPrompt") }),
      el("br"),
      errorMessage(error, tr),
      el("br"),
      el("br"),
      tr.t("importInstructions")
    );
    els.tableBody.replaceChildren(
      el("tr", null, el("td", { attrs: { colspan: "26" } }, box))
    );
  }

  function showLoadError(error) {
    state.days = [];
    state.years = [];
    state.selectedDate = null;
    state.loadError = error;
    renderLoadError(error, translator());
  }

  // Le disque annuel n’existe que dans le style Observatoire.
  function renderDisc() {
    if (state.theme === "observatoire" && state.days.length) {
      views.disc.render(els.yearDisc, buildContext(), { onSelect: selectFromDisc });
    } else {
      views.disc.clear(els.yearDisc);
    }
  }

  function selectFromDisc(date) {
    selectDate(date, false, resetMonthFilter());
  }

  // Une date choisie hors du tableau peut être masquée par le filtre : on revient à l’année entière.
  function resetMonthFilter() {
    if (state.month === "all") return false;
    state.month = "all";
    els.month.value = "all";
    return true;
  }

  // Ces vues ne sont calculées que lorsqu’elles sont affichées.
  function renderView(ctx) {
    if (state.view === "trends") renderTrends(ctx);
    if (state.view === "compare") views.compare.render(els.compareRoot, ctx);
    if (state.view === "about") views.about.render(els.aboutRoot, ctx);
  }

  // Seule « Année par année » dépend des années cochées ; les deux autres vues prennent tout le journal.
  function renderTrends(ctx) {
    const mode = state.trendMode;
    for (const button of els.trendModes.children) {
      button.setAttribute("aria-pressed", button.dataset.trendMode === mode ? "true" : "false");
    }
    els.trendsIntro.textContent = ctx.tr.t({ years: "trendsIntro", all: "trendsIntroAll", links: "trendsIntroLinks" }[mode]);
    els.trendYears.hidden = mode !== "years";
    els.trendYearPanels.hidden = mode !== "years";
    els.trendAll.hidden = mode !== "all";
    els.trendLinks.hidden = mode !== "links";
    if (mode === "years") views.trends.render(els, ctx);
    if (mode === "all") views.allYears.render(els.trendAll, ctx);
    if (mode === "links") views.links.render(els.trendLinks, ctx);
  }

  // Sans les colonnes d’années et de détail quand la vue ne s’en sert pas.
  function updateLayout() {
    const { view, trendMode } = state;
    const byYear = view === "trends" && trendMode === "years";
    els.workspace.classList.toggle("trends-active", byYear);
    els.workspace.classList.toggle("compare-active", view !== "journal" && !byYear);
  }

  function render() {
    applyStaticLanguage();
    if (!state.days.length) return;
    const ctx = buildContext();
    views.tooltip.refresh(ctx);
    views.sync.refresh(ctx);
    views.recap.refresh(ctx);
    views.years.render(els, ctx);
    views.journal.render(els, ctx);
    views.overview.render(els.yearOverview, ctx);
    views.panel.render(els, ctx);
    renderDisc();
    renderView(ctx);
  }

  function pickDefaultDate(days) {
    const first = days.find(day => day.status === STATUS.FULL) || days[0];
    return first ? first.date : null;
  }

  function loadText(text, sourceLabel = null) {
    const days = csv.parse(text);
    state.days = days;
    state.notes = notes.resolve(days);
    state.loadError = null;
    state.sourceLabel = sourceLabel;
    state.years = [...new Set(days.map(day => day.year))].sort((a, b) => a - b);
    const thisYear = new Date().getFullYear();
    const initialYear = state.years.includes(thisYear) ? thisYear : state.years.at(-1);
    state.selectedYears = new Set([initialYear]);
    state.month = "all";
    state.selectedDate = pickDefaultDate(days.filter(day => day.year === initialYear));
    render();
  }

  function restoreYearFocus(year, filterHasFocus) {
    const selector = filterHasFocus
      ? `.year-filter-option input[data-year="${year}"]`
      : `.year-link[data-year="${year}"]`;
    document.querySelector(selector)?.focus({ preventScroll: true });
  }

  function toggleYear(year, filterHasFocus) {
    const tr = translator();
    if (state.selectedYears.has(year) && state.selectedYears.size === 1) {
      setToast(tr.t("atLeastOneYear"));
      views.years.render(els, buildContext());
      restoreYearFocus(year, filterHasFocus);
      return;
    }

    if (state.selectedYears.has(year)) state.selectedYears.delete(year);
    else state.selectedYears.add(year);

    state.month = "all";
    const currentYear = state.selectedDate ? Number(state.selectedDate.slice(0, 4)) : null;
    if (!state.selectedYears.has(currentYear)) {
      const selectedDays = state.days.filter(day => state.selectedYears.has(day.year));
      state.selectedDate = pickDefaultDate(selectedDays);
    }

    render();
    restoreYearFocus(year, filterHasFocus);
    els.yearMapRail.scrollTop = 0;
  }

  function selectDate(date, scrollToRow = false, monthReset = false) {
    if (views.editor.isOpen() && views.editor.date() !== date) {
      if (!views.editor.canLeave()) return;
      views.editor.close();
    }
    state.selectedDate = date;
    const ctx = buildContext();
    if (monthReset) {
      views.journal.renderTable(els, ctx);
    } else {
      dom.selectDate(els.tableBody, ".day-row", date);
    }
    dom.selectDate(els.yearOverview, ".overview-day", date);
    views.panel.renderDay(els.dayDetail, ctx);
    views.disc.select(ctx);

    if (scrollToRow) {
      requestAnimationFrame(() => {
        els.tableBody.querySelector(`.day-row[data-date="${date}"]`)?.scrollIntoView({
          block: views.editor.isOpen() ? "nearest" : "center",
          behavior: "smooth"
        });
      });
    }
  }

  function showView(view) {
    state.view = view;
    for (const tab of document.querySelectorAll(".nav-tab[data-view]")) {
      const active = tab.dataset.view === view;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    }
    els.journalView.hidden = view !== "journal";
    els.trendsView.hidden = view !== "trends";
    els.compareView.hidden = view !== "compare";
    els.giveView.hidden = view !== "give";
    els.aboutView.hidden = view !== "about";
    updateLayout();
    if (state.days.length || view === "about") renderView(buildContext());
  }

  // Affiche une date même si son année n’était pas cochée.
  function revealDate(date) {
    const year = Number(date.slice(0, 4));
    if (state.years.includes(year) && !state.selectedYears.has(year)) {
      state.selectedYears.add(year);
      render();
    }
    const monthReset = Number(date.slice(5, 7)) !== Number(state.month) && resetMonthFilter();
    selectDate(date, true, monthReset);
  }

  function openEditor(date) {
    // Le 1er janvier, la nouvelle année n’est pas encore dans le fichier.
    const day = state.days.find(item => item.date === date)
      || { date, hours: Array(config.HOURS).fill(""), alcohol: "NA", redMeat: "NA" };
    views.editor.open(els.dayDetail, buildContext(), day, {
      onClose: () => views.panel.renderDay(els.dayDetail, buildContext()),
      onSaved
    });
  }

  function fillToday() {
    if (!state.days.length) {
      setToast(translator().t("importPrompt"));
      return;
    }
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
    if (views.editor.isOpen() && views.editor.date() !== date && !views.editor.canLeave()) return;
    const alreadyOpen = views.editor.date() === date;
    if (!alreadyOpen) views.editor.close();
    showView("journal");
    revealDate(date);
    if (!alreadyOpen) openEditor(date);
    // Fenêtre étroite : le panneau est sous le tableau, on y descend.
    if (window.innerWidth <= 1000) {
      requestAnimationFrame(() => els.dayDetail.parentElement.scrollIntoView({ block: "start" }));
    }
  }

  // Le serveur vient de mettre le CSV à jour : on le relit pour que tous les écrans suivent.
  async function reloadData() {
    const response = await fetch(DATA_URL);
    state.days = csv.parse(await response.text());
    state.notes = notes.resolve(state.days);
    state.years = [...new Set(state.days.map(item => item.year))].sort((a, b) => a - b);
    state.sourceLabel = null;
  }

  async function onSynced() {
    await reloadData();
    render();
    setToast(translator().t("syncDone"));
  }

  async function onSaved(day) {
    await reloadData();
    state.selectedYears.add(Number(day.date.slice(0, 4)));
    state.selectedDate = day.date;
    render();
    setToast(translator().t("editSaved"));
  }

  function bindEvents() {
    for (const button of document.querySelectorAll(".nav-tab[data-view]")) {
      button.addEventListener("click", () => {
        const { view } = button.dataset;
        if (!["journal", "give", "about"].includes(view) && !state.days.length) setToast(translator().t("importPrompt"));
        else showView(view);
      });
    }

    els.trendModes.addEventListener("click", event => {
      const button = event.target.closest("[data-trend-mode]");
      if (!button) return;
      state.trendMode = button.dataset.trendMode;
      updateLayout();
      renderTrends(buildContext());
    });

    els.fillDay.addEventListener("click", fillToday);
    els.syncButton.addEventListener("click", () => views.sync.open(buildContext(), { onSynced }));
    els.recapButton.addEventListener("click", () => {
      if (state.days.length) views.recap.open(buildContext(), Math.max(...state.selectedYears));
      else setToast(translator().t("importPrompt"));
    });
    els.dayDetail.addEventListener("click", event => {
      const button = event.target.closest("[data-edit-day]");
      if (button) openEditor(button.dataset.editDay);
    });

    for (const button of els.detailTabs) {
      button.addEventListener("click", () => {
        state.panel = button.dataset.panel;
        if (state.days.length) views.panel.render(els, buildContext());
      });
    }

    els.yearList.addEventListener("click", event => {
      const button = event.target.closest(".year-link[data-year]");
      if (button) toggleYear(Number(button.dataset.year), false);
    });

    els.yearFilterOptions.addEventListener("change", event => {
      const input = event.target.closest("input[data-year]");
      if (input) toggleYear(Number(input.dataset.year), true);
    });

    els.tableBody.addEventListener("click", event => {
      const row = event.target.closest(".day-row[data-date]");
      if (row) selectDate(row.dataset.date, false, false);
    });

    els.tableBody.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const row = event.target.closest(".day-row[data-date]");
      if (!row) return;
      event.preventDefault();
      selectDate(row.dataset.date, false, false);
    });

    els.yearOverview.addEventListener("click", event => {
      const button = event.target.closest(".overview-day[data-date]");
      if (!button) return;
      selectDate(button.dataset.date, true, resetMonthFilter());
    });

    els.month.addEventListener("change", () => {
      state.month = els.month.value;
      if (state.days.length) views.journal.renderTable(els, buildContext());
    });

    els.languageToggle.addEventListener("click", () => {
      state.language = state.language === "fr" ? "en" : "fr";
      writeStorage(STORAGE.language, state.language);
      if (state.days.length) render();
      else {
        applyStaticLanguage();
        renderView(buildContext());
      }
    });

    els.csvFile.addEventListener("change", async event => {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      try {
        loadText(await file.text(), file.name);
        setToast(translator().t("imported"));
      } catch (error) {
        // Si des données sont déjà affichées, on les conserve et on signale l’erreur dans le toast.
        if (state.days.length) setToast(errorMessage(error, translator()));
        else showLoadError(error);
      }
    });
  }

  function init() {
    applyTheme(state.theme);
    applyStaticLanguage();
    bindEvents();
    bindStyleMenu();
    els.loadMessage.textContent = translator().t("loading");
    fetch(DATA_URL)
      .then(response => {
        if (!response.ok) throw new Error(translator().t("csvNotFound"));
        return response.text();
      })
      .then(text => loadText(text))
      .catch(showLoadError);
  }

  init();
})(globalThis.MyYear ??= {});
