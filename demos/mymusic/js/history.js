/* ---------- Historique importé, gardé dans ce navigateur (IndexedDB) ---------- */
const HF={year:'all',month:'all'}; let plays=null;
function db(mode,fn){return new Promise((ok,ko)=>{
  const o=indexedDB.open('historique',1);
  o.onupgradeneeded=()=>o.result.createObjectStore('h'); o.onerror=()=>ko(o.error);
  o.onsuccess=()=>{const t=o.result.transaction('h',mode),q=fn(t.objectStore('h'));t.oncomplete=()=>{o.result.close();ok(q.result)};t.onabort=()=>{o.result.close();ko(t.error)}};
})}
/* Ne garde que l'utile : l'adresse IP, l'appareil et le pays des fichiers sont ignorés. */
function parsePlay(e){
  if(e&&typeof e.ms_played==='number'&&e.ts)return e.master_metadata_track_name?{ext:true,t:Date.parse(e.ts),m:e.ms_played,n:e.master_metadata_track_name,a:e.master_metadata_album_artist_name||'Artiste inconnu',u:e.spotify_track_uri||''}:null;
  if(e&&typeof e.msPlayed==='number'&&e.endTime&&e.trackName)return{ext:false,t:Date.parse(e.endTime.replace(' ','T')+':00Z'),m:e.msPlayed,n:e.trackName,a:e.artistName||'Artiste inconnu',u:''};
  return null;
}
async function importFiles(files){
  const all=[],bad=[];
  for(const [i,f] of files.entries()){
    status(`Lecture du fichier ${i+1} sur ${files.length}…`);
    try{const d=JSON.parse(await f.text());if(!Array.isArray(d))throw 0;for(const e of d){const p=parsePlay(e);if(p&&!Number.isNaN(p.t))all.push(p)}}
    catch{bad.push(f.name)}
  }
  /* Les deux formats se recouvrent : si l'historique étendu est là, lui seul compte. */
  const ext=all.some(p=>p.ext),seen=new Set(),out=[];
  for(const p of all){
    if(ext){if(!p.ext)continue;const k=p.t+'|'+p.m+'|'+p.a+'|'+p.n;if(seen.has(k))continue;seen.add(k)}
    out.push({t:p.t,m:p.m,n:p.n,a:p.a,u:p.u});
  }
  if(!out.length)throw new Error("Aucune écoute trouvée. Choisis les fichiers dont le nom commence par « Streaming_History_Audio »."+(bad.length?' Illisibles : '+bad.join(', '):''));
  await db('readwrite',s=>s.put(out,'plays')); plays=out;
  return bad;
}
const nf=new Intl.NumberFormat('fr-FR'), mins=ms=>nf.format(Math.round(ms/60000))+' min';
async function renderHistory(id,note=''){
  try{plays??=await db('readonly',s=>s.get('plays'))||[]}catch(e){if(id===request)status("Impossible de lire l'historique enregistré : "+e.message,true);return}
  if(id!==request)return;
  const has=plays.length>0;
  $('intro').hidden=has;$('filters').hidden=$('wipe').hidden=!has;$('pick').textContent=has?'Remplacer les fichiers':'Importer mes fichiers';
  if(!has){$('list').replaceChildren();status(note);return}
  const years=new Map(),groups=new Map(),months=new Set();let total=0,count=0,ms0=0;
  for(const p of plays){
    const d=new Date(p.t),y=String(d.getFullYear()),m=String(d.getMonth()); ms0+=p.m;
    years.set(y,(years.get(y)||0)+p.m);
    if(HF.year!=='all'&&y!==HF.year)continue; months.add(+m);
    if(HF.month!=='all'&&m!==HF.month)continue;
    const heard=p.m>=30000?1:0; total+=p.m;count+=heard;
    const k=$('kind').value==='artists'?p.a:p.a+'\n'+p.n;let g=groups.get(k);
    if(!g)groups.set(k,g={ms:0,plays:0,p});
    g.ms+=p.m;g.plays+=heard;if(!g.p.u&&p.u)g.p=p;
  }
  const focused=document.activeElement?.dataset?.y;
  $('years').replaceChildren(...[['all',ms0],...[...years].sort((a,b)=>b[0]-a[0])].map(([y,ms])=>{const b=el('button','',y==='all'?'Toujours':y);b.dataset.y=y;b.setAttribute('aria-pressed',y===HF.year);b.append(el('small','',mins(ms)));return b}));
  if(focused)$('years').querySelector(`[data-y="${focused}"]`)?.focus();
  const mo=$('month');mo.hidden=HF.year==='all';
  mo.replaceChildren(new Option("Toute l'année",'all'),...[...months].sort((a,b)=>a-b).map(m=>new Option(new Date(2020,m,1).toLocaleString('fr-FR',{month:'long'}),m)));mo.value=HF.month;
  const by=$('sort').value,artists=$('kind').value==='artists',other=by==='ms'?'plays':'ms';
  const top=[...groups.values()].sort((a,b)=>b[by]-a[by]||b[other]-a[other]).slice(0,100);
  $('list').replaceChildren(...top.map((g,i)=>{
    const li=el('li','h'),t=el('div','t'),a=el('a','',artists?g.p.a:g.p.n),tid=/^spotify:track:(\w+)$/.exec(g.p.u)?.[1];
    if(tid&&!artists){a.href='https://open.spotify.com/track/'+tid;a.target='_blank';a.rel='noopener'}
    t.append(a);if(!artists)t.append(el('small','',g.p.a));
    li.append(el('span','n ranked',i+1),t,el('time','',`${mins(g.ms)} · ${nf.format(g.plays)} écoute${g.plays>1?'s':''}`));return li}));
  status(`${note?note+' ':''}${mins(total)} (${nf.format(Math.round(total/3600000))} h), ${nf.format(count)} écoutes de 30 secondes ou plus.`);
}
