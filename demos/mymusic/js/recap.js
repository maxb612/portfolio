/* ---------- Bilan : cartes 1080 × 1920 dessinées ici, à partager ---------- */
const RC={period:'short_term',style:'mix'}, covers=new Map(); let cards=[];
const W=1080,H=1920,M=84,FONT='Bahnschrift,"Arial Narrow",sans-serif';
const ROAD={red:'#c8142f',white:'#fbfcfa',black:'#111',post:'#a3abb0'};
const STYLES={
  bleu:{name:'Autoroute (bleu)',bg:'#0a50a1',ink:'#fbfcfa'},
  vert:{name:'Nationale (vert)',bg:'#006b45',ink:'#fbfcfa'},
  jaune:{name:'Déviation (jaune)',bg:'#fbc707',ink:'#111'},
  brun:{name:'Touristique (brun)',bg:'#6e3d20',ink:'#fbfcfa'},
  blanc:{name:'Locale (blanc)',bg:'#fbfcfa',ink:'#111'}};
const API_SHORT={short_term:'4 semaines',medium_term:'6 mois',long_term:'12 mois'};
const API_PERIODS={short_term:'Mes 4 dernières semaines',medium_term:'Mes 6 derniers mois',long_term:'Mes 12 derniers mois'};
const same=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

/* ----- Données ----- */
function fromHistory(year){
  const A=new Map(),T=new Map();let ms=0,count=0;
  const add=(map,k,p,heard)=>{let g=map.get(k);if(!g)map.set(k,g={ms:0,plays:0,name:p.n,artist:p.a,uri:p.u});g.ms+=p.m;g.plays+=heard;g.uri||=p.u};
  for(const p of plays){
    if(year!=='all'&&String(new Date(p.t).getFullYear())!==year)continue;
    const heard=p.m>=30000?1:0;ms+=p.m;count+=heard;add(A,p.a,p,heard);add(T,p.a+'\n'+p.n,p,heard);
  }
  const top=map=>[...map.values()].sort((a,b)=>b.ms-a.ms||b.plays-a.plays).slice(0,5);
  return{label:year==='all'?'Depuis toujours':'Mon année '+year,short:year==='all'?'Toujours':year,ms,count,nArtists:A.size,
    artists:top(A).map(g=>({name:g.artist,ms:g.ms})),tracks:top(T).map(g=>({name:g.name,artist:g.artist,ms:g.ms,uri:g.uri}))};
}
const biggest=x=>(x?.images||x?.album?.images||[])[0]?.url;
async function fromApi(range){
  const [a,t]=await Promise.all([get('artists',range),get('tracks',range)]);
  return{label:API_PERIODS[range],short:API_SHORT[range],artists:a.items.slice(0,5).map(x=>({name:x.name,img:biggest(x)})),
    tracks:t.items.slice(0,5).map(x=>({name:x.name,artist:(x.artists||[]).map(y=>y.name).join(', '),img:biggest(x)}))};
}
/* L'historique importé ne contient pas d'images : on les demande à Spotify, une fois chacune. Sans réponse, la carte affiche l'initiale. */
function cover(x){
  if(x.img)return Promise.resolve(x.img);
  const id=/^spotify:track:(\w+)$/.exec(x.uri||'')?.[1],key=x.artist?'t'+(id||x.name):'a'+x.name;
  if(!covers.has(key)){
    const job=x.artist?(id?api('/tracks/'+id).then(biggest):Promise.resolve())
      :api('/search?'+new URLSearchParams({q:x.name,type:'artist',limit:5})).then(d=>biggest(d.artists.items.find(y=>same(y.name)===same(x.name))));
    covers.set(key,job.catch(()=>{covers.delete(key)}));
  }
  return covers.get(key);
}
const picture=url=>new Promise(ok=>{if(!url)return ok(null);const i=new Image();i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=()=>ok(null);setTimeout(ok,10000,null);i.src=url});

/* ----- Dessin : la signalisation routière française, d'où vient l'esprit de Bahnschrift (DIN 1451).
   Les artistes sont des villes, les minutes des distances, la période un numéro de route. ----- */
