// Titre, langue et animations, communs à l'accueil et à la page des sites.
const title = document.querySelector('h1'), titles = {en: title.getAttribute('aria-label'), fr: title.dataset.frTitle || title.getAttribute('aria-label')};
function writeTitle(text) {
  title.setAttribute('aria-label', text);
  title.replaceChildren(...[...text].map(c => Object.assign(document.createElement('span'), {textContent: c === ' ' ? '\u00a0' : c, ariaHidden: 'true'})));
}

// L'anglais est dans la page, le français dans data-fr. Le choix est repris par les démos (demos/barre.js).
const texts = [...document.querySelectorAll('[data-fr]')].map(node => ({node, en: node.textContent, fr: node.dataset.fr}));
const langButton = document.getElementById('lang'), motionButton = document.getElementById('motion');
let lang = 'en';
try { if (localStorage.getItem('portfolio-lang') === 'fr') lang = 'fr'; } catch {}
function motionLabel() {
  motionButton.textContent = lang === 'fr' ? (Motion.on ? 'Couper les animations' : 'Activer les animations') : (Motion.on ? 'Turn off animations' : 'Turn on animations');
}
function translate() {
  document.documentElement.lang = lang;
  writeTitle(titles[lang]);
  for (const t of texts) t.node.textContent = t[lang];
  for (const img of document.querySelectorAll('[data-shot]')) img.src = img.src.replace(/-(en|fr)\.jpg$/, `-${lang}.jpg`);
  langButton.textContent = lang === 'fr' ? 'English' : 'Français';
  langButton.lang = lang === 'fr' ? 'en' : 'fr';
  motionLabel();
}
langButton.onclick = () => {
  lang = lang === 'fr' ? 'en' : 'fr';
  try { localStorage.setItem('portfolio-lang', lang); } catch {}
  translate();
  Motion.start();
};
motionButton.onclick = () => { Motion.set(!Motion.on); motionLabel(); };
translate();
Motion.start();
Motion.after(new Map(), true);
