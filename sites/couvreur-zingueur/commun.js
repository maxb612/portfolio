/* Données et réglages communs aux deux versions.
   Copie de démonstration : les noms, les lieux et les contacts sont inventés. */
const CHANTIERS = [
  ['g-tole', ['Couverture en tôle trapézoïdale, isolation et ferblanterie en cuivre','Trapezoidal metal roof, insulation and copper flashing']],
  ['g-solaire', ['Tuiles terre cuite, ferblanterie en cuivre et panneaux solaires','Clay tiles, copper flashing and solar panels']],
  ['g-kiosque', ['Kiosque face aux montagnes','Pavilion facing the mountains']],
  ['g-velux', ['Pose d’un Velux dans une toiture en ardoise','Velux window fitted in a slate roof']],
  ['g-four', ['Four à pizza couvert en ardoise naturelle','Pizza oven roofed in natural slate']],
  ['g-ardoise', ['Pose d’une couverture en ardoise naturelle','Laying a natural slate roof']]
];
const COMMUNES = ['Ville-Exemple','Mont-Fictif','Val-Témoin','Bourg-Modèle','Pont-Imaginaire','Les Essais'];

const calme = matchMedia('(prefers-reduced-motion: reduce)');
let L = 0;                                   // 0 = français, 1 = anglais
const t = paire => paire[L];
const surLangue = [];                        // fonctions à relancer quand la langue change
const rangeLire = c => { try { return localStorage.getItem(c); } catch { return null; } };
const rangeEcrire = (c, v) => { try { localStorage.setItem(c, v); } catch {} };

function langue(code) {
  L = code === 'en' ? 1 : 0;
  document.documentElement.lang = L ? 'en' : 'fr';
  document.querySelectorAll('[data-en]').forEach(e => { e.dataset.fr ??= e.innerHTML; e.innerHTML = L ? e.dataset.en : e.dataset.fr; });
  document.querySelectorAll('[data-en-attr]').forEach(e => {
    const [nom, en] = e.dataset.enAttr.split('|');
    e.dataset.frAttr ??= e.getAttribute(nom);
    e.setAttribute(nom, L ? en : e.dataset.frAttr);
  });
  document.querySelectorAll('[data-langue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.langue === (L ? 'en' : 'fr')));
  rangeEcrire('portfolio-lang', L ? 'en' : 'fr');
  surLangue.forEach(f => f());
}
function demarrer() {
  document.querySelectorAll('[data-langue]').forEach(b => b.onclick = () => langue(b.dataset.langue));
  const url = new URLSearchParams(location.search).get('lang');
  langue(url || rangeLire('portfolio-lang') || 'en');
}
/* Comparateur avant / après : un vrai curseur, utilisable au clavier */
function comparer(boite) {
  const r = boite.querySelector('input'), maj = () => boite.style.setProperty('--p', r.value);
  r.addEventListener('input', maj); maj();
}
