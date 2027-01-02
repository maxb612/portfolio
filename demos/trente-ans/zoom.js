// Sur ordinateur : molette ou boutons pour zoomer, puis on glisse a la souris.
// Sur telephone : la maison est dezoomee, on pince pour zoomer et on glisse pour se balader dans le decor.
// Un doigt vertical fait toujours defiler la page tant qu'on n'a pas zoome.
const MAX = 4, GAUCHE = -340 / 720, DROITE = 980 / 720; // limites du decor, en largeurs de maison
export function creerZoom(vue, scene, still) {
  const petit = matchMedia('(max-width:820px)'), zone = vue.parentElement;
  let fixe = false, T0 = 0; // ordinateur : pendant le zoom, la maison sort de la mise en page
  let s = 1, x = 0, y = 0, geste = null, bouge = false, fin = 0;
  // Pendant le geste, on agrandit l'image (fluide). Ensuite la maison est redessinee a sa vraie taille (nette) : b = agrandissement deja dessine
  let b = 1, W0 = 0, H0 = 0, L0 = 0, minuteur = 0;
  function dessiner(n) {
    b = n;
    if (!petit.matches) { if (fixe) scene.style.width = W0 * n + 'px'; return; }
    if (n === 1) { scene.style.width = scene.style.margin = ''; return; }
    scene.style.width = W0 * n + 'px';
    scene.style.margin = `0 0 ${H0 * (1 - n)}px ${L0}px`;
  }
  function fixer() {
    const r = scene.getBoundingClientRect(); W0 = r.width; L0 = r.left; T0 = r.top; fixe = true;
    zone.style.minHeight = zone.offsetHeight + 'px';
    Object.assign(scene.style, { position: 'fixed', left: L0 + 'px', top: T0 + 'px', width: W0 + 'px', translate: 'none' });
  }
  function liberer() {
    fixe = false; b = s = 1; x = y = 0; zone.style.minHeight = '';
    for (const k of ['position', 'left', 'top', 'width', 'margin', 'translate', 'transform', 'transition']) scene.style[k] = '';
    scene.style.setProperty('--inv', 1); etat();
  }
  function etat() {
    zone.classList.toggle('pres', s > 1.01 && !petit.matches);
    vue.classList.toggle('pres', s > 1.01); vue.classList.toggle('detail', s > 1.3);
    vue.querySelector('.moins').disabled = s <= 1.01; vue.querySelector('.plus').disabled = s >= MAX - .01;
  }
  const haut = () => petit.matches ? scene.offsetTop : T0;
  const large = () => petit.matches ? vue.clientWidth : innerWidth, haute = () => petit.matches ? vue.clientHeight : innerHeight;
  function mesurer() { W0 = parseFloat(getComputedStyle(scene).width); H0 = W0 * 860 / 720; L0 = (vue.clientWidth - W0) / 2; }
  function nettete() {
    minuteur = 0;
    if (geste) return;
    if (!petit.matches && s <= 1.01) { if (fixe) liberer(); return; }
    if (Math.abs(b - s) < .001) return;
    dessiner(s); poser();
  }
  const borne = (v, a, b) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
  function poser(doux) {
    const p = petit.matches;
    if (!p && !fixe) { if (s <= 1.01) return etat(); fixer(); }
    if (p && b === 1) mesurer();
    const W = W0, L = L0, T = haut(), w = large(), H = haute();
    s = borne(s, 1, MAX);
    x = p ? borne(x, w - L - s * DROITE * W, -L - s * GAUCHE * W) : borne(x, w - L - s * (w - L), s * L - L);
    y = borne(y, H - T - s * (H - T), s * T - T);
    scene.style.transition = doux && !still.matches ? 'transform .3s cubic-bezier(.2,.8,.3,1)' : 'none';
    scene.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${(s / b).toFixed(4)})`;
    scene.style.setProperty('--inv', (b / s).toFixed(4));
    clearTimeout(minuteur); minuteur = setTimeout(nettete, doux ? 340 : 140);
    etat();
  }
  // Zoome en gardant sous le doigt le point (px, py), en pixels dans la vue
  function vers(n, px, py, doux) {
    n = borne(n, 1, MAX);
    if (!petit.matches && !fixe) { if (n <= 1.01) return; fixer(); }
    const L = L0, T = haut();
    x = px - L - (px - L - x) * n / s; y = py - T - (py - T - y) * n / s; s = n; poser(doux);
  }
  const lire = e => {
    const r = vue.getBoundingClientRect(), [a, b] = e.touches;
    return b ? { n: 2, x: (a.clientX + b.clientX) / 2 - r.x, y: (a.clientY + b.clientY) / 2 - r.y, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }
      : { n: 1, x: a.clientX - r.x, y: a.clientY - r.y, cy: a.clientY };
  };
  vue.addEventListener('touchstart', e => { if (e.touches.length === 1) bouge = false; geste = { ...lire(e), sens: null }; }, { passive: true });
  vue.addEventListener('touchmove', e => {
    if (!geste) return;
    const g = lire(e);
    if (g.n !== geste.n) { geste = { ...g, sens: null }; return; }
    if (g.n === 2) {
      if (e.cancelable) e.preventDefault();
      x += g.x - geste.x; y += g.y - geste.y; bouge = true;
      vers(s * g.d / (geste.d || 1), g.x, g.y); geste = g; return;
    }
    const dx = g.x - geste.x, dy = g.cy - geste.cy;
    if (!geste.sens) {
      if (Math.hypot(dx, dy) < 7) return;
      geste.sens = s > 1.01 ? 'libre' : petit.matches && Math.abs(dx) > Math.abs(dy) ? 'cote' : 'page';
    }
    if (geste.sens === 'page') return;
    if (e.cancelable) e.preventDefault();
    bouge = true; x += dx;
    if (geste.sens === 'libre') {
      const voulu = y + dy; y = voulu; poser();
      if (petit.matches && Math.abs(voulu - y) > .5) scrollBy(0, y - voulu); // au bord du decor, la page prend le relais
      geste = { ...lire(e), sens: 'libre' };
    } else { poser(); geste = { ...g, sens: geste.sens }; }
  }, { passive: false });
  vue.addEventListener('touchend', e => { if (e.touches.length) geste = { ...lire(e), sens: null }; else { geste = null; if (bouge) fin = Date.now(); clearTimeout(minuteur); minuteur = setTimeout(nettete, 60); } }, { passive: true });
  vue.addEventListener('touchcancel', () => { geste = null; minuteur = setTimeout(nettete, 60); }, { passive: true });
  // Une balade qui finit sur une piece ne l'ouvre pas
  scene.addEventListener('click', e => { if (Date.now() - fin < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  vue.addEventListener('gesturestart', e => e.preventDefault());
  // Souris : la molette zoome (si la page defile, seulement avec Ctrl), puis on glisse
  zone.addEventListener('wheel', e => {
    if (petit.matches) return;
    if (!e.ctrlKey && s <= 1.01 && document.documentElement.scrollHeight > innerHeight + 2) return;
    e.preventDefault();
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    vers(s * Math.exp(-borne(d, -120, 120) * (e.ctrlKey ? .008 : .0022)), e.clientX, e.clientY);
  }, { passive: false });
  let main = null;
  zone.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button || petit.matches || s <= 1.01 || e.target.closest('#loupe')) return; main = { x: e.clientX, y: e.clientY, loin: false }; });
  addEventListener('pointermove', e => {
    if (!main) return;
    if (!(e.buttons & 1)) { main = null; zone.classList.remove('tire'); return; }
    const dx = e.clientX - main.x, dy = e.clientY - main.y;
    if (!main.loin && Math.hypot(dx, dy) < 5) return;
    x += dx; y += dy; main = { x: e.clientX, y: e.clientY, loin: true }; zone.classList.add('tire'); poser();
  });
  addEventListener('pointerup', () => { if (main?.loin) fin = Date.now(); main = null; zone.classList.remove('tire'); });
  zone.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.key === 'Escape' && fixe && !document.querySelector('dialog[open]')) vers(1, innerWidth / 2, innerHeight / 2, true); });
  const bouton = k => petit.matches ? vers(s * k, vue.clientWidth / 2, vue.clientHeight / 2, true) : vers(s * k, fixe ? innerWidth / 2 : scene.getBoundingClientRect().left + scene.offsetWidth / 2, innerHeight / 2, true);
  vue.querySelector('.plus').onclick = () => bouton(1.6);
  vue.querySelector('.moins').onclick = () => bouton(1 / 1.6);
  addEventListener('resize', () => { if (fixe) liberer(); else if (b !== 1) { b = 1; scene.style.width = scene.style.margin = ''; } if (!petit.matches) { s = 1; x = y = 0; scene.style.transform = ''; } poser(); });
  // Au clavier, une piece hors champ revient a l'ecran
  scene.addEventListener('focusin', e => {
    if ((!petit.matches && !fixe) || !e.target.matches(':focus-visible')) return;
    const r = e.target.getBoundingClientRect(), v = petit.matches ? vue.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight };
    if (r.left < v.left || r.right > v.right || (s > 1.01 && (r.top < v.top || r.bottom > v.bottom))) { x += v.left + v.width / 2 - r.left - r.width / 2; y += v.top + v.height / 2 - r.top - r.height / 2; poser(true); }
  });
  poser();
  // Amene un detail hors champ a l'ecran
  return function montrerDans(el) {
    const p = petit.matches;
    if (p) vue.scrollIntoView({ block: 'end' });
    else if (!fixe) { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); if (r.left >= 0 && r.right <= innerWidth) return; fixer(); s = 1.4; poser(); }
    const r = el.getBoundingClientRect(), v = p ? vue.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    x += v.left + v.width / 2 - r.left - r.width / 2; y += v.top + v.height / 2 - r.top - r.height / 2; poser(true);
  };
}
