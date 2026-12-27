(function (app) {
  "use strict";

  // Infobulle commune : date, détail de la case survolée et note du jour.
  // Elle double des textes déjà accessibles (aria-label, panneau du jour) : les lecteurs d’écran l’ignorent.
  const TARGETS = ".day-row[data-date], .overview-day[data-date]";
  const GAP = 16;
  const EDGE = 8;

  let box = null;
  let ctx = null;
  let key = "";
  let hovered = null; // dernier jour survolé
  let size = { width: 0, height: 0 };

  function hide() {
    if (!key) return;
    key = "";
    box.classList.remove("is-visible");
  }

  function place(x, y) {
    const { width, height } = size;
    const left = x + GAP + width + EDGE > window.innerWidth ? x - GAP - width : x + GAP;
    const top = y + GAP + height + EDGE > window.innerHeight ? y - GAP - height : y + GAP;
    box.style.transform = `translate(${Math.max(EDGE, left)}px, ${Math.max(EDGE, top)}px)`;
  }

  function show(date, detail, event) {
    const next = `${date}|${detail}`;
    if (next !== key) {
      const { el } = app.dom;
      const note = ctx.notes.get(date);
      key = next;
      box.replaceChildren(...[
        el("span", { className: "tooltip-date", text: ctx.fmt.longDate(date) }),
        detail ? el("span", { text: detail }) : null,
        note ? el("strong", { className: "tooltip-note", text: note }) : null
      ].filter(Boolean));
      size = { width: box.offsetWidth, height: box.offsetHeight };
      box.classList.add("is-visible");
    }
    place(event.clientX, event.clientY);
  }

  // Heure survolée dans une ligne du journal.
  function hourDetail(event) {
    const cell = event.target.closest(".hours-cell");
    if (!cell) return "";
    const { tr, fmt } = ctx;
    const { HOURS, STATUS, ACTIVITY_SOURCE } = app.config;
    const box = cell.getBoundingClientRect();
    const hour = Math.max(0, Math.min(HOURS - 1, Math.floor(((event.clientX - box.left) / box.width) * HOURS)));
    const day = dayOf(cell.parentElement.dataset.date);
    const code = day.hours[hour];
    if (!code) return `${fmt.hour(hour)}h · ${tr.t(day.status === STATUS.FUTURE ? "future" : "notEntered")}`;
    const source = tr.lang === "fr" && ACTIVITY_SOURCE[code] ? ` (${ACTIVITY_SOURCE[code]})` : "";
    return `${fmt.hour(hour)}h · ${tr.activity(code)}${source}`;
  }

  function dayOf(date) {
    if (hovered?.date !== date) hovered = ctx.days.find(day => day.date === date);
    return hovered;
  }

  function onMove(event) {
    if (event.pointerType === "touch" || !ctx) return;
    const target = event.target.closest?.(TARGETS);
    if (target) show(target.dataset.date, target.dataset.tip || hourDetail(event), event);
    // Les dessins (disque, mosaïque) appellent show et hide eux-mêmes.
    else if (!event.target.closest?.("[data-own-tip]")) hide();
  }

  function refresh(next) {
    ctx = next;
    hovered = null;
    if (!box) {
      box = app.dom.el("div", { className: "tooltip", attrs: { "aria-hidden": "true" } });
      document.body.append(box);
      document.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", hide);
      document.addEventListener("scroll", hide, { passive: true, capture: true });
    }
    hide();
  }

  app.views = app.views || {};
  app.views.tooltip = { refresh, show, hide };
})(globalThis.MyYear ??= {});