function pen(style){
  const canvas=el('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d'),s=STYLES[style];
  c.fillStyle=s.bg;c.fillRect(0,0,W,H);
  const font=(px,w=600)=>c.font=`${w} ${px}px ${FONT}`;
  const wide=(t,px,w)=>{font(px,w);return c.measureText(t).width};
  const cut=(t,max)=>{if(c.measureText(t).width<=max)return t;const a=[...t];while(a.length&&c.measureText(a.join('').trimEnd()+'…').width>max)a.pop();return a.join('').trimEnd()+'…'};
  const text=(t,x,y,px,{max=W-2*M,w=600,ink=s.ink,align='left'}={})=>{font(px,w);c.textAlign=align;c.fillStyle=ink;c.fillText(cut(String(t),max),x,y)};
  /* Texte centré en hauteur sur `mid` : réduit jusqu'à `min`, puis deux lignes, puis coupe. */
  const fit=(t,x,mid,px,min,max,o={})=>{
    while(px>min&&wide(t,px,o.w)>max)px-=2;
    if(wide(t,px,o.w)<=max)return text(t,x,mid+px*.36,px,{...o,max});
    const lines=[''];for(const word of t.split(/\s+/)){const l=lines.at(-1),n=l?l+' '+word:word;if(l&&lines.length<2&&c.measureText(n).width>max)lines.push(word);else lines[lines.length-1]=n}
    const top=mid-(lines.length-1)*px*.53;lines.forEach((l,i)=>text(l,x,top+px*(.36+i*1.06),px,{...o,max}))};
  const plate=(x,y,w,h,r,fill,line,edge=10,gap=0)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(line){const k=gap+edge/2;c.beginPath();c.roundRect(x+k,y+k,w-2*k,h-2*k,Math.max(0,r-k));c.strokeStyle=line;c.lineWidth=edge;c.stroke()}};
  /* Cartouche rouge du numéro de route : il porte la période. */
  const route=(t,x,y,px,align='left')=>{
    const w=wide(t,px)+px*.9,h=px*1.5,left=align==='center'?x-w/2:align==='right'?x-w:x;
    plate(left,y,w,h,px*.22,ROAD.red,ROAD.white,px*.07,px*.07);text(t,left+w/2,y+h/2+px*.36,px,{ink:ROAD.white,align:'center'});return w};
  const image=(img,name,x,y,w,h=w,r=14)=>{
    c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();
    if(img){const k=Math.min(img.width/w,img.height/h);c.drawImage(img,(img.width-k*w)/2,(img.height-k*h)/2,k*w,k*h,x,y,w,h)}
    else{const q=Math.min(w,h);c.fillStyle=ROAD.post;c.fillRect(x,y,w,h);text(([...name][0]||'?').toUpperCase(),x+w/2,y+h/2+q*.2,q*.56,{ink:ROAD.black,align:'center'})}
    c.restore()};
  const post=(x,y)=>{c.fillStyle=ROAD.post;c.fillRect(x-19,y,38,H-y);c.fillStyle='rgba(0,0,0,.18)';c.fillRect(x+7,y,12,H-y)};
  return{canvas,c,s,text,fit,plate,route,image,post,wide};
}
const time=ms=>mins(ms).replace(' min',' minutes');
const km=ms=>nf.format(Math.round(ms/60000));

