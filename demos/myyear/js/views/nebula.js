(function (app) {
  "use strict";

  // Fond du style Observatoire : une lueur et de la poussière d’étoiles suivent la souris.
  // Le dessin se fait dans un worker : ses images ne passent pas par la page, qui devrait sinon
  // reparcourir les milliers de cases du Journal à chaque fois. Rien ne tourne au repos.
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover)");

  let canvas = null;
  let worker = null;
  let enabled = false;

  // Code exécuté dans le worker : il ne peut rien utiliser d’extérieur à cette fonction.
  // Il est chargé depuis un Blob, car file:// interdit les workers dans un fichier à part.
  function painter() {
    const RADIUS = 360;        // rayon du halo, en pixels
    const SPACING = 34;        // distance moyenne entre deux poussières
    const PUSH = 16;           // écart maximal des poussières poussées par le curseur
    const HALO_DELAY = 170;    // retard du halo sur la souris, en ms
    const GLOW_DELAY = 750;    // retard de la lueur
    const FADE_DELAY = 260;
    const COLORS = ["#a9b6da", "#a9b6da", "#7f9cf0", "#7f9cf0", "#9d8cf5", "#6fd3dc", "#ffd978"];
    const GLOW = { width: 1200, height: 1000 };
    const CLOUDS = [
      { x: 600, y: 500, rx: 380, ry: 310, color: "127, 156, 240", alpha: 0.17 },
      { x: 420, y: 360, rx: 360, ry: 280, color: "143, 124, 240", alpha: 0.2 },
      { x: 840, y: 700, rx: 320, ry: 240, color: "95, 200, 220", alpha: 0.1 }
    ];

    let canvas = null;
    let pen = null;
    let scale = 1;
    let frame = 0;
    let last = 0;
    const target = { x: 0, y: 0, light: 0 };
    const halo = { x: 0, y: 0, light: 0 };
    const cloud = { x: 0, y: 0 };
    const glow = drawGlow();

    // La lueur est peinte une seule fois, puis simplement déplacée.
    function drawGlow() {
      const image = new OffscreenCanvas(GLOW.width / 2, GLOW.height / 2);
      const brush = image.getContext("2d");
      for (const { x, y, rx, ry, color, alpha } of CLOUDS) {
        brush.setTransform(rx / 2, 0, 0, ry / 2, x / 2, y / 2);
        const gradient = brush.createRadialGradient(0, 0, 0, 0, 0, 1);
        gradient.addColorStop(0, `rgba(${color}, ${alpha})`);
        gradient.addColorStop(0.5, `rgba(${color}, ${alpha * 0.36})`);
        gradient.addColorStop(1, `rgba(${color}, 0)`);
        brush.fillStyle = gradient;
        brush.fillRect(-1, -1, 2, 2);
      }
      return image;
    }

    // Valeur stable entre 0 et 1 pour une case de la grille : les poussières gardent leur place.
    function random(column, row, salt) {
      const value = Math.sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
      return value - Math.floor(value);
    }

    function drawDust() {
      const left = halo.x - RADIUS;
      const top = halo.y - RADIUS;
      pen.lineCap = "round";
      for (let row = Math.floor(top / SPACING); row * SPACING < top + RADIUS * 2; row++) {
        for (let column = Math.floor(left / SPACING); column * SPACING < left + RADIUS * 2; column++) {
          const dx = (column + random(column, row, 1)) * SPACING - halo.x;
          const dy = (row + random(column, row, 2)) * SPACING - halo.y;
          const distance = Math.hypot(dx, dy) || 1;
          const t = distance / RADIUS;
          if (t >= 1) continue;

          // Anneau : discret sous le curseur pour ne pas gêner la lecture, éteint au bord.
          const ring = Math.sin(Math.PI * t ** 0.8) ** 1.6;
          const pushed = distance + PUSH * (1 - t) * ring;
          const length = 0.8 + ring * (2 + 3.5 * random(column, row, 3));
          const ux = dx / distance;
          const uy = dy / distance;
          const x = halo.x + ux * pushed;
          const y = halo.y + uy * pushed;

          pen.globalAlpha = halo.light * ring * (0.4 + 0.55 * random(column, row, 4));
          pen.strokeStyle = COLORS[Math.floor(random(column, row, 5) * COLORS.length)];
          pen.lineWidth = 1.2 + 0.8 * random(column, row, 6);
          pen.beginPath();
          pen.moveTo(x, y);
          pen.lineTo(x + ux * length, y + uy * length);
          pen.stroke();
        }
      }
      pen.globalAlpha = 1;
    }

    function draw() {
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
      pen.drawImage(glow, cloud.x - GLOW.width / 2, cloud.y - GLOW.height / 2, GLOW.width, GLOW.height);
      if (halo.light > 0.01) drawDust();
    }

    function step(now) {
      const elapsed = Math.min(Math.max(now - last, 0), 50);
      last = now;
      const follow = delay => 1 - Math.exp(-elapsed / delay);
      halo.x += (target.x - halo.x) * follow(HALO_DELAY);
      halo.y += (target.y - halo.y) * follow(HALO_DELAY);
      halo.light += (target.light - halo.light) * follow(FADE_DELAY);
      cloud.x += (target.x - cloud.x) * follow(GLOW_DELAY);
      cloud.y += (target.y - cloud.y) * follow(GLOW_DELAY);
      draw();
      const moving = Math.hypot(target.x - halo.x, target.y - halo.y) > 0.4
        || Math.abs(target.light - halo.light) > 0.005
        || Math.hypot(target.x - cloud.x, target.y - cloud.y) > 0.6;
      frame = moving ? requestAnimationFrame(step) : 0;
    }

    function wake() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }

    self.onmessage = ({ data }) => {
      if (data.canvas) {
        canvas = data.canvas;
        pen = canvas.getContext("2d");
      }
      if (data.size) {
        scale = data.size.scale;
        canvas.width = Math.round(data.size.width * scale);
        canvas.height = Math.round(data.size.height * scale);
      }
      if (data.rest) {
        // Sans souris, la lueur attend en haut à droite.
        cancelAnimationFrame(frame);
        frame = 0;
        cloud.x = target.x = data.size.width * 0.72;
        cloud.y = target.y = data.size.height * 0.3;
        halo.light = target.light = 0;
      }
      if (data.point) {
        target.x = data.point.x;
        target.y = data.point.y;
        target.light = 1;
        // Le halo s’allume sous le curseur au lieu de traverser l’écran.
        if (halo.light < 0.01) {
          halo.x = target.x;
          halo.y = target.y;
        }
      }
      if (data.leave) target.light = 0;
      if (data.size) draw();
      if (data.point || data.leave) wake();
    };
  }

  function build() {
    canvas = app.dom.el("canvas", { className: "nebula", attrs: { "aria-hidden": "true" } });
    document.body.prepend(canvas);
    // Navigateur trop ancien ou worker refusé : le ciel étoilé fixe suffit.
    try {
      const url = URL.createObjectURL(new Blob([`(${painter})()`], { type: "text/javascript" }));
      const created = new Worker(url);
      const offscreen = canvas.transferControlToOffscreen();
      created.postMessage({ canvas: offscreen }, [offscreen]);
      worker = created;
    } catch {
      worker = null;
    }
  }

  function size() {
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      scale: Math.min(window.devicePixelRatio || 1, 1.5)
    };
  }

  function onResize() {
    worker.postMessage({ size: size() });
  }

  function onMove(event) {
    if (event.pointerType !== "touch") worker.postMessage({ point: { x: event.clientX, y: event.clientY } });
  }

  function onLeave() {
    worker.postMessage({ leave: true });
  }

  function listen(active) {
    const method = active ? "addEventListener" : "removeEventListener";
    window[method]("pointermove", onMove, { passive: true });
    document.documentElement[method]("pointerleave", onLeave);
  }

  function setActive(active) {
    if (active === enabled) return;
    enabled = active;
    if (active && !canvas) build();
    canvas.hidden = !active;
    if (!worker) return;
    window[active ? "addEventListener" : "removeEventListener"]("resize", onResize);
    listen(active && motion.matches);
    worker.postMessage({ size: size(), rest: true });
  }

  motion.addEventListener("change", () => {
    if (!enabled || !worker) return;
    listen(motion.matches);
    worker.postMessage({ size: size(), rest: true });
  });

  app.views = app.views || {};
  app.views.nebula = { setActive };
})(globalThis.MyYear ??= {});
