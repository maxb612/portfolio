/* Données et réglages communs aux deux versions.
   Copie de démonstration : les lieux, les marchés et les boutiques sont inventés. */
const MIELS = [
  { id:'cremeux', couleur:'#cc3a26', encre:'#fff', nom:['Crémeux','Creamy'], titre:['Miel crémeux','Creamy honey'],
    saison:['Avril','April'], lieu:['Collines de Val-Témoin','Val-Témoin hills'],
    gout:['Très doux, sans acidité ni amertume. Souvent le préféré des enfants.','Very mild, with no acidity or bitterness. Often the children’s favourite.'],
    texture:['Souple, il s’étale tout seul','Soft, spreads by itself'],
    recolte:['Le premier miel de l’année. Il est brassé à froid pour rester tendre.','The first honey of the year, stirred cold so it stays soft.'] },
  { id:'acacia', couleur:'#f6c62d', encre:'#1b1206', nom:['Acacia','Acacia'], titre:['Miel d’acacia','Acacia honey'],
    saison:['Mai','May'], lieu:['Bois de Bourg-Modèle','Bourg-Modèle woods'],
    gout:['Suave et floral, un peu fruité, sans arrière-goût.','Smooth and floral, slightly fruity, with no aftertaste.'],
    texture:['Liquide très longtemps','Stays liquid for a very long time'],
    recolte:['Il suffit d’un gel ou d’une averse pour perdre la fleur. Certaines années, il est rare.','One frost or one shower and the blossom is gone. Some years it is rare.'] },
  { id:'chataignier', couleur:'#9bae4a', encre:'#1b1206', nom:['Châtaignier','Chestnut'], titre:['Miel de châtaignier','Chestnut honey'],
    saison:['Juin','June'], lieu:['Vallée de Pont-Imaginaire','Pont-Imaginaire valley'],
    gout:['Corsé, boisé, amer. On l’adore ou on le déteste.','Bold, woody, bitter. You love it or you hate it.'],
    texture:['Liquide plusieurs mois','Liquid for several months'],
    recolte:['Les châtaigniers fleurissent en juin, le miel est récolté en juillet.','The chestnut trees bloom in June and the honey is harvested in July.'] },
  { id:'montagne', couleur:'#6fc3c1', encre:'#1b1206', nom:['Montagne','Mountain'], titre:['Miel de montagne','Mountain honey'],
    saison:['Juin et juillet','June and July'], lieu:['Prairies de Mont-Fictif','Mont-Fictif meadows'],
    gout:['Très parfumé, légèrement boisé, rond en bouche.','Very fragrant, lightly woody, round on the palate.'],
    texture:['Cristallise vite, plutôt ferme','Sets quickly, rather firm'],
    recolte:['Les abeilles passent sur les prairies d’altitude avant la fauche.','The bees work the high meadows before they are mown.'] },
  { id:'lavande', couleur:'#6a55a8', encre:'#fff', nom:['Lavande','Lavender'], titre:['Miel de lavande','Lavender honey'],
    saison:['Fin juin à août','Late June to August'], lieu:['Plateau des Essais','Les Essais plateau'],
    gout:['Fruité, à peine acidulé, très long en bouche.','Fruity, barely tangy, with a very long finish.'],
    texture:['Cristallise en quelques mois','Sets within a few months'],
    recolte:['Uniquement de la lavande vraie, cultivée vers 1 000 mètres.','True lavender only, grown at around 1,000 metres.'] },
  { id:'fleurs', couleur:'#96336a', encre:'#fff', nom:['Toutes fleurs','Wildflower'], titre:['Miel d’été toutes fleurs','Summer wildflower honey'],
    saison:['Été','Summer'], lieu:['Autour de Ville-Exemple','Around Ville-Exemple'],
    gout:['Doux et floral, comme une promenade à la campagne.','Mild and floral, like a walk in the country.'],
    texture:['Cristallise vite','Sets quickly'],
    recolte:['Un mélange fait par les abeilles seules, au gré des fleurs autour de la ruche.','A blend made by the bees alone, from whatever flowers around the hive.'] },
  { id:'sapin', couleur:'#1b6b48', encre:'#fff', nom:['Sapin','Fir'], titre:['Miel de sapin','Fir honeydew honey'],
    saison:['Les bonnes années','In good years'], lieu:['Forêt de Mont-Fictif','Mont-Fictif forest'],
    gout:['Malté et résineux, avec une note de pain grillé. Moins sucré que les autres.','Malty and resinous, with a hint of toast. Less sweet than the others.'],
    texture:['Sirupeux, reste liquide','Syrupy, stays liquid'],
    recolte:['Les sapins n’ont pas de fleurs : les abeilles récoltent le miellat sur les aiguilles.','Firs have no flowers: the bees gather honeydew from the needles.'] }
];
/* jour : 0 = dimanche … 6 = samedi */
const LIEUX = [
  { type:'marche', jour:2, nom:'Marché Exemple', ou:['Ville-Exemple','Ville-Exemple'], h:'8 h – 12 h 30' },
  { type:'marche', jour:4, nom:'Marché du Pont', ou:['Pont-Imaginaire','Pont-Imaginaire'], h:'17 h – 20 h' },
  { type:'marche', jour:5, nom:'Marché Témoin', ou:['Val-Témoin','Val-Témoin'], h:'8 h – 13 h' },
  { type:'marche', jour:6, nom:'Marché Modèle', ou:['Bourg-Modèle','Bourg-Modèle'], h:'7 h 30 – 13 h' },
  { type:'marche', jour:0, nom:'Marché d’en haut', ou:['Mont-Fictif','Mont-Fictif'], h:'9 h – 13 h' },
  { type:'boutique', nom:'Épicerie Exemple', ou:['Ville-Exemple','Ville-Exemple'] },
  { type:'boutique', nom:'Le Panier Témoin', ou:['Bourg-Modèle','Bourg-Modèle'] },
  { type:'boutique', nom:'La Ferme Modèle', ou:['Val-Témoin','Val-Témoin'] },
  { type:'boutique', nom:'Vrac Exemple', ou:['Les Essais','Les Essais'] }
];
const JOURS = [['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'],['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']];

const calme = matchMedia('(prefers-reduced-motion: reduce)');
let L = 0;                                   // 0 = français, 1 = anglais
const t = paire => paire[L];
const heures = h => L ? h.replace(/(\d+) h(?: (\d\d)(?! h))?/g, (_, a, b) => `${a}:${b || '00'}`) : h;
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
