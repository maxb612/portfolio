const $=id=>document.getElementById(id), S=localStorage;
const REDIRECT='http://127.0.0.1:8888/' /* déclarée telle quelle chez Spotify */;
const SCOPES='user-top-read user-read-recently-played user-library-read';
const state={view:'tracks',range:'short_term',save:'saved'}, cache=new Map();
let request=0, refreshing=null;

const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const random=()=>b64(crypto.getRandomValues(new Uint8Array(48)));
const status=(text,err=false)=>{$('status').textContent=text;$('status').classList.toggle('err',err)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- Connexion : OAuth avec PKCE, sans secret ---------- */
async function login(){
  const verifier=random(), st=random();
  sessionStorage.verifier=verifier; sessionStorage.state=st;
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
  location.assign('https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:S.clientId,response_type:'code',redirect_uri:REDIRECT,scope:SCOPES,state:st,code_challenge_method:'S256',code_challenge:b64(hash)}));
}
async function tokenCall(params){
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:S.clientId,...params})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){const e=new Error('Spotify a refusé la connexion : '+(d.error_description||d.error||r.status));e.auth=r.status===400||r.status===401;throw e}
  S.access=d.access_token; S.expires=Date.now()+(d.expires_in-60)*1000;
  if(d.refresh_token)S.refresh=d.refresh_token;
}
function refresh(){return refreshing??=tokenCall({grant_type:'refresh_token',refresh_token:S.refresh}).finally(()=>refreshing=null)}
function forget(){['access','expires','refresh'].forEach(k=>S.removeItem(k));cache.clear();request++}

async function api(path){
  for(let i=0,renewed=false;i<5;i++){
    if(Date.now()>Number(S.expires||0))await refresh();
    const r=await fetch('https://api.spotify.com/v1'+path,{headers:{Authorization:'Bearer '+S.access}});
    if(r.ok)return r.json();
    if(r.status===401&&!renewed){renewed=true;await refresh();continue}
    if(r.status===429){
      const s=Number(r.headers.get('Retry-After'))||2;
      if(s>30)throw new Error(`Trop de demandes. Spotify demande d'attendre ${s} secondes.`);
      await sleep(s*1000);continue}
    const text=await r.text();
    const e=new Error(r.status===403?"Spotify refuse l'accès (403). Vérifie dans le tableau de bord que ton compte est autorisé pour cette application. Réponse : "+text.slice(0,200):`Erreur Spotify ${r.status} : ${text.slice(0,200)}`);
    e.auth=r.status===401;throw e;
  }
  throw new Error('Spotify limite les demandes. Réessaie dans un moment.');
}

/* ---------- Données ---------- */
/* Les albums les plus présents dans un top de titres : l'API n'a pas de top albums. */
function albumsOf(tracks){
  const m=new Map();
  for(const t of tracks){const a=t?.album;if(!a?.name)continue;const k=a.id||a.name,g=m.get(k)||{...a,count:0};g.count++;m.set(k,g)}
  return[...m.values()].sort((a,b)=>b.count-a.count);
}
const paths={
  tracks:r=>`/me/top/tracks?limit=50&time_range=${r}`,
  artists:r=>`/me/top/artists?limit=50&time_range=${r}`,
  recent:()=>'/me/player/recently-played?limit=50',
  saved:()=>'/me/tracks?limit=50',
  savedAlbums:()=>'/me/albums?limit=50',
  savedShows:()=>'/me/shows?limit=50',
  savedBooks:()=>'/me/audiobooks?limit=50'};
async function get(view,range){
  if(view==='albums')return{items:albumsOf((await get('tracks',range)).items||[])};
  const p=paths[view](range);
  if(!cache.has(p))cache.set(p,await api(p));
  return cache.get(p);
}
