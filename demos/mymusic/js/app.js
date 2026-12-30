$('uri').textContent=REDIRECT;
$('views').onclick=$('ranges').onclick=$('saves').onclick=e=>{const b=e.target.closest('button');if(!b)return;state[{views:'view',ranges:'range',saves:'save'}[e.currentTarget.id]]=b.dataset.v;render()};
$('form').onsubmit=e=>{e.preventDefault();S.clientId=$('cid').value.trim();login().catch(fail)};
$('logout').onclick=()=>{forget();show()};
$('export').onclick=async()=>{
  const b=$('export');b.disabled=true;
  try{
    const out={exporte_le:new Date().toISOString(),top:{}};
    for(const v of ['tracks','artists']){out.top[v]={};for(const r of ['short_term','medium_term','long_term'])out.top[v][r]=(await get(v,r)).items}
    out.ecoutes_recentes=(await get('recent')).items;
    for(const [key,path,name] of [['titres_enregistres','tracks','titres'],['albums_enregistres','albums','albums'],['podcasts_enregistres','shows','podcasts'],['livres_audio_enregistres','audiobooks','livres audio']]){
      const all=out[key]=[];
      for(let o=0;;o+=50){const d=await api(`/me/${path}?limit=50&offset=${o}`);all.push(...d.items);status(`Export : ${all.length} ${name} sur ${d.total}…`);if(!d.next)break}
    }
    const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));a.download='mes-stats-spotify.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    status('Export terminé : mes-stats-spotify.json');
  }catch(e){fail(e)}finally{b.disabled=false}
};
$('years').onclick=e=>{const b=e.target.closest('button');if(!b)return;HF.year=b.dataset.y;HF.month='all';render()};
$('month').onchange=e=>{HF.month=e.target.value;render()};
$('kind').onchange=$('sort').onchange=()=>render();
$('pick').onclick=()=>$('files').click();
$('files').onchange=async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  $('pick').disabled=true;
  try{const bad=await importFiles(files);HF.year=HF.month='all';if(state.view==='history')await renderHistory(++request,bad.length?'Fichiers illisibles ignorés : '+bad.join(', ')+'.':'')}
  catch(x){status(x.message||String(x),true)}finally{$('pick').disabled=false}
};
$('wipe').onclick=async()=>{
  if(!confirm("Effacer l'historique importé de ce navigateur ? Tes fichiers Spotify ne sont pas touchés."))return;
  try{await db('readwrite',s=>s.delete('plays'));plays=[];HF.year=HF.month='all';render()}catch(x){status(x.message,true)}
};
/* La porte s'ouvre sur l'arrière-salle : son noir remplit l'écran, puis la page change. */
$('door').onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  e.preventDefault();const r=$('door').getBoundingClientRect(),v=el('div','through');
  v.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;document.body.append(v);
  const k=2.2*Math.max(innerWidth/r.width,innerHeight/r.height);
  v.animate([{transform:'none'},{transform:`scale(${k})`}],{duration:420,easing:'cubic-bezier(.7,0,.9,.4)',fill:'forwards'});setTimeout(()=>location.assign('club.html'),430);
};
addEventListener('pageshow',e=>{if(e.persisted)document.querySelector('.through')?.remove()});
addEventListener('resize',()=>{if(!$('nav').hidden)mark()});

(async()=>{
  const q=new URLSearchParams(location.search);
  if(!q.has('code')&&!q.has('error'))return show();
  history.replaceState(null,'','/');
  const {verifier,state:st}=sessionStorage; sessionStorage.clear();
  let problem='';
  if(!st||q.get('state')!==st)problem='Connexion non reconnue. Recommence.';
  else if(q.has('error'))problem=q.get('error')==='access_denied'?"Tu as refusé l'accès.":'Erreur Spotify : '+q.get('error');
  else try{await tokenCall({grant_type:'authorization_code',code:q.get('code'),redirect_uri:REDIRECT,code_verifier:verifier})}catch(e){problem=e instanceof TypeError?'Impossible de joindre Spotify.':e.message}
  show(); if(problem)status(problem,true);
})();
