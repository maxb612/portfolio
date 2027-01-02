// (el.vu : la bulle s'est montree, el.ouvert : le lien a ete suivi)
// Deux details caches dans le decor. Souris : la bulle au survol. Doigt : un premier appui montre la bulle, le second ouvre le lien.
export function creerBulles() {
  const bulle = document.createElement('a');
  bulle.id = 'bulle'; bulle.setAttribute('aria-hidden', 'true'); bulle.tabIndex = -1; document.body.append(bulle);
  let cible = null, type = 'mouse', attente = 0, y0 = 0;
  const cacher = () => { clearTimeout(attente); cible = null; bulle.classList.remove('on'); };
  function montrer(el) {
    clearTimeout(attente); cible = el; el.vu?.();
    bulle.replaceChildren(...el.dataset.bulle.split('\n').map((l, i) => Object.assign(document.createElement(i ? 'span' : 'b'), { textContent: l })));
    if (el.dataset.mini) { bulle.prepend(Object.assign(document.createElement('img'), { src: el.dataset.mini, alt: '', width: 640, height: 228 })); bulle.lastChild.className = 'voir'; }
    if (el.href) Object.assign(bulle, { href: el.href, target: '_blank', rel: 'noopener noreferrer' }); else bulle.removeAttribute('href');
    const r = el.getBoundingClientRect(), w = bulle.offsetWidth, hh = bulle.offsetHeight, bord = 10; y0 = r.top;
    const haut = r.top - hh - 10;
    bulle.style.left = Math.max(bord, Math.min(innerWidth - w - bord, r.left + r.width / 2 - w / 2)) + 'px';
    bulle.style.top = (haut < bord ? Math.min(r.bottom + 10, innerHeight - hh - bord) : haut) + 'px';
    bulle.classList.add('on');
  }
  const quitter = () => { clearTimeout(attente); attente = setTimeout(cacher, 250); }; // le temps d'aller cliquer sur la bulle
  bulle.addEventListener('pointerenter', () => clearTimeout(attente));
  bulle.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') quitter(); });
  bulle.addEventListener('click', () => { cible?.ouvrir?.(); cible?.ouvert?.(); setTimeout(cacher); });
  addEventListener('pointerdown', e => { type = e.pointerType; if (!e.target.closest?.('.secret,#bulle')) cacher(); }, { passive: true, capture: true });
  // Un reste d'elan ne ferme pas la bulle, un vrai defilement si
  const suivre = () => { if (cible && Math.abs(cible.getBoundingClientRect().top - y0) > 12) cacher(); };
  addEventListener('scroll', suivre, { passive: true });
  let doigt = null;
  addEventListener('touchstart', e => { doigt = e.touches[0]; }, { passive: true });
  addEventListener('touchmove', e => { const d = e.touches[0]; if (doigt && Math.hypot(d.clientX - doigt.clientX, d.clientY - doigt.clientY) > 12) cacher(); }, { passive: true });
  addEventListener('resize', cacher);
  addEventListener('keydown', e => { if (e.key === 'Escape') cacher(); });
  return function brancher(el) {
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') montrer(el); });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') quitter(); });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) montrer(el); });
    el.addEventListener('blur', () => { if (type !== 'touch') quitter(); });
    el.addEventListener('click', e => {
      const ouverte = cible === el && bulle.classList.contains('on');
      if (el.href && (ouverte || !e.detail)) { el.ouvert?.(); setTimeout(cacher); return; }
      e.preventDefault();
      if (el.ouvrir && (ouverte || !e.detail)) { cacher(); el.ouvrir(); } else montrer(el);
    });
  };
}
