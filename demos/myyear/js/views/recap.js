(function (app) {
  "use strict";

  const WIDTH = 1080;
  const HEIGHTS = { portrait: 1350, story: 1920 };
  const MARGIN = 72;
  const INNER = WIDTH - MARGIN * 2;
  const MIN_TEXT = 26;
  const DEFAULT_HIDDEN = ["DP", "A", "WT"];
  const DISPLAY = { portrait: "Impact, 'Arial Narrow', sans-serif", story: "'Segoe UI Black', 'Arial Black', sans-serif" };

  // visual null = celui du style affiché.
  const state = { year: null, format: "portrait", visual: null, hidden: new Set(DEFAULT_HIDDEN) };
  let ctx = null;
  let parts = null;

  const el = (...args) => app.dom.el(...args);
  const t = (key, values = {}) =>
    ctx.tr.t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const activityName = code => (code === app.recap.OTHER ? t("recapOther") : ctx.tr.activity(code));

  /* ---------- Outils canvas ---------- */

  const isNight = () => document.body.dataset.theme === "observatoire";
  const visualName = () => state.visual || (isNight() ? "disc" : "digits");

  // Fond toujours sombre : les couleurs des activités, même pâles, y ressortent.
  function readPalette() {
    const style = getComputedStyle(document.body);
    const token = name => style.getPropertyValue(name).trim();
    const night = isNight();
    const paper = token(night ? "--paper" : "--forest-dark");
    const ink = token(night ? "--ink" : "--surface");
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    // Mélange en couleur pleine : une transparence laisserait des traits entre les secteurs.
    const mix = (color, amount) => {
      probe.globalAlpha = 1;
      probe.fillStyle = paper;
      probe.fillRect(0, 0, 1, 1);
      probe.globalAlpha = amount;
      probe.fillStyle = color;
      probe.fillRect(0, 0, 1, 1);
      const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    };
    const other = mix(ink, .42);
    return {
      night, paper, ink,
      muted: mix(ink, .74),
      accent: token("--yellow"),
      glows: night ? ["--activity-TK", "--activity-DP"].map(token) : ["--activity-T", "--coral"].map(token),
      empty: mix(ink, .1),
      outline: mix(ink, .3),
      font: token("--font-ui") || "sans-serif",
      activity: code => (code === app.recap.OTHER ? other : token(`--activity-${code}`))
    };
  }

  function setFont(g, palette, size, weight = 400) {
    g.font = `${weight} ${size}px ${palette.font}`;
  }

  // Réduit la taille jusqu'au minimum lisible, puis coupe avec des points de suspension.
  function fitText(g, palette, text, maxWidth, size, weight) {
    let current = size;
    setFont(g, palette, current, weight);
    while (current > MIN_TEXT && g.measureText(text).width > maxWidth) setFont(g, palette, --current, weight);
    let result = text;
    while (result.length > 1 && g.measureText(result).width > maxWidth) {
      result = `${result.slice(0, -2).trimEnd()}…`;
    }
    return result;
  }

  function write(g, palette, text, x, y, { size, weight = 400, color = palette.ink, width = INNER, align = "left" }) {
    const fitted = fitText(g, palette, text, width, size, weight);
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.fillText(fitted, x, y);
  }

  function wrap(g, text, maxWidth) {
    const lines = [""];
    for (const word of text.split(" ")) {
      const last = lines.at(-1);
      const next = last ? `${last} ${word}` : word;
      if (!last || g.measureText(next).width <= maxWidth) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    return lines;
  }

  /* ---------- Fond ---------- */

  function glow(g, color, x, y, radius, alpha) {
    const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    g.globalAlpha = alpha;
    g.fillStyle = gradient;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    g.globalAlpha = 1;
  }

  // Suite pseudo-aléatoire fixe : les mêmes étoiles à chaque dessin. Aucune sur les textes du bas.
  function drawStars(g, palette, limit) {
    let seed = 20260101;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < limit / 7; i++) {
      const size = next();
      g.globalAlpha = .2 + next() * .6;
      g.fillStyle = size > .93 ? palette.accent : palette.ink;
      g.beginPath();
      g.arc(next() * WIDTH, next() * limit, .7 + size * size * 2, 0, app.discGeometry.TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // Cercles du style Principal, comme dans le fond de l'app.
  function drawRings(g, palette, height) {
    g.strokeStyle = palette.ink;
    g.lineWidth = 2;
    g.globalAlpha = .09;
    for (const [x, y] of [[WIDTH - 10, height * .1], [20, height * .8]]) {
      for (const radius of [130, 175, 235, 310]) {
        g.beginPath();
        g.arc(x, y, radius, 0, app.discGeometry.TAU);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  function drawBackground(g, palette, height, box) {
    g.fillStyle = palette.paper;
    g.fillRect(0, 0, WIDTH, height);
    const middle = box.y + box.h / 2;
    glow(g, palette.glows[0], WIDTH * .28, middle - box.h * .12, box.h * .95, palette.night ? .5 : .32);
    glow(g, palette.glows[1], WIDTH * .85, middle + box.h * .22, box.h * .8, palette.night ? .24 : .16);
    if (palette.night) drawStars(g, palette, box.y + box.h);
    else drawRings(g, palette, height);
  }

  /* ---------- Dessins ---------- */

  function monthName(month) {
    return new Intl.DateTimeFormat(ctx.tr.locale, { month: "short" }).format(new Date(2001, month, 1));
  }

  // Une colonne par jour, minuit en haut, de first (compris) à last (exclu).
  function drawMosaic(g, palette, data, box, first, last) {
    const row = box.h / app.config.HOURS;
    const edge = index => Math.round(box.x + ((index - first) / (last - first)) * box.w);
    g.fillStyle = palette.empty;
    g.fillRect(box.x, box.y, box.w, box.h);
    data.cells.forEach((hours, i) => {
      const index = app.discGeometry.dayIndex(data.dates[i]);
      if (index < first || index >= last) return;
      const x = edge(index);
      hours.forEach((code, hour) => {
        if (!code) return;
        const y = Math.round(box.y + hour * row);
        g.fillStyle = palette.activity(code);
        g.fillRect(x, y, edge(index + 1) - x, Math.round(box.y + (hour + 1) * row) - y);
      });
    });
  }

  // Des chiffres étirés pour remplir exactement leur place, remplis avec les heures de l'année.
  function drawDigitRow(g, palette, data, text, box, first, last) {
    const layer = document.createElement("canvas");
    layer.width = WIDTH;
    layer.height = Math.ceil(box.h);
    const inner = layer.getContext("2d");
    drawMosaic(inner, palette, data, { ...box, y: 0 }, first, last);
    inner.globalCompositeOperation = "destination-in";
    inner.font = `400px ${DISPLAY[state.format]}`;
    inner.textBaseline = "alphabetic";
    const size = inner.measureText(text);
    const scaleX = box.w / (size.actualBoundingBoxLeft + size.actualBoundingBoxRight);
    const scaleY = box.h / (size.actualBoundingBoxAscent + size.actualBoundingBoxDescent);
    inner.setTransform(scaleX, 0, 0, scaleY,
      box.x + size.actualBoundingBoxLeft * scaleX, size.actualBoundingBoxAscent * scaleY);
    inner.fillText(text, 0, 0);

    // L'année entière reste devinable derrière les chiffres.
    g.save();
    g.beginPath();
    g.rect(box.x, box.y, box.w, box.h);
    g.clip();
    g.globalAlpha = .13;
    drawMosaic(g, palette, data, box, first, last);
    g.restore();
    g.drawImage(layer, 0, box.y);
  }

  function drawDigits(g, palette, data, box) {
    const text = String(data.year);
    // De la première à la dernière journée notée : une année en cours remplit quand même les chiffres.
    const logged = data.dates.filter((_, i) => data.cells[i].some(Boolean)).map(app.discGeometry.dayIndex);
    const first = logged.length ? Math.min(...logged) : 0;
    const last = logged.length ? Math.max(...logged) + 1 : app.discGeometry.daysInYear(data.year);
    if (state.format === "portrait") return drawDigitRow(g, palette, data, text, box, first, last);
    // Story : une moitié de la période par rangée.
    const gap = 26;
    const half = Math.ceil((first + last) / 2);
    const h = (box.h - gap) / 2;
    drawDigitRow(g, palette, data, text.slice(0, 2), { ...box, h }, first, half);
    drawDigitRow(g, palette, data, text.slice(2), { ...box, y: box.y + h + gap, h }, half, last);
  }

  function sector(g, center, inner, outer, start, end) {
    g.beginPath();
    g.arc(center.x, center.y, outer, start, end);
    g.arc(center.x, center.y, inner, end, start, true);
    g.closePath();
    g.fill();
  }

  // Un rayon par jour, un anneau par heure, minuit près du centre, l'année au milieu.
  function drawDisc(g, palette, data, box) {
    const geometry = app.discGeometry;
    const count = geometry.daysInYear(data.year);
    const center = { x: WIDTH / 2, y: box.y + box.h / 2 };
    const outer = Math.min(box.w + 20, box.h) / 2 - 40;
    const inner = outer * .33;
    const ring = (outer - inner) / app.config.HOURS;
    const overlap = .0015;

    g.fillStyle = palette.empty;
    sector(g, center, inner, outer, 0, geometry.TAU);
    data.cells.forEach((hours, i) => {
      const index = geometry.dayIndex(data.dates[i]);
      const start = geometry.dayAngle(index, count);
      const end = geometry.dayAngle(index + 1, count) + overlap;
      let from = 0;
      for (let hour = 1; hour <= hours.length; hour++) {
        if (hours[hour] === hours[from]) continue;
        if (hours[from]) {
          g.fillStyle = palette.activity(hours[from]);
          sector(g, center, inner + from * ring, inner + hour * ring, start, end);
        }
        from = hour;
      }
    });

    write(g, palette, String(data.year), center.x, center.y + inner * .26,
      { size: Math.round(inner * .74), weight: 700, color: palette.accent, width: inner * 1.75, align: "center" });
    for (let month = 0; month < 12; month++) {
      const angle = geometry.dayAngle(geometry.dayIndex(`${data.year}-${String(month + 1).padStart(2, "0")}-15`), count);
      setFont(g, palette, MIN_TEXT);
      const label = monthName(month);
      // Plus le mois est sur le côté, plus son nom doit s'écarter du disque.
      const radius = outer + 8 + Math.abs(Math.cos(angle)) * g.measureText(label).width / 2 + Math.abs(Math.sin(angle)) * 13;
      write(g, palette, label, center.x + Math.cos(angle) * radius, center.y + Math.sin(angle) * radius + 9,
        { size: MIN_TEXT, color: palette.muted, width: 120, align: "center" });
    }
  }

  /* ---------- Contenu de l'affiche ---------- */

  function subtitle(data) {
    if (!data.partial || !data.lastDate) return "";
    if (data.lastDate < `${data.year}-12-31`) {
      const [year, month, day] = data.lastDate.split("-").map(Number);
      const date = new Date(year, month - 1, day).toLocaleDateString(ctx.tr.locale, { day: "numeric", month: "long" });
      return t("recapUntil", { date });
    }
    return t("recapDaysLogged", { count: ctx.fmt.number(data.loggedDays) });
  }

  function factText(fact) {
    // Espaces insécables : « 7 h 58 » ne se coupe pas en fin de ligne.
    const duration = hours => app.format.duration(hours).replaceAll(" ", "\u00a0");
    const activity = fact.code && activityName(fact.code);
    if (fact.type === "total") return [t("recapDays", { count: ctx.fmt.number(fact.days) }), t("recapTotal", { activity })];
    if (fact.type === "rise") return [`+${duration(fact.delta)}`, t("recapRise", { activity, year: fact.previousYear })];
    if (fact.type === "month") {
      return [ctx.tr.months[fact.month - 1], t("recapMonth", { activity, duration: duration(fact.perDay) })];
    }
    return [t("recapDays", { count: ctx.fmt.number(fact.days) }), t("recapStreak")];
  }

  // Trois faits sur une ligne. En story, le quatrième fait passer à deux par ligne, en plus grand.
  function layoutFacts(g, palette, data) {
    const story = state.format === "story";
    const facts = story || data.facts.length < 4 ? data.facts : data.facts.filter(fact => fact.type !== "rise");
    const columns = facts.length === 4 ? 2 : 3;
    const gap = 30;
    const width = (INNER - gap * (columns - 1)) / columns;
    const size = facts.length === 4 ? 64 : story ? 54 : 48;
    const line = story ? 34 : 31;
    const text = story ? 28 : MIN_TEXT;
    setFont(g, palette, text);
    const items = facts.map(fact => {
      const [value, caption] = factText(fact);
      return { value, lines: wrap(g, caption, width) };
    });
    const rowHeight = items.length ? size + 8 + Math.max(...items.map(item => item.lines.length)) * line : 0;
    const rows = Math.ceil(items.length / columns);
    return { items, columns, gap, width, size, line, text, rowHeight, height: rows * rowHeight + Math.max(0, rows - 1) * 26 };
  }

  function drawFacts(g, palette, facts, top) {
    facts.items.forEach((item, i) => {
      const x = MARGIN + (i % facts.columns) * (facts.width + facts.gap);
      const y = top + Math.floor(i / facts.columns) * (facts.rowHeight + 26);
      write(g, palette, item.value, x, y + facts.size * .8, { size: facts.size, weight: 700, color: palette.accent, width: facts.width });
      item.lines.forEach((line, n) => {
        write(g, palette, line, x, y + facts.size + 24 + n * facts.line, { size: facts.text, width: facts.width });
      });
    });
  }

  function layoutDay(data) {
    const story = state.format === "story";
    const row = story ? 48 : 38;
    const rows = Math.ceil(data.activities.length / 2);
    const bar = story ? 76 : 50;
    return { row, rows, bar, height: rows ? 40 + bar + 16 + rows * row : 0 };
  }

  // Les 24 heures d'une journée moyenne, d'un seul tenant, puis leur légende.
  function drawDay(g, palette, data, day, top) {
    write(g, palette, t("recapAverage"), MARGIN, top + 24, { size: 28, weight: 700 });
    const barTop = top + 40;
    g.save();
    g.beginPath();
    g.roundRect(MARGIN, barTop, INNER, day.bar, 14);
    g.clip();
    let from = 0;
    for (const item of data.activities) {
      const x = Math.round(MARGIN + (from / app.config.HOURS) * INNER);
      from += item.perDay;
      g.fillStyle = palette.activity(item.code);
      g.fillRect(x, barTop, Math.round(MARGIN + (from / app.config.HOURS) * INNER) - x, day.bar);
    }
    g.restore();

    const gap = 48;
    const width = (INNER - gap) / 2;
    data.activities.forEach((item, i) => {
      const x = MARGIN + Math.floor(i / day.rows) * (width + gap);
      const y = barTop + day.bar + 16 + (i % day.rows) * day.row + 28;
      const value = app.format.duration(item.perDay);
      g.beginPath();
      g.roundRect(x, y - 19, 20, 20, 5);
      g.fillStyle = palette.activity(item.code);
      g.fill();
      g.strokeStyle = palette.outline;
      g.lineWidth = 1.5;
      g.stroke();
      setFont(g, palette, 28, 700);
      const valueWidth = g.measureText(value).width;
      write(g, palette, value, x + width, y, { size: 28, weight: 700, width, align: "right" });
      write(g, palette, activityName(item.code), x + 34, y, { size: 28, width: width - valueWidth - 50 });
    });
  }

  function draw(canvas) {
    const data = app.recap.build(ctx.days, state.year, state.hidden);
    const story = state.format === "story";
    const height = HEIGHTS[state.format];
    const disc = visualName() === "disc";
    canvas.width = WIDTH;
    canvas.height = height;
    const g = canvas.getContext("2d");
    const palette = readPalette();

    // Le bas est mesuré d'abord : le dessin prend toute la place restante.
    const gap = story ? 48 : 30;
    const footer = height - (story ? 84 : 56);
    const day = layoutDay(data);
    const facts = layoutFacts(g, palette, data);
    const dayTop = footer - 26 - (story ? 30 : 18) - day.height;
    const factsTop = dayTop - (facts.height ? facts.height + gap : 0);
    const titleSize = story ? 84 : 64;
    const titleY = (story ? 96 : 56) + titleSize * .8;
    // Le haut du disque est étroit : il peut monter entre le titre et la date.
    const top = titleY + (disc ? (story ? 10 : -40) : 34);
    const box = { x: MARGIN, y: top, w: INNER, h: factsTop - (disc ? 14 : gap) - top };

    drawBackground(g, palette, height, box);
    if (disc) drawDisc(g, palette, data, box);
    else drawDigits(g, palette, data, box);
    write(g, palette, t("recapPosterTitle"), MARGIN, titleY, { size: titleSize, weight: 700, width: INNER * .6 });
    const note = subtitle(data);
    if (note) write(g, palette, note, WIDTH - MARGIN, titleY, { size: 28, color: palette.muted, width: INNER * .35, align: "right" });
    drawFacts(g, palette, facts, factsTop);
    if (day.height) drawDay(g, palette, data, day, dayTop);
    write(g, palette, t("recapFooter", { hours: ctx.fmt.number(data.hours), days: ctx.fmt.number(data.loggedDays) }),
      MARGIN, footer, { size: MIN_TEXT, color: palette.muted });
  }

  /* ---------- Fenêtre ---------- */

  function setStatus(key) {
    parts.status.textContent = key ? t(key) : "";
  }

  const toBlob = () => new Promise((resolve, reject) => {
    parts.canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png");
  });

  async function download() {
    try {
      const url = URL.createObjectURL(await toBlob());
      el("a", { attrs: { href: url, download: t("recapFile", { year: state.year }) } }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("recapDownloaded");
    } catch {
      setStatus("recapDownloadFailed");
    }
  }

  async function copy() {
    try {
      // La promesse est passée telle quelle pour garder l'autorisation du clic.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toBlob() })]);
      setStatus("recapCopied");
    } catch {
      setStatus("recapCopyFailed");
    }
  }

  function redraw() {
    setStatus("");
    draw(parts.canvas);
  }

  function privacyOptions() {
    const counts = app.stats.summary(ctx.days.filter(day => day.year === state.year)).byActivity;
    return app.config.ACTIVITY_CODES.filter(code => counts[code]).map(code => {
      const input = el("input", { attrs: { type: "checkbox", value: code } });
      input.checked = !state.hidden.has(code);
      return el("label", { className: "recap-option" }, input,
        el("span", { className: "recap-swatch", style: { "--tone": ctx.activityColor(code) }, attrs: { "aria-hidden": "true" } }),
        ctx.tr.activity(code));
    });
  }

  function radio(name, value, key, current) {
    const input = el("input", { attrs: { type: "radio", name, value } });
    input.checked = current === value;
    return el("label", { className: "recap-option" }, input, t(key));
  }

  // Tout le texte de la fenêtre est reconstruit : la langue peut avoir changé.
  function fill() {
    const years = app.recap.yearsWithData(ctx.days);
    const canCopy = Boolean(navigator.clipboard?.write && globalThis.ClipboardItem);
    const yearSelect = el("select", { attrs: { id: "recap-year" } },
      years.map(year => el("option", { text: year, attrs: { value: year } })));
    yearSelect.value = String(state.year);
    const activities = el("div", { className: "recap-activities" }, privacyOptions());
    const canvas = el("canvas", { attrs: { role: "img", "aria-label": t("recapPreview") } });
    const status = el("p", { className: "recap-status", attrs: { role: "status" } });
    const close = el("button", { className: "recap-close", text: t("editCancel"), attrs: { type: "button" } });
    const save = el("button", { className: "recap-primary", text: t("recapDownload"), attrs: { type: "button" } });
    const clip = canCopy ? el("button", { className: "recap-secondary", text: t("recapCopy"), attrs: { type: "button" } }) : null;

    parts.canvas = canvas;
    parts.status = status;
    parts.dialog.setAttribute("aria-label", t("recapTitle"));
    parts.dialog.replaceChildren(
      el("div", { className: "recap-head" }, el("h2", { text: t("recapTitle") }), close),
      el("div", { className: "recap-body" },
        el("div", { className: "recap-preview" }, canvas),
        el("div", { className: "recap-controls" },
          el("label", { className: "recap-field" }, t("recapYear"), yearSelect),
          el("fieldset", null, el("legend", { text: t("recapFormat") }),
            radio("format", "portrait", "recapPortrait", state.format), radio("format", "story", "recapStory", state.format)),
          el("fieldset", null, el("legend", { text: t("recapVisual") }),
            radio("visual", "disc", "recapDisc", visualName()), radio("visual", "digits", "recapDigits", visualName())),
          el("fieldset", null, el("legend", { text: t("recapShowByName") }),
            el("p", { className: "recap-help", text: t("recapShowHelp") }), activities),
          el("p", { className: "recap-help", text: t("recapLocal") }),
          el("div", { className: "recap-actions" }, save, clip),
          status))
    );

    close.addEventListener("click", () => parts.dialog.close());
    save.addEventListener("click", download);
    clip?.addEventListener("click", copy);
    yearSelect.addEventListener("change", () => {
      state.year = Number(yearSelect.value);
      activities.replaceChildren(...privacyOptions());
      redraw();
    });
    parts.dialog.onchange = event => {
      const { type, name, value, checked } = event.target;
      if (type === "radio") state[name] = value;
      else if (type === "checkbox") state.hidden[checked ? "delete" : "add"](value);
      else return;
      redraw();
    };
    redraw();
  }

  function pickYear(wanted) {
    const years = app.recap.yearsWithData(ctx.days);
    return years.includes(wanted) ? wanted : years.at(-1) ?? null;
  }

  function open(context, year) {
    ctx = context;
    state.year = pickYear(Number(year ?? state.year));
    if (state.year === null) return;
    if (!parts) {
      parts = { dialog: el("dialog", { className: "recap-dialog" }) };
      document.body.append(parts.dialog);
    }
    fill();
    if (!parts.dialog.open) parts.dialog.showModal();
  }

  function refresh(context) {
    if (!parts?.dialog.open) return;
    ctx = context;
    state.year = pickYear(state.year);
    if (state.year === null) parts.dialog.close();
    else fill();
  }

  app.views = app.views || {};
  app.views.recap = { open, refresh };
})(globalThis.MyYear ??= {});
