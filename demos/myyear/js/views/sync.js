(function (app) {
  "use strict";

  // Fenêtre de synchronisation Sheet -> app. Rien ne change avant le bouton « Mettre à jour ».
  const API = "/api/sync";
  const LIMIT = 60;
  const UNKNOWN_LIMIT = 10;

  let dialog = null;
  let parts = null;
  let ctx = null;
  let handlers = null;
  let opener = null;
  let view = { status: "loading" };
  let ticket = 0; // une réponse d’un ancien ticket arrive après la fermeture : on l’ignore

  const el = (...args) => app.dom.el(...args);
  const t = (key, values = {}) => ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
  // Clé « …One » pour le singulier.
  const counted = (key, count) => t(count === 1 ? `${key}One` : key, { count });

  async function request(options) {
    let response;
    let reply;
    try {
      response = await fetch(API, options);
      reply = await response.json();
    } catch {
      throw { code: "no_server" };
    }
    if (!response.ok) throw { code: reply.error || "script", detail: reply.message };
    return reply;
  }

  async function load() {
    const mine = ++ticket;
    show({ status: "loading" });
    try {
      const data = await request();
      if (mine === ticket) show({ status: data.changes.length ? "changes" : "current", data });
    } catch (error) {
      if (mine === ticket) show({ status: "error", code: error.code, detail: error.detail });
    }
  }

  async function apply() {
    const mine = ++ticket;
    const { token } = view.data;
    show({ ...view, status: "applying" });
    let applied;
    try {
      ({ applied } = await request({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token })
      }));
    } catch (error) {
      if (mine === ticket) show({ status: "error", code: error.code, detail: error.detail });
      return;
    }
    if (mine === ticket) dialog.close();
    // Même fenêtre fermée entre-temps, le fichier a changé : l’app doit le relire.
    await handlers.onSynced?.(applied);
  }

  /* ---------- Affichage ---------- */

  function errorText() {
    const key = [`syncError_${view.code}`, `editError_${view.code}`].find(name => ctx.tr.t(name) !== name);
    return t(key || "syncError_script", { name: view.detail, year: "" });
  }

  function statusText() {
    const { status, data } = view;
    if (status === "loading") return t("syncLoading");
    if (status === "applying") return t("syncApplying");
    if (status === "error") return errorText();
    if (status === "changes") return counted("syncCount", data.changes.length);
    return t(data.unknown.length || data.skipped.length ? "syncUpToDateRead" : "syncUpToDate");
  }

  const value = flag => ctx.tr.t(flag === "1" ? "yes" : flag === "0" ? "no" : "na");
  const hourName = code => (code ? ctx.tr.activity(code) : ctx.tr.t("notEntered"));

  function line(item) {
    if (item.kind === "note") {
      return item.from
        ? t("syncLine", { label: t("note"), before: item.from, after: item.to || t("noNote") })
        : t("syncNote", { note: item.to });
    }
    if (item.kind !== "hours") {
      return t("syncLine", { label: t(item.kind), before: value(item.from), after: value(item.to) });
    }
    const start = ctx.fmt.hour(item.start);
    const label = item.end - item.start === 1 ? `${start}h` : t("syncRange", { start, end: ctx.fmt.hour(item.end) });
    return t("syncLine", { label, before: hourName(item.from), after: hourName(item.to) });
  }

  function dayItem(change) {
    return el(
      "li",
      { className: "sync-day" },
      el("h3", { text: ctx.fmt.longDate(change.date) }),
      el("ul", null, app.syncChanges.describe(change).map(item => el("li", { text: line(item) })))
    );
  }

  function warning(changes) {
    const lost = changes.filter(app.syncChanges.losesHours).length;
    return lost ? el("p", { className: "sync-warning", text: counted("syncLoss", lost) }) : null;
  }

  function changeList(changes) {
    const rest = changes.length - LIMIT;
    return el(
      "div",
      { className: "sync-list", attrs: { tabindex: "0", role: "region", "aria-label": t("syncListLabel") } },
      el("ul", { className: "sync-days" }, changes.slice(0, LIMIT).map(dayItem)),
      rest > 0 ? el("p", { className: "sync-more", text: counted("syncMore", rest) }) : null
    );
  }

  function notes({ unknown, skipped, noNotes }) {
    const rest = unknown.length - UNKNOWN_LIMIT;
    return [
      noNotes ? el("p", { className: "sync-note", text: t("syncNoNotes") }) : null,
      unknown.length ? el(
        "div",
        { className: "sync-note" },
        el("p", { text: counted("syncUnknown", unknown.length) }),
        el("ul", null, unknown.slice(0, UNKNOWN_LIMIT).map(({ date, name }) =>
          el("li", { text: t("syncUnknownDay", { date: ctx.fmt.longDate(date), name }) }))),
        rest > 0 ? el("p", { text: counted("syncMore", rest) }) : null
      ) : null,
      skipped.length ? el("p", { className: "sync-note", text: t("syncSkipped", { names: skipped.join(", ") }) }) : null
    ];
  }

  function draw() {
    const { status, data, code } = view;
    const changes = status === "changes" || status === "applying" ? data.changes : [];
    const busy = status === "loading" || status === "applying";
    parts.title.textContent = t("syncTitle");
    parts.status.textContent = statusText();
    parts.status.classList.toggle("is-problem", status === "error");
    parts.body.replaceChildren(...[
      changes.length ? warning(changes) : null,
      changes.length ? changeList(changes) : null,
      data ? notes(data) : null
    ].flat().filter(Boolean));
    dialog.setAttribute("aria-busy", busy ? "true" : "false");
    parts.cancel.textContent = t(changes.length ? "syncCancel" : "editCancel");
    parts.cancel.disabled = status === "applying";
    parts.retry.textContent = t("editRetry");
    parts.retry.hidden = status !== "error" || code === "not_linked";
    parts.apply.hidden = !changes.length;
    parts.apply.disabled = status === "applying";
    parts.apply.textContent = changes.length ? counted("syncApply", changes.length) : "";
  }

  function show(next) {
    view = next;
    draw();
    // Un bouton disparu ou désactivé ne doit pas faire perdre le clavier.
    const active = document.activeElement;
    if (dialog.open && (!dialog.contains(active) || active.disabled || active.hidden)) {
      (parts.cancel.disabled ? dialog : parts.cancel).focus();
    }
  }

  function button(className, onClick) {
    const node = el("button", { className: `sync-button ${className}`, attrs: { type: "button" } });
    node.addEventListener("click", onClick);
    return node;
  }

  function create() {
    parts = {
      title: el("h2", { attrs: { id: "sync-title" } }),
      status: el("p", { className: "sync-status", attrs: { role: "status" } }),
      body: el("div", { className: "sync-body" }),
      cancel: button("", () => dialog.close()),
      retry: button("is-primary", load),
      apply: button("is-primary", apply)
    };
    dialog = el(
      "dialog",
      { className: "sync-dialog", attrs: { "aria-labelledby": "sync-title", tabindex: "-1" } },
      parts.title,
      parts.status,
      parts.body,
      el("div", { className: "sync-actions" }, parts.cancel, parts.retry, parts.apply)
    );
    // Échap ferme, sauf pendant l’écriture.
    dialog.addEventListener("cancel", event => {
      if (view.status === "applying") event.preventDefault();
    });
    dialog.addEventListener("close", () => {
      if (dialog.open) return; // déjà rouverte
      ticket++;
      if (opener?.isConnected) opener.focus();
    });
    document.body.append(dialog);
  }

  function open(context, callbacks = {}) {
    ctx = context;
    handlers = callbacks;
    if (!dialog) create();
    if (dialog.open) return;
    opener = document.activeElement;
    view = { status: "loading" };
    draw();
    dialog.showModal();
    load();
  }

  // Changement de langue : on réécrit les textes sans relire le Sheet.
  function refresh(context) {
    ctx = context;
    if (dialog?.open) draw();
  }

  app.views = app.views || {};
  app.views.sync = { open, refresh };
})(globalThis.MyYear ??= {});
