(function (app) {
  "use strict";

  const SWEEP_MS = 1100;

  let ui = null;          // éléments DOM réutilisés
  let ctx = null;
  let onSelect = () => {};
  let year = 0;
  let count = 365;
  let byIndex = [];       // jours de l'année affichée, indexés par position
  let palette = null;
  let size = 0;
  let cache = null;       // { key, days, canvas }
  let hover = null;       // { dayIndex, hour }
  let frame = 0;
  let observer = null;
  let revealPending = true;
  let sweepStart = null;  // null = pas de balayage, 0 = à démarrer

  const geo = () => app.discGeometry;

  function build(section) {
    const { el } = app.dom;
    const canvas = el("canvas", { attrs: { "aria-hidden": "true" } });
    const wrap = el("div", { className: "year-disc-wrap", dataset: { ownTip: "" }, attrs: { role: "slider", tabindex: "0" } }, canvas);
    const number = el("strong", { className: "year-disc-number" });
    const date = el("span", { className: "year-disc-date" });
    const info = el("span", { className: "year-disc-info" });
    const centre = el("div", { className: "year-disc-centre", attrs: { "aria-hidden": "true" } }, number, date, info);
    const stage = el("div", { className: "year-disc-stage" }, wrap, centre);
    const years = el("div", { className: "year-disc-years", attrs: { role: "group" } });
    section.replaceChildren(years, stage);
    ui = { section, years, stage, wrap, canvas, centre, number, date, info };
    cache = null;

    wrap.addEventListener("click", event => {
      const hit = hitFromEvent(event);
      finishSweep();
      const day = hit && byIndex[hit.dayIndex];
      if (day) onSelect(day.date);
    });
    wrap.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      setHover(hitFromEvent(event));
      // La date et l’heure sont déjà au centre : l’infobulle ne sert qu’aux notes.
      const day = hover && byIndex[hover.dayIndex];
      if (day && ctx.notes.has(day.date)) app.views.tooltip.show(day.date, "", event);
      else app.views.tooltip.hide();
    });
    wrap.addEventListener("pointerleave", () => setHover(null));
    wrap.addEventListener("keydown", onKey);
    years.addEventListener("click", event => {
      const button = event.target.closest("button[data-year]");
      if (!button) return;
      const target = Number(button.dataset.year);
      const wanted = geo().sameDayInYear(ctx.state.selectedDate, target);
      const days = ctx.days.filter(day => day.year === target);
      const day = days.find(item => item.date >= wanted) || days[days.length - 1];
      if (day) onSelect(day.date);
    });
  }

  function hitFromEvent(event) {
    const box = ui.canvas.getBoundingClientRect();
    return geo().hitTest(event.clientX - box.left, event.clientY - box.top, box.width, count);
  }

  function setHover(hit) {
    if (hit && !byIndex[hit.dayIndex]) hit = null;
    if (hit?.dayIndex === hover?.dayIndex && hit?.hour === hover?.hour) return;
    hover = hit;
    updateCentre();
    schedule();
  }

  function onKey(event) {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let index = geo().dayIndex(ctx.state.selectedDate);
    if (event.key in steps) index += steps[event.key];
    else if (event.key === "Home") index = 0;
    else if (event.key === "End") index = count - 1;
    else return;
    event.preventDefault();
    finishSweep();
    hover = null;
    const day = byIndex[Math.max(0, Math.min(count - 1, index))];
    if (day && day.date !== ctx.state.selectedDate) onSelect(day.date);
  }

  function readPalette() {
    const style = getComputedStyle(document.body);
    const read = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    const muted = read("--muted", "#777777");
    return {
      muted,
      ink: read("--ink", "#222222"),
      line: read("--line", "#cccccc"),
      paper: read("--paper", "#ffffff"),
      surface: read("--surface", "#ffffff"),
      coral: read("--coral", "#e58168"),
      ray: read("--yellow", read("--coral", "#f1d27b")),
      font: read("--font-ui", "system-ui, sans-serif"),
      activities: Object.fromEntries(
        app.config.ACTIVITY_CODES.map(code => [code, read(`--activity-${code}`, muted)])
      )
    };
  }

  // Recharge l'année de la date sélectionnée.
  function loadYear() {
    year = Number(ctx.state.selectedDate.slice(0, 4));
    count = geo().daysInYear(year);
    byIndex = new Array(count);
    for (const day of ctx.days) {
      if (day.year === year) byIndex[geo().dayIndex(day.date)] = day;
    }
  }

  function renderYears() {
    const { el } = app.dom;
    const years = [...ctx.state.selectedYears].sort((a, b) => a - b);
    ui.years.hidden = years.length < 2;
    if (ui.years.dataset.years !== years.join()) {
      ui.years.dataset.years = years.join();
      ui.years.replaceChildren(...years.map(value =>
        el("button", { text: value, attrs: { type: "button", "data-year": value } })
      ));
    }
    for (const button of ui.years.children) {
      button.setAttribute("aria-pressed", Number(button.dataset.year) === year ? "true" : "false");
    }
  }

  function updateAria() {
    const index = geo().dayIndex(ctx.state.selectedDate);
    ui.wrap.setAttribute("aria-valuemin", "1");
    ui.wrap.setAttribute("aria-valuemax", String(count));
    ui.wrap.setAttribute("aria-valuenow", String(index + 1));
    ui.wrap.setAttribute("aria-valuetext", [ctx.fmt.longDate(ctx.state.selectedDate), ctx.notes.get(ctx.state.selectedDate)].filter(Boolean).join(" · "));
  }

  function updateCentre() {
    const { tr, fmt } = ctx;
    const { STATUS } = app.config;
    const day = byIndex[hover ? hover.dayIndex : geo().dayIndex(ctx.state.selectedDate)];
    const iso = day ? day.date : ctx.state.selectedDate;
    ui.number.textContent = String(Number(iso.slice(8)));
    ui.date.replaceChildren(
      app.dom.el("span", { text: tr.months[Number(iso.slice(5, 7)) - 1] }),
      app.dom.el("span", { text: fmt.shortWeekday(iso) })
    );

    const inactive = !day || day.status === STATUS.FUTURE || day.status === STATUS.MISSING_YEAR;
    if (hover && day) {
      const code = day.hours[hover.hour];
      const label = code ? tr.activity(code) : tr.t(inactive ? "future" : "notEntered");
      ui.info.textContent = `${fmt.hour(hover.hour)}:00 · ${label}`;
    } else if (!day || day.status === STATUS.FUTURE) {
      ui.info.textContent = tr.t("future");
    } else {
      ui.info.textContent = `${day.hours.filter(Boolean).length}/24 ${tr.t("hoursEntered")}`;
    }
  }

  function sector(g, radiusIn, radiusOut, from, to) {
    g.moveTo(g.center + radiusOut * Math.cos(from), g.center + radiusOut * Math.sin(from));
    g.arc(g.center, g.center, radiusOut, from, to);
    g.arc(g.center, g.center, radiusIn, to, from, true);
    g.closePath();
  }

  // Couleur avec repli si le canvas ne sait pas lire la valeur du thème.
  function paint(g, property, color) {
    g[property] = palette.muted;
    g[property] = color;
  }

  // Toutes les cases, dessinées une fois hors écran (un tracé par couleur).
  function cellsImage(dpr) {
    const key = [year, size, dpr, JSON.stringify(palette)].join("|");
    if (cache && cache.key === key && cache.days === ctx.days) return cache.canvas;

    const { STATUS } = app.config;
    const canvas = cache ? cache.canvas : document.createElement("canvas");
    canvas.width = canvas.height = Math.round(size * dpr);
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { center, inner, outer, ring } = geo().layout(size);
    g.center = center;
    const paths = new Map();
    const pathFor = name => {
      if (!paths.has(name)) paths.set(name, []);
      return paths.get(name);
    };

    for (let i = 0; i < count; i++) {
      const day = byIndex[i];
      const inactive = !day || day.status === STATUS.FUTURE || day.status === STATUS.MISSING_YEAR;
      for (let h = 0; h < 24; h++) {
        const code = day?.hours[h];
        pathFor(code ? `a:${code}` : inactive ? "off" : "blank").push([i, h]);
      }
    }

    for (const [name, cells] of paths) {
      const off = name === "off";
      const gap = Math.min(0.6, ring * 0.12);
      g.beginPath();
      for (const [i, h] of cells) {
        const radius = inner + h * ring;
        sector(g, radius, radius + ring - gap, geo().dayAngle(i, count), geo().dayAngle(i + 1, count));
      }
      if (off) {
        g.globalAlpha = 0.45;
        g.lineWidth = 0.4;
        paint(g, "strokeStyle", palette.line);
        g.stroke();
      } else {
        g.globalAlpha = name === "blank" ? 0.09 : 1;
        paint(g, "fillStyle", name === "blank" ? palette.muted : palette.activities[name.slice(2)] || palette.muted);
        g.fill();
      }
    }

    // Séparations de mois à travers les anneaux.
    g.globalAlpha = 0.55;
    g.lineWidth = 0.75;
    paint(g, "strokeStyle", palette.paper);
    g.beginPath();
    for (let month = 1; month <= 12; month++) {
      const angle = geo().dayAngle(monthStart(month), count);
      g.moveTo(center + inner * Math.cos(angle), center + inner * Math.sin(angle));
      g.lineTo(center + outer * Math.cos(angle), center + outer * Math.sin(angle));
    }
    g.stroke();
    g.globalAlpha = 1;

    cache = { key, days: ctx.days, canvas };
    return canvas;
  }

  function monthStart(month) {
    return geo().dayIndex(`${year}-${String(month).padStart(2, "0")}-01`);
  }

  // Abréviation usuelle de la langue : « Janv », « Oct », « Déc ».
  function shortMonth(month) {
    const text = new Date(Date.UTC(2024, month - 1, 1))
      .toLocaleDateString(ctx.tr.locale, { month: "short", timeZone: "UTC" })
      .replace(".", "");
    return text[0].toUpperCase() + text.slice(1);
  }

  function radial(g, center, angle, from, to) {
    g.moveTo(center + from * Math.cos(angle), center + from * Math.sin(angle));
    g.lineTo(center + to * Math.cos(angle), center + to * Math.sin(angle));
  }

  // Couronne : semaines, mois et repères horaires.
  function drawRim(g) {
    const { center, inner, outer, ring } = geo().layout(size);

    paint(g, "strokeStyle", palette.muted);
    g.lineWidth = 0.75;
    g.globalAlpha = 0.5;
    g.beginPath();
    for (let i = 0; i < count; i += 7) radial(g, center, geo().dayAngle(i, count), outer + 1.5, outer + 4);
    g.stroke();
    g.globalAlpha = 0.9;
    g.beginPath();
    for (let month = 1; month <= 12; month++) {
      radial(g, center, geo().dayAngle(monthStart(month), count), outer + 1, outer + 9);
    }
    g.stroke();
    g.globalAlpha = 1;

    g.font = `11px ${palette.font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    paint(g, "fillStyle", palette.muted);
    for (let month = 1; month <= 12; month++) {
      const label = shortMonth(month);
      const end = month === 12 ? count : monthStart(month + 1);
      const angle = geo().dayAngle((monthStart(month) + end) / 2, count);
      const half = g.measureText(label).width / 2;
      const radius = outer + 12 + Math.abs(Math.cos(angle)) * half + Math.abs(Math.sin(angle)) * 4;
      g.fillText(label, center + radius * Math.cos(angle), center + radius * Math.sin(angle));
    }

    for (const hour of [0, 6, 12, 18]) {
      const label = ctx.fmt.hour(hour);
      const y = center - (inner + (hour + 0.5) * ring);
      const width = g.measureText(label).width + 4;
      g.globalAlpha = 0.82;
      paint(g, "fillStyle", palette.surface);
      g.fillRect(center - width / 2, y - 6, width, 12);
      g.globalAlpha = 1;
      paint(g, "fillStyle", palette.ink);
      g.fillText(label, center, y + 0.5);
    }
  }

  // Rayon : les deux bords du secteur (les données restent visibles), puis une étoile.
  function drawRay(g, index, selected) {
    const { center, inner, outer } = geo().layout(size);
    const middle = geo().dayAngle(index + 0.5, count);
    g.globalAlpha = selected ? 1 : 0.5;
    g.beginPath();
    radial(g, center, geo().dayAngle(index, count), inner, outer);
    radial(g, center, geo().dayAngle(index + 1, count), inner, outer);
    if (selected) {
      // Liseré sombre : le rayon reste visible sur les couleurs claires.
      g.lineWidth = 4;
      paint(g, "strokeStyle", palette.paper);
      g.stroke();
    }
    g.lineWidth = selected ? 1.75 : 1;
    paint(g, "strokeStyle", palette.ray);
    radial(g, center, middle, outer, outer + (selected ? 6 : 5));
    radial(g, center, middle, inner - 5, inner);
    g.stroke();

    if (selected) {
      const x = center + (outer + 6) * Math.cos(middle);
      const y = center + (outer + 6) * Math.sin(middle);
      paint(g, "fillStyle", palette.ray);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const radius = i % 2 ? 1.4 : 4.5;
        const angle = (i * Math.PI) / 4;
        g.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
      }
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function finishSweep() {
    if (sweepStart === null) return;
    sweepStart = null;
    schedule();
  }

  function draw(now) {
    frame = 0;
    const width = ui.stage.clientWidth;
    if (!width || !ctx) return;
    if (width !== size) {
      size = width;
      ui.centre.style.width = `${geo().layout(size).inner * 1.8}px`;
    }

    if (revealPending) {
      revealPending = false;
      const still = document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches;
      sweepStart = still ? null : 0;
    }

    const dpr = Math.min(2, devicePixelRatio || 1);
    const pixels = Math.round(size * dpr);
    if (ui.canvas.width !== pixels) ui.canvas.width = ui.canvas.height = pixels;
    const g = ui.canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    const image = cellsImage(dpr);

    let progress = 1;
    if (sweepStart !== null) {
      if (!sweepStart) sweepStart = now;
      const t = Math.min(1, Math.max(0, (now - sweepStart) / SWEEP_MS));
      progress = 1 - (1 - t) ** 3;
      if (t >= 1) sweepStart = null;
    }

    g.save();
    if (progress < 1) {
      const center = size / 2;
      g.beginPath();
      g.moveTo(center, center);
      g.arc(center, center, size, geo().TOP, geo().TOP + progress * geo().TAU);
      g.closePath();
      g.clip();
    }
    g.drawImage(image, 0, 0, size, size);
    drawRim(g);
    g.restore();

    const selected = geo().dayIndex(ctx.state.selectedDate);
    if (hover && hover.dayIndex !== selected) drawRay(g, hover.dayIndex, false);
    drawRay(g, selected, true);

    if (sweepStart !== null) schedule();
  }

  function select(next) {
    if (!ui || ui.section.hidden || !next.state.selectedDate) return;
    ctx = next;
    const previous = year;
    loadYear();
    if (year !== previous) hover = null;
    renderYears();
    updateAria();
    updateCentre();
    schedule();
  }

  function render(section, next, options = {}) {
    if (!next.state.selectedDate) {
      clear(section);
      return;
    }
    if (ui?.section !== section) build(section);
    ctx = next;
    onSelect = options.onSelect || onSelect;
    hover = null;
    section.hidden = false;
    section.setAttribute("aria-label", ctx.tr.t("yearOverview"));
    ui.wrap.setAttribute("aria-label", ctx.tr.t("yearOverview"));
    ui.years.setAttribute("aria-label", ctx.tr.t("yearOverview"));
    palette = readPalette();
    loadYear();
    renderYears();
    updateAria();
    updateCentre();
    if (!observer) {
      observer = new ResizeObserver(schedule);
      observer.observe(ui.stage);
    }
    schedule();
  }

  function clear(section) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    observer?.disconnect();
    observer = null;
    hover = null;
    sweepStart = null;
    revealPending = true;
    if (section) section.hidden = true;
  }

  app.views = app.views || {};
  app.views.disc = { render, select, clear };
})(globalThis.MyYear ??= {});
