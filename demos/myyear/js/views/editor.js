(function (app) {
  "use strict";

  // Saisie d’une journée, à la place du détail du jour. Rien n’est envoyé avant « Enregistrer ».
  // La journée est lue dans le Google Sheet à l’ouverture : on part toujours de sa version actuelle.
  const API = "/api/day";
  const LOCAL_ERRORS = ["not_linked", "no_server"]; // on peut essayer l’écran, sans enregistrer
  const NEXT_FLAG = { 0: "1", 1: "0" };

  let edit = null;
  let tool = "SL";
  let stroke = null;   // geste en cours : { from, before }
  let panel = null;
  let ctx = null;
  let handlers = null;

  const el = (...args) => app.dom.el(...args);
  const t = (key, values = {}) => ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const copy = day => ({ hours: [...day.hours], alcohol: day.alcohol, redMeat: day.redMeat });
  const same = (a, b) => a.alcohol === b.alcohol && a.redMeat === b.redMeat && a.hours.every((code, i) => code === b.hours[i]);

  const isOpen = () => Boolean(edit);
  const isDirty = () => Boolean(edit) && !same(edit.draft, edit.base);
  const isReady = () => edit.status === "ready" || LOCAL_ERRORS.includes(edit.status);

  /* ---------- Échanges avec le serveur local ---------- */

  async function request(url, options) {
    let response;
    let reply;
    try {
      response = await fetch(url, options);
      reply = await response.json();
    } catch {
      throw { code: "no_server" };
    }
    if (!response.ok) throw { code: reply.error || "script", day: reply.day, detail: reply.message };
    return reply.day;
  }

  async function load() {
    const current = edit;
    current.status = "loading";
    current.failedSave = false;
    refresh();
    try {
      const day = await request(`${API}?date=${current.date}`);
      current.base = copy(day);
      current.draft = copy(day);
      current.undo = [];
      current.status = "ready";
    } catch (error) {
      current.status = error.code;
      current.detail = error.detail;
    }
    if (edit === current) refresh();
  }

  async function save(force = false) {
    const current = edit;
    current.status = "saving";
    refresh();
    try {
      const day = await request(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date: current.date, day: current.draft, base: current.base, force })
      });
      edit = null;
      await handlers.onSaved(day);
    } catch (error) {
      current.status = error.code || "script";
      current.failedSave = true;
      current.detail = error.detail;
      current.remote = error.day;
      refresh();
    }
  }

  /* ---------- Modification du brouillon ---------- */

  function remember() {
    edit.undo.push(copy(edit.draft));
  }

  // Remplit de l’heure de départ à l’heure survolée ; revenir en arrière rétablit les heures quittées.
  function paint(to) {
    const [first, last] = [Math.min(stroke.from, to), Math.max(stroke.from, to)];
    edit.draft.hours = stroke.before.map((code, hour) => (hour >= first && hour <= last ? tool : code));
    updateHours();
  }

  function hourAt(event) {
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest(".edit-hour");
    return cell && panel.contains(cell) ? Number(cell.dataset.hour) : null;
  }

  function onPointerDown(event) {
    const cell = event.target.closest(".edit-hour");
    if (!cell || event.button !== 0 || !edit || !isReady()) return;
    remember();
    stroke = { from: Number(cell.dataset.hour), before: [...edit.draft.hours] };
    paint(stroke.from);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endStroke);
    window.addEventListener("pointercancel", endStroke);
  }

  function onPointerMove(event) {
    const hour = hourAt(event);
    if (stroke && hour !== null) paint(hour);
  }

  function endStroke() {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endStroke);
    window.removeEventListener("pointercancel", endStroke);
    stroke = null;
    dropUselessUndo();
    updateFooter();
  }

  function dropUselessUndo() {
    if (edit?.undo.length && same(edit.undo.at(-1), edit.draft)) edit.undo.pop();
  }

  function close() {
    edit = null;
    handlers.onClose();
  }

  // Renvoie false si la personne préfère garder sa saisie en cours.
  function canLeave() {
    if (edit?.status === "saving") return false;
    return !isDirty() || window.confirm(t("editDiscard"));
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !edit) return;
    const { dataset } = button;
    if (dataset.tool !== undefined) {
      tool = dataset.tool;
      for (const item of panel.querySelectorAll("[data-tool]")) {
        item.setAttribute("aria-pressed", item.dataset.tool === tool ? "true" : "false");
      }
    } else if (dataset.hour !== undefined) {
      // Souris et doigt passent par onPointerDown ; ici, seulement Entrée et Espace.
      if (event.detail !== 0 || !isReady()) return;
      remember();
      edit.draft.hours[Number(dataset.hour)] = tool;
      dropUselessUndo();
      updateHours();
      updateFooter();
    } else if (dataset.flag) {
      remember();
      edit.draft[dataset.flag] = NEXT_FLAG[edit.draft[dataset.flag]];
      refresh(`[data-flag="${dataset.flag}"]`);
    } else if (dataset.action === "undo") {
      edit.draft = edit.undo.pop();
      refresh('[data-action="undo"]');
    } else if (dataset.action === "cancel") {
      if (canLeave()) close();
    } else if (dataset.action === "save") {
      save();
    } else if (dataset.action === "force") {
      save(true);
    } else if (dataset.action === "reload") {
      load();
    }
  }

  // Flèches : une heure plus haut ou plus bas, ou l’autre colonne.
  function onKeydown(event) {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -12, ArrowRight: 12 }[event.key];
    const cell = event.target.closest(".edit-hour");
    if (!step || !cell) return;
    event.preventDefault();
    panel.querySelector(`[data-hour="${Number(cell.dataset.hour) + step}"]`)?.focus();
  }

  /* ---------- Affichage ---------- */

  function hourName(code) {
    return code ? ctx.tr.activity(code) : ctx.tr.t("notEntered");
  }

  function hourCell(hour) {
    return el(
      "button",
      { className: "day-run edit-hour", dataset: { hour }, attrs: { type: "button", disabled: !isReady() } },
      el("span", { className: "day-run-hour", text: `${ctx.fmt.hour(hour)}h` }),
      el("span", { className: "day-run-block" }, el("span", { className: "day-run-name" }))
    );
  }

  function updateHours() {
    for (const cell of panel.querySelectorAll(".edit-hour")) {
      const hour = Number(cell.dataset.hour);
      const code = edit.draft.hours[hour];
      cell.classList.toggle("is-blank", !code);
      cell.classList.toggle("is-changed", code !== edit.base.hours[hour]);
      if (code) cell.style.setProperty("--activity-tone", ctx.activityColor(code));
      cell.querySelector(".day-run-name").textContent = hourName(code);
      cell.title = hourName(code);
      cell.setAttribute("aria-label", `${ctx.fmt.hour(hour)}h · ${hourName(code)}`);
    }
  }

  function palette() {
    const { ACTIVITY_CODES } = app.config;
    return el(
      "div",
      { className: "edit-palette", attrs: { role: "group", "aria-label": t("editPalette") } },
      [...ACTIVITY_CODES, ""].map(code => el(
        "button",
        {
          className: `edit-tool${code ? "" : " is-eraser"}`,
          dataset: { tool: code },
          style: code ? { "--activity-tone": ctx.activityColor(code) } : null,
          attrs: { type: "button", "aria-pressed": code === tool ? "true" : "false" }
        },
        el("i", { attrs: { "aria-hidden": "true" } }),
        el("span", { text: code ? ctx.tr.activity(code) : t("editErase") })
      ))
    );
  }

  function flagToggle(name, icon) {
    const value = edit.draft[name];
    return el(
      "button",
      {
        className: "flag-card edit-flag",
        dataset: { flag: name },
        attrs: { type: "button", "aria-pressed": value === "1" ? "true" : "false", disabled: value === "NA" || !isReady() }
      },
      el("span", { className: "flag-icon", text: icon, attrs: { "aria-hidden": "true" } }),
      el("span", { text: ctx.tr.t(name) }),
      el("span", { className: "flag-value", text: ctx.tr.t(value === "1" ? "yes" : value === "0" ? "no" : "na") })
    );
  }

  function action(name, text, className = "") {
    return el("button", { className: `edit-action ${className}`, text, dataset: { action: name }, attrs: { type: "button" } });
  }

  function message() {
    const { status } = edit;
    if (status === "ready") return null;
    if (status === "loading" || status === "saving") {
      return el("p", { className: "edit-message", text: t(status === "loading" ? "editLoading" : "editSaving") });
    }
    const buttons = [];
    if (status === "conflict") buttons.push(action("force", t("editForce")), action("reload", t("editReload")));
    else if (edit.failedSave) buttons.push(action("save", t("editRetry")));
    else if (status !== "not_linked") buttons.push(action("reload", t("editRetry")));
    const key = `editError_${status}`;
    const text = ctx.tr.t(key) === key ? t("editError_script") : t(key, { name: edit.detail, year: edit.date.slice(0, 4) });
    return el(
      "div",
      { className: "edit-message is-problem" },
      el("p", { text }),
      buttons.length ? el("div", { className: "edit-message-actions" }, buttons) : null
    );
  }

  function updateFooter() {
    if (!edit) return;
    const { draft, base, status, undo } = edit;
    const filled = draft.hours.filter(Boolean).length;
    const replaced = base.hours.filter((code, hour) => code && code !== draft.hours[hour]).length;
    const footer = panel.querySelector(".edit-footer");
    const count = t("editCount", { count: filled });
    footer.querySelector(".edit-count").textContent = replaced ? `${count} · ${t("editReplace", { count: replaced })}` : count;
    footer.querySelector('[data-action="undo"]').disabled = !undo.length || !isReady();
    const button = footer.querySelector('[data-action="save"]');
    button.disabled = status !== "ready" || !isDirty();
    footer.querySelector('[data-action="cancel"]').disabled = status === "saving";
  }

  function render(container, next) {
    ctx = next;
    if (panel !== container) {
      panel = container;
      panel.addEventListener("pointerdown", onPointerDown);
      panel.addEventListener("click", onClick);
      panel.addEventListener("keydown", onKeydown);
    }
    const part = (title, first) => el(
      "section",
      { className: "day-part" },
      el("h3", { className: "day-part-title", text: ctx.tr.t(title) }),
      el("div", { className: "day-runs" }, Array.from({ length: 12 }, (_, i) => hourCell(first + i)))
    );
    panel.replaceChildren(el(
      "div",
      { className: `day-editor${isReady() ? "" : " is-waiting"}`, attrs: { "aria-busy": isReady() ? "false" : "true" } },
      el("h2", { className: "detail-date", text: ctx.fmt.longDate(edit.date).replace(/\s\d{4}$/, "") }),
      el("div", { attrs: { role: "status" } }, message()),
      el("p", { className: "edit-help", text: t("editHelp") }),
      palette(),
      el("div", { className: "day-parts" }, part("morning", 0), part("evening", 12)),
      el("div", { className: "flag-grid" }, flagToggle("alcohol", "🍺"), flagToggle("redMeat", "🥩")),
      el(
        "div",
        { className: "edit-footer" },
        el("span", { className: "edit-count" }),
        action("undo", t("editUndo"), "is-link"),
        action("cancel", t("editCancel")),
        action("save", t("editSave"), "is-primary")
      )
    ));
    updateHours();
    updateFooter();
  }

  function refresh(focusSelector) {
    if (!edit || !panel) return;
    const { scrollTop } = panel.parentElement;
    render(panel, ctx);
    panel.parentElement.scrollTop = scrollTop;
    if (focusSelector) panel.querySelector(focusSelector)?.focus({ preventScroll: true });
  }

  // day : journée connue de l’app, affichée en attendant la réponse du Sheet.
  function open(container, context, day, callbacks) {
    handlers = callbacks;
    edit = { date: day.date, base: copy(day), draft: copy(day), undo: [], status: "loading" };
    render(container, context);
    load();
  }

  window.addEventListener("beforeunload", event => {
    if (isDirty()) event.preventDefault();
  });

  app.views = app.views || {};
  app.views.editor = { open, render, isOpen, canLeave, close: () => { edit = null; }, date: () => edit?.date };
})(globalThis.MyYear ??= {});
