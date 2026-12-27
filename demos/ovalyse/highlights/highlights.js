// Les moments repérés par XV Vision, joués à la suite dans le lecteur officiel de YouTube.
// Aucune image du match n'est hébergée ici : la vidéo reste sur la chaîne de World Rugby.
const VIDEO = 'Ubw8JxYbkL0';
const MOMENTS = {
  libbok: ['6:22', '6:42', 'Libbok opens the scoring, 3-⁠0', 'Libbok ouvre le score, 3-⁠0'],
  gratte: ['18:18', '19:12', 'Lowe wins the ball on the ground', 'Lowe gratte et stoppe une grosse attaque'],
  perceeDeAllende: ['21:22', '22:05', 'De Allende breaks, then finds touch', 'De Allende perce puis trouve une touche magnifique'],
  arrache: ['24:58', '25:35', 'Lowe rips the ball three metres out', 'Lowe arrache le ballon à trois mètres'],
  ligne: ['27:28', '28:48', 'The Irish line holds', 'La ligne irlandaise tient'],
  aki: ['33:32', '34:32', 'Aki’s break', 'La percée d’Aki'],
  hansen: ['37:08', '37:46', 'Hansen’s try, Lowe with the pass, 3-⁠7', 'Essai de Hansen sur une passe de Lowe, 3-⁠7'],
  kolbe: ['56:50', '57:18', 'Kolbe’s try, 8-⁠7', 'Essai de Kolbe, 8-⁠7'],
  combinaison: ['63:05', '63:36', 'Aki and Sexton send Lowe away', 'Aki et Sexton lancent Lowe'],
  sexton: ['65:45', '66:05', 'Sexton puts Ireland back in front, 8-⁠10', 'Sexton remet l’Irlande devant, 8-⁠10'],
  degagement: ['82:22', '82:42', 'Lowe’s huge clearance', 'L’immense dégagement de Lowe'],
  crowley: ['89:05', '89:27', 'Crowley makes it 8-⁠13', 'Crowley donne cinq points d’avance, 8-⁠13'],
  maul: ['92:12', '92:58', 'The last maul is stopped', 'Le dernier maul s’arrête']
};
const REELS = [
  {name: ['Key moments', 'Moments forts'], list: ['perceeDeAllende', 'ligne', 'aki', 'hansen', 'kolbe', 'sexton', 'crowley', 'maul']},
  {name: ['Every score', 'Tous les points'], list: ['libbok', 'hansen', 'kolbe', 'sexton', 'crowley']},
  {name: ['James Lowe', 'James Lowe'], list: ['gratte', 'arrache', 'hansen', 'combinaison', 'degagement']}
];
const $ = id => document.getElementById(id);
const seconds = t => t.split(':').reduce((a, b) => a * 60 + +b, 0);
const fr = () => document.documentElement.lang === 'fr' ? 1 : 0;
let reel = 0, index = 0, player = null, ready = false, asked = false, follow = false, broken = false;
const current = () => MOMENTS[REELS[reel].list[index]];

function draw() {
  $('reels').replaceChildren(...REELS.map((r, i) => {
    const b = Object.assign(document.createElement('button'), {type: 'button', className: 'plain', textContent: r.name[fr()]});
    b.setAttribute('aria-pressed', i === reel);
    b.onclick = () => { reel = i; index = 0; draw(); if (asked) play(0); };
    return b;
  }));
  $('moments').replaceChildren(...REELS[reel].list.map((k, i) => {
    const [from, , en, french] = MOMENTS[k], li = document.createElement('li'), b = Object.assign(document.createElement('button'), {type: 'button'});
    b.append(Object.assign(document.createElement('span'), {textContent: fr() ? french : en}), Object.assign(document.createElement('time'), {textContent: from}));
    if (asked && i === index) b.setAttribute('aria-current', 'true');
    b.onclick = () => play(i);
    li.append(b);
    return li;
  }));
  $('watch').textContent = fr() ? 'Lire les highlights' : 'Play the highlights';
  $('problem').firstElementChild.textContent = fr() ? 'La vidéo ne peut pas être lue ici.' : 'The video cannot be played here.';
  $('problem').lastElementChild.textContent = fr() ? 'Ouvrir ce moment sur YouTube' : 'Open this moment on YouTube';
  $('problem').lastElementChild.href = `https://www.youtube.com/watch?v=${VIDEO}&t=${seconds(current()[0])}s`;
  $('problem').hidden = !broken;
}
function fail() { broken = true; draw(); }
function load() {
  asked = true;
  $('watch').hidden = true;
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('screen', {
      host: 'https://www.youtube-nocookie.com', videoId: VIDEO, width: '100%', height: '100%',
      playerVars: {autoplay: 1, start: seconds(current()[0]), rel: 0, playsinline: 1},
      events: {onReady: () => { ready = true; play(index); }, onError: fail}
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = fail;
  document.head.append(s);
}
function play(i) {
  index = i;
  if (!asked) load();
  else if (ready) { follow = true; player.seekTo(seconds(current()[0]), true); player.playVideo(); }
  draw();
}
// À la fin d'un moment, on saute au suivant. Si la personne se déplace elle-même dans le match, on la laisse regarder.
setInterval(() => {
  if (!ready || !follow || player.getPlayerState() !== YT.PlayerState.PLAYING) return;
  const now = player.getCurrentTime(), [from, to] = current().slice(0, 2).map(seconds);
  if (now < from - 4 || now > to + 4) { follow = false; return; }
  if (now < to) return;
  if (index + 1 < REELS[reel].list.length) play(index + 1);
  else { follow = false; player.pauseVideo(); }
}, 250);
$('watch').onclick = () => play(index);
new MutationObserver(draw).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
draw();