/* Panneau d'entrée de ville : on vient d'arriver chez l'artiste. */
function cardArtist(d,style){
  const p=pen(style),a=d.artists[0];
  p.image(a.pic,a.name,0,0,W,1180,0);p.post(270,1180);p.post(W-270,1180);
  p.plate(60,1010,W-120,390,34,ROAD.white,ROAD.red,30);
  p.fit(a.name,W/2,1205,170,92,W-310,{ink:ROAD.black,align:'center'});
  p.route(d.short,W/2,925,72,'center');
  const line=a.ms?time(a.ms)+' ensemble':'Mon artiste numéro 1';
  p.plate(130,1430,W-260,a.ms?230:140,24,ROAD.white,ROAD.black,8,8);
  if(a.ms){p.text('Mon artiste numéro 1',W/2,1524,56,{ink:ROAD.black,align:'center',max:W-330});p.text(line,W/2,1608,56,{ink:ROAD.black,align:'center',w:400,max:W-330})}
  else p.text(line,W/2,1520,56,{ink:ROAD.black,align:'center',max:W-330});
  return[p.canvas,'artiste',`${d.label}. Mon artiste numéro 1 : ${a.name}.${a.ms?' '+line+'.':''}`];
}
/* Borne kilométrique : le total parcouru, puis les deux prochaines « villes ». */
function cardTime(d,style){
  const p=pen(style),{c}=p,x=110,w=W-220,top=230,cap=680;
  const stone=()=>{c.beginPath();c.moveTo(x,H);c.lineTo(x,top+w/2);c.arc(W/2,top+w/2,w/2,Math.PI,0);c.lineTo(x+w,H);c.closePath()};
  c.save();stone();c.clip();c.fillStyle=ROAD.white;c.fillRect(0,0,W,H);c.fillStyle=ROAD.red;c.fillRect(0,0,W,cap);
  c.fillStyle='rgba(0,0,0,.1)';c.fillRect(x+w-46,0,46,H);c.restore();
  if(p.s.bg===ROAD.white){stone();c.strokeStyle=ROAD.black;c.lineWidth=10;c.stroke()}
  p.fit(d.short,W/2-14,505,190,100,600,{ink:ROAD.white,align:'center'});
  const mid=W/2-14,o={ink:ROAD.black,align:'center',max:w-150};
  p.fit(km(d.ms),mid,900,300,120,w-150,o);p.text("minutes d'écoute",mid,1110,84,o);
  const days=d.ms/864e5;p.text(days>=2?`soit ${nf.format(Math.round(days))} jours sans pause`:`soit ${nf.format(Math.round(d.ms/36e5))} heures`,mid,1190,52,{...o,w:400});
  d.artists.slice(0,3).forEach((a,i)=>{const y=1390+i*112,n=km(a.ms),nw=p.wide(n,60);p.text(a.name,x+56,y,60,{ink:ROAD.black,max:w-166-nw});p.text(n,x+w-84,y,60,{ink:ROAD.black,align:'right'})});
  p.text(`${nf.format(d.count)} écoutes, ${nf.format(d.nArtists)} artistes`,mid,1770,48,{...o,w:400});
  return[p.canvas,'temps',`${d.label}. ${time(d.ms)} de musique, ${nf.format(d.count)} écoutes, ${nf.format(d.nArtists)} artistes.`];
}
/* Grand panneau de direction : noms à gauche, distances à droite. */
function cardArtists(d,style){
  const p=pen(style),{s}=p,timed=d.artists[0].ms;p.plate(0,0,W,H,0,s.bg);p.plate(28,28,W-56,H-56,70,s.bg,s.ink,12);
  p.route(d.short,M+10,150,64);p.text('Mes artistes',M+10,420,140);
  if(timed)p.text('min',W-M-10,520,48,{align:'right',w:400});
  d.artists.forEach((a,i)=>{
    const y=560+i*238,n=timed?km(a.ms):'',nw=n?p.wide(n,64)+36:0,left=M+300;
    p.text(i+1,M+10,y+122,96);p.image(a.pic,a.name,M+90,y,180);
    p.fit(a.name,left,y+90,72,58,W-M-10-left-nw);if(n)p.text(n,W-M-10,y+113,64,{align:'right'})});
  return[p.canvas,'top-artistes',`${d.label}. Mes artistes : ${d.artists.map((x,i)=>i+1+', '+x.name).join(' ; ')}.`];
}
/* Flèches de carrefour sur un mât : la première est la plus grande. */
function cardTracks(d,style){
  const p=pen(style),{c}=p;p.post(W/2,150);p.route(d.short,W/2,120,64,'center');
  p.plate(190,250,W-380,170,24,ROAD.white,ROAD.black,8,8);p.text('Mes titres',W/2,370,104,{ink:ROAD.black,align:'center'});
  let y=470;
  d.tracks.forEach((t,i)=>{
    const h=i?218:300,x=50,end=W-40,tip=h*.34,shape=k=>{c.beginPath();c.moveTo(x+k,y+k);c.lineTo(end-tip-k*.4,y+k);c.lineTo(end-k*1.2,y+h/2);c.lineTo(end-tip-k*.4,y+h-k);c.lineTo(x+k,y+h-k);c.closePath()};
    c.lineJoin='round';shape(0);c.fillStyle=ROAD.white;c.fill();shape(12);c.strokeStyle=ROAD.black;c.lineWidth=8;c.stroke();
    const q=h-56,left=x+28+q+30,max=end-tip-left-12;p.image(t.pic,t.name,x+28,y+28,q,q,8);
    p.fit(t.name,left,y+h*(i?.35:.37),i?60:80,i?48:58,max,{ink:ROAD.black});
    p.text(t.artist,left,y+h*(i?.8:.82),i?40:46,{ink:ROAD.black,w:400,max});y+=h+24});
  return[p.canvas,'top-titres',`${d.label}. Mes titres : ${d.tracks.map((x,i)=>i+1+', '+x.name).join(' ; ')}.`];
}
/* Tout le trajet sur un seul panneau. */
function cardSummary(d,style){
  const p=pen(style),{s,c}=p,a=d.artists[0]||d.tracks[0],R=W-M-10,L=M+10;p.plate(28,28,W-56,H-56,70,s.bg,s.ink,12);
  p.image(a.pic,a.name,L,110,330);p.route(d.short,L+370,110,64);p.fit('Mon bilan',L+370,350,116,80,R-L-370);
  const step=d.ms?80:108,second=570+4*step+130;
  const block=(title,list,y)=>{p.text(title,L,y,48,{w:400});list.forEach((x,i)=>{const n=x.ms&&!x.artist?km(x.ms):'',b=y+84+i*step;p.text(i+1,L,b,62);p.text(x.name,L+64,b,62,{max:R-L-64-(n?p.wide(n,62)+30:0)});if(n)p.text(n,R,b,62,{align:'right'})})};
  const rule=y=>{c.fillStyle=s.ink;c.fillRect(34,y,W-68,12)};
  rule(480);block('Artistes',d.artists,570);rule(second);block('Titres',d.tracks,second+90);
  if(d.ms){rule(1560);p.text("Temps d'écoute",L,1650,48,{w:400});p.fit(time(d.ms),L,1740,120,70,R-L)}
  return[p.canvas,'resume',`${d.label}. Artistes : ${d.artists.map(x=>x.name).join(', ')}. Titres : ${d.tracks.map(x=>x.name).join(', ')}.${d.ms?' '+time(d.ms)+'.':''}`];
}
function draw(d){
  const A=d.artists.length,T=d.tracks.length;
  return[[A&&cardArtist,'jaune'],[d.ms&&cardTime,'vert'],[A&&cardArtists,'bleu'],[T&&cardTracks,'brun'],[(A||T)&&cardSummary,'blanc']].filter(([f])=>f)
    .map(([f,mix])=>f(d,RC.style==='mix'?mix:RC.style)).map(([canvas,name,alt])=>({canvas,name,alt}));
}

