// Trois sources, une même interface :
// { pret, temps, duree, enLecture, aller(s), basculer(), vitesse(v), detruire() }
import { formatTemps } from './logique.js';

const el = (balise, props = {}, ...enfants) => {
  const n = Object.assign(document.createElement(balise), props);
  n.append(...enfants);
  return n;
};
const message = (texte, ...plus) => el('div', { className: 'message' }, el('p', { textContent: texte }), ...plus);

export function lecteurFichier(ecran, { nom, choisir }) {
  let video = null;
  let url = null;
  let vitesse = 1;
  let demo = null;
  const bouton = () => el('button', { type: 'button', className: 'btn', textContent: 'Choisir la vidéo', onclick: choisir });
  const liberer = () => {
    if (video) { video.onerror = null; video.removeAttribute('src'); video.load(); }
    if (url) URL.revokeObjectURL(url);
    video = url = null;
  };
  ecran.replaceChildren(message(nom ? `Rouvre la vidéo de ce match : ${nom}` : 'Choisis le fichier vidéo du match. Il reste sur ton PC.', bouton()));
  const lecteur = {
    charger(fichier, position = 0) {
      liberer();
      url = fichier === demo ? null : URL.createObjectURL(fichier);
      video = el('video', { src: url ?? '../match-demo.mp4', preload: 'auto' });
      const v = video;
      v.onloadedmetadata = () => {
        v.playbackRate = vitesse;
        if (position < v.duration) v.currentTime = position;
        // Son lisible mais image inconnue du navigateur : l'écran resterait noir sans explication.
        if (!v.videoWidth) v.onerror();
      };
      v.onerror = () => {
        liberer();
        ecran.replaceChildren(message('Le navigateur ne sait pas lire cette vidéo. Convertis-la en MP4 (H.264, son AAC), par exemple avec HandBrake, puis choisis le nouveau fichier.', bouton()));
      };
      ecran.replaceChildren(v);
    },
    get pret() { return !!video && video.readyState > 0; },
    get temps() { return video?.currentTime ?? 0; },
    get duree() { return Number.isFinite(video?.duration) ? video.duration : 0; },
    get enLecture() { return !!video && !video.paused; },
    aller(s) { if (this.pret) video.currentTime = Math.max(0, Math.min(s, this.duree || s)); },
    basculer() { if (video) video.paused ? video.play().catch(() => {}) : video.pause(); },
    vitesse(v) { vitesse = v; if (video) video.playbackRate = v; },
    detruire: liberer,
  };
  // Démo : la vidéo du match inventé se charge toute seule.
  if (nom === 'match-demo.mp4') lecteur.charger(demo);
  return lecteur;
}

let apiYoutube;
function chargerApi() {
  apiYoutube ??= new Promise((ok, ko) => {
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = el('script', { src: 'https://www.youtube.com/iframe_api' });
    s.onerror = () => { apiYoutube = undefined; s.remove(); ko(new Error('hors ligne')); };
    document.head.append(s);
  });
  return apiYoutube;
}

export function lecteurYoutube(ecran, { id, position = 0 }) {
  let joueur = null;
  let pret = false;
  let fini = false;
  const echec = (texte) => { pret = false; if (!fini) ecran.replaceChildren(message(texte)); };
  ecran.replaceChildren(message('Chargement de la vidéo YouTube…'));
  chargerApi().then((YT) => {
    if (fini) return;
    const cible = el('div');
    ecran.replaceChildren(cible);
    joueur = new YT.Player(cible, {
      host: 'https://www.youtube-nocookie.com',
      videoId: id,
      playerVars: { start: Math.floor(position), rel: 0, playsinline: 1, disablekb: 1, origin: location.origin },
      events: {
        onReady: () => { pret = true; },
        onError: ({ data }) => echec([101, 150, 153].includes(data)
          ? 'Cette vidéo ne peut pas être lue hors de YouTube. Ouvre-la sur YouTube et passe ce match en mode Chrono avec « Modifier ».'
          : 'Vidéo YouTube introuvable ou illisible. Vérifie le lien avec « Modifier ».'),
      },
    });
  }).catch(() => echec('YouTube est injoignable. Vérifie ta connexion, puis rouvre le match.'));
  return {
    get pret() { return pret; },
    get temps() { return pret ? joueur.getCurrentTime() ?? 0 : 0; },
    get duree() { return pret ? joueur.getDuration() ?? 0 : 0; },
    get enLecture() { return pret && [1, 3].includes(joueur.getPlayerState()); },
    aller(s) { if (pret) joueur.seekTo(Math.max(0, s), true); },
    basculer() { if (pret) this.enLecture ? joueur.pauseVideo() : joueur.playVideo(); },
    vitesse(v) { if (pret) joueur.setPlaybackRate(v); },
    detruire() { fini = true; pret = false; joueur?.destroy?.(); },
  };
}

export function lecteurChrono(ecran, { position = 0 }) {
  let base = position;
  let depart = null;
  const temps = () => base + (depart === null ? 0 : (performance.now() - depart) / 1000);
  const cadran = el('div', { className: 'chrono' });
  ecran.replaceChildren(cadran);
  const afficher = () => { cadran.textContent = formatTemps(temps()); };
  const minuterie = setInterval(afficher, 200);
  afficher();
  return {
    pret: true,
    duree: 0,
    get temps() { return temps(); },
    get enLecture() { return depart !== null; },
    aller(s) { base = Math.max(0, s); if (depart !== null) depart = performance.now(); afficher(); },
    basculer() { base = temps(); depart = depart === null ? performance.now() : null; },
    vitesse() {},
    detruire() { clearInterval(minuterie); },
  };
}
