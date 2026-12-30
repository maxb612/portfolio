/* ---------- Affichage ---------- */
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
function row(entry,i,view){
  const it=entry.track||entry.show||(entry.added_at&&entry.album)||entry, li=el('li');
  li.append(el('span','n'+(['tracks','artists','albums'].includes(view)?' ranked':''),i+1));
  const src=(it.album?.images||it.images||[]).at(-2)?.url||(it.album?.images||it.images||[])[0]?.url;
  const pic=el(src?'img':'span','pic'); if(src){pic.src=src;pic.alt='';pic.loading='lazy'} li.append(pic);
  const t=el('div','t'), a=el('a','',it.name||'Sans titre');
  const url=it.external_urls?.spotify; if(url?.startsWith('https://')){a.href=url;a.target='_blank';a.rel='noopener'}
  t.append(a); if(it.artists)t.append(el('small','',it.artists.map(x=>x.name).join(', '))); li.append(t);
  if(view==='albums')li.append(el('time','',`${entry.count} titre${entry.count>1?'s':''}`));
  const when=entry.played_at||entry.added_at;
  if(when){const d=el('time','',new Date(when).toLocaleString('fr-FR',entry.played_at?{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short',year:'numeric'}));d.dateTime=when;li.append(d)}
  return li;
}
function mark(){
  for(const [id,v] of [['views',state.view],['ranges',state.range],['saves',state.save]])
    for(const b of $(id).querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.v===v);
  $('hist').hidden=state.view!=='history';
  $('recap').hidden=$('cards').hidden=state.view!=='recap';
  $('ranges').hidden=!['tracks','artists','albums'].includes(state.view);
  $('saves').hidden=state.view!=='saved';
  const b=$('views').querySelector('[aria-pressed=true]');
  $('views').querySelector('i').style.transform=`translate(${b.offsetLeft}px,${b.offsetTop+b.offsetHeight-3}px) scaleX(${b.offsetWidth})`;
}
function fail(e){
  if(e.auth){forget();show();status(e.message+' Reconnecte-toi.',true)}
  else status(e instanceof TypeError?'Impossible de joindre Spotify. Vérifie ta connexion internet.':e.message,true);
}
async function render(){
  const id=++request,{range}=state,view=state.view==='saved'?state.save:state.view; mark();
  if(view==='history')return renderHistory(id);
  if(view==='recap')return renderRecap(id);
  status('Chargement…');
  try{
    const d=await get(view,range); if(id!==request)return;
    const items=(d.items||[]).filter(x=>x&&(!('track' in x)||x.track));
    $('list').replaceChildren(...items.map((x,i)=>row(x,i,view)));
    status(!items.length?'Spotify ne renvoie rien pour cette vue.':state.view==='saved'?`${d.total} au total, ${items.length} affichés.`:view==='albums'?'Les albums les plus présents dans ton top 50 titres.':view==='recent'?`Tes ${items.length} dernières écoutes.`:`Ton top ${items.length}, classé par Spotify.`);
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('list').animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
  }catch(e){if(id===request){$('list').replaceChildren();fail(e)}}
}
function show(){
  const on=!!S.refresh;
  $('setup').hidden=on;if(!on)$('hist').hidden=$('recap').hidden=$('cards').hidden=true;$('nav').hidden=$('actions').hidden=!on;
  if(!on){$('list').replaceChildren();$('title').textContent='MyMusic';$('cid').value=S.clientId||'';status('');return}
  render();
  api('/me').then(m=>{if(S.refresh&&m.display_name)$('title').textContent='Les écoutes de '+m.display_name}).catch(()=>{});
}