/* ----- Page ----- */
const fileName=c=>`mymusic-${same($('rperiod').selectedOptions[0].text).replace(/[^a-z0-9]+/g,'-')}-${c.name}.png`;
const png=c=>new Promise((ok,ko)=>c.canvas.toBlob(b=>b?ok(b):ko(new Error("L'image n'a pas pu être créée.")),'image/png'));
async function download(c){const a=el('a');a.href=URL.createObjectURL(await png(c));a.download=fileName(c);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function periods(){
  const years=[...new Set(plays.map(p=>new Date(p.t).getFullYear()))].sort((a,b)=>b-a).map(String),s=$('rperiod');
  const options=[...Object.entries({...API_SHORT,long_term:'1 an'}),...years.map(y=>[y,y]),...(years.length?[['all','Toujours']]:[])];
  if(!options.some(([v])=>v===RC.period))RC.period='short_term';
  s.replaceChildren(...options.map(([v,t])=>new Option(t,v)));s.value=RC.period;$('rnote').hidden=years.length>0;
}
async function renderRecap(id){
  $('list').replaceChildren();$('rall').disabled=true;status('Création des cartes…');
  try{
    plays??=await db('readonly',s=>s.get('plays'))||[];if(id!==request)return;
    periods();
    const d=API_PERIODS[RC.period]?await fromApi(RC.period):fromHistory(RC.period);
    await Promise.all([...d.artists,...d.tracks].map(async x=>{x.pic=await picture(await cover(x))}));
    if(id!==request)return;
    cards=draw(d);
    $('cards').replaceChildren(...cards.map(c=>{
      const f=el('figure'),bar=el('div','bar'),save=el('button','','Télécharger'),copy=el('button','',"Copier l'image");
      c.canvas.setAttribute('role','img');c.canvas.setAttribute('aria-label',c.alt);
      save.onclick=()=>download(c).then(()=>status('Carte téléchargée.')).catch(fail);
      copy.onclick=()=>navigator.clipboard.write([new ClipboardItem({'image/png':png(c)})]).then(()=>status('Image copiée : colle-la où tu veux.')).catch(()=>status('Le navigateur a refusé la copie. Utilise « Télécharger ».',true));
      bar.append(save,copy);f.append(c.canvas,bar);return f}));
    $('rall').disabled=!cards.length;
    status(cards.length?`${cards.length} cartes au format story.`:'Spotify ne renvoie rien pour cette période.');
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('cards').animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
  }catch(e){if(id===request){cards=[];$('cards').replaceChildren();fail(e)}}
}
$('rstyle').append(new Option('Couleurs variées','mix'),...Object.entries(STYLES).map(([k,s])=>new Option(s.name,k)));
$('rperiod').onchange=e=>{RC.period=e.target.value;render()};
$('rstyle').onchange=e=>{RC.style=e.target.value;render()};
$('rall').onclick=async()=>{
  $('rall').disabled=true;
  try{for(const c of [...cards]){await download(c);await sleep(300)}status('Cartes téléchargées. Si le navigateur le demande, autorise plusieurs téléchargements.')}
  catch(e){fail(e)}finally{$('rall').disabled=false}
};
