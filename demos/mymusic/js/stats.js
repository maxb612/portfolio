/* ---------- Arrière-salle : les huit statistiques. Fonctions pures, testées par tests/stats.test.mjs ----------
   Chaque piste rend {bars:[{label,name,value,text}],title,note}, ou {why} quand elle ne peut pas être calculée.
   `axis` : les libellés sont courts et ordonnés, ils s'affichent sous les tubes. */
const DAY=864e5, NUM=new Intl.NumberFormat('fr-FR');
const many=(n,one,more=one+'s')=>`${NUM.format(n)} ${n>1?more:one}`;
const span=ms=>{const m=Math.round(ms/6e4);return m<60?m+' min':`${NUM.format(Math.floor(m/60))} h${m%60?' '+String(m%60).padStart(2,'0'):''}`};
const best=bars=>bars.reduce((a,b)=>b.value>a.value?b:a);
const dayOf=t=>{const d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()};
const longDate=t=>new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
const NEED="Cette piste a besoin de ton historique complet. Importe-le dans l'onglet « Historique » de MyMusic : la salle s'allumera ici.";
const uniqueTracks=tops=>[...new Map(['short_term','medium_term','long_term'].flatMap(r=>tops.tracks[r]||[]).filter(Boolean).map(t=>[t.id||t.name+t.artists?.[0]?.name,t])).values()];

const PISTES=[
{id:'heures',name:'Heures',gel:[.42,.25,1],axis:true,make({plays,recent}){
  const full=plays.length>0,h=Array(24).fill(0);
  if(full)for(const p of plays)h[new Date(p.t-p.m).getHours()]+=p.m;
  else for(const p of recent)h[new Date(p.played_at).getHours()]++;
  if(!h.some(Boolean))return{why:'Spotify ne renvoie aucune écoute récente.'};
  const bars=h.map((value,i)=>({label:i%3?'':i+' h',name:`${i} h à ${(i+1)%24} h`,value,text:full?span(value):many(value,'écoute')}));
  return{bars,title:`Ton heure, c’est ${h.indexOf(Math.max(...h))} h.`,note:full?'Temps d’écoute cumulé pour chaque heure de la journée.':`D’après tes ${recent.length} dernières écoutes seulement. Avec ton historique, ce sera toute ta vie d’auditeur.`}}},
{id:'decennies',name:'Décennies',gel:[1,.5,.12],axis:true,make({tops}){
  const c=new Map();for(const t of uniqueTracks(tops)){const y=+String(t.album?.release_date||'').slice(0,4);if(y>1900){const d=Math.floor(y/10)*10;c.set(d,(c.get(d)||0)+1)}}
  if(!c.size)return{why:'Spotify ne donne pas les dates de sortie de tes titres.'};
  const from=Math.min(...c.keys()),to=Math.max(...c.keys()),bars=[],total=[...c.values()].reduce((a,b)=>a+b);
  for(let d=from;d<=to;d+=10){const n=c.get(d)||0;bars.push({label:String(d),name:`Années ${d}`,value:n,text:many(n,'titre')})}
  const b=best(bars);
  return{bars,title:`${Math.round(b.value/total*100)} % de tes titres viennent des ${b.name.toLowerCase()}.`,note:`Date de sortie des ${total} titres différents de tes trois tops. Une réédition compte à sa nouvelle date.`}}},
{id:'durees',name:'Durées',gel:[.05,.8,.75],axis:true,make({tops}){
  const T=uniqueTracks(tops).filter(t=>t.duration_ms>0),bins=Array(12).fill(0);if(!T.length)return{why:'Spotify ne renvoie aucun titre dans tes tops.'};
  for(const t of T)bins[Math.max(0,Math.min(11,Math.floor(t.duration_ms/3e4)-3))]++;
  const at=i=>`${Math.floor((i+3)/2)}:${(i+3)%2?'30':'00'}`,mid=T.map(t=>t.duration_ms).sort((a,b)=>a-b)[Math.floor(T.length/2)],s=Math.round(mid/1000);
  return{bars:bins.map((n,i)=>({label:i%2?at(i):'',name:i===0?'Moins de 2:00':i===11?'7:00 et plus':`De ${at(i)} à ${at(i+1)}`,value:n,text:many(n,'titre')})),
    title:`Ton titre type dure ${Math.floor(s/60)} min ${String(s%60).padStart(2,'0')}.`,note:`Durée des ${T.length} titres différents de tes trois tops. La moitié est plus courte, l’autre plus longue.`}}},
{id:'piliers',name:'Piliers',gel:[1,.12,.45],make({tops}){
  const c=new Map(),T=uniqueTracks(tops);for(const t of T)for(const n of new Set((t.artists||[]).map(a=>a.name)))c.set(n,(c.get(n)||0)+1);
  const bars=[...c].sort((a,b)=>b[1]-a[1]).slice(0,16).map(([name,value])=>({name,value,text:many(value,'titre')}));
  if(!bars.length)return{why:'Spotify ne renvoie aucun titre dans tes tops.'};
  return{bars,title:`${bars[0].name} signe ${many(bars[0].value,'titre')} de tes tops.`,note:`Artistes les plus présents parmi les ${T.length} titres différents de tes trois tops, duos compris.`}}},
{id:'fideles',name:'Fidèles',gel:[.1,.42,1],make({tops}){
  const R=['short_term','medium_term','long_term'].map(r=>(tops.artists[r]||[]).map(a=>a.name));
  const all=R[0].filter(n=>R[1].includes(n)&&R[2].includes(n)).map(name=>({name,rank:R.reduce((s,l)=>s+l.indexOf(name)+1,0)/3})).sort((a,b)=>a.rank-b.rank);
  if(!all.length)return{why:'Aucun artiste n’est à la fois dans tes trois tops : tu changes tout le temps.'};
  return{bars:all.slice(0,16).map(a=>({name:a.name,value:51-a.rank,text:`${NUM.format(Math.round(a.rank*10)/10)}ᵉ place en moyenne`})),
    title:all.length>1?`${all.length} artistes ne te quittent jamais.`:`${all[0].name} ne te quitte jamais.`,note:'Présents à la fois sur 4 semaines, 6 mois et 1 an. Plus le tube est long, plus l’artiste est haut dans tes tops.'}}},
{id:'mois',name:'Mois',gel:[.2,1,.35],axis:true,make({plays}){
  if(!plays.length)return{why:NEED};
  const c=new Map();let last=-Infinity,first=Infinity;
  for(const p of plays){const d=new Date(p.t),k=d.getFullYear()*12+d.getMonth();c.set(k,(c.get(k)||0)+p.m);if(k>last)last=k;if(k<first)first=k}
  const bars=[];for(let k=Math.max(first,last-35);k<=last;k++){const y=Math.floor(k/12),m=k%12,v=c.get(k)||0;bars.push({label:m===0||(!bars.length&&m<9)?String(y):'',name:new Date(y,m,1).toLocaleDateString('fr-FR',{month:'long',year:'numeric'}),value:v,text:span(v)})}
  const b=best(bars);return{bars,title:`${span(b.value)} en ${b.name}, ton sommet.`,note:`Temps d’écoute par mois, sur ${bars.length>1?`les ${bars.length} derniers mois`:'un mois'} de ton historique.`}}},
{id:'obsessions',name:'Obsessions',gel:[1,.08,.1],make({plays}){
  if(!plays.length)return{why:NEED};
  const c=new Map();for(const p of plays){if(p.m<3e4)continue;const d=dayOf(p.t),k=d+'\n'+p.a+'\n'+p.n,g=c.get(k);if(g)g.value++;else c.set(k,{value:1,d,p})}
  const seen=new Set(),bars=[];
  for(const g of [...c.values()].sort((a,b)=>b.value-a.value)){const k=g.p.a+'\n'+g.p.n;if(seen.has(k))continue;seen.add(k);bars.push({name:`${g.p.n}, ${g.p.a}`,short:g.p.n,value:g.value,text:`${g.value} fois le ${longDate(g.d)}`});if(bars.length===16)break}
  if(!bars.length)return{why:'Aucune écoute de 30 secondes ou plus dans ton historique.'};
  return{bars,title:`${bars[0].short}, ${bars[0].value} fois en une journée.`,note:'Le record d’écoutes d’un même titre en un seul jour. Seules les écoutes de 30 secondes ou plus comptent.'}}},
{id:'marathons',name:'Marathons',gel:[.95,.85,.7],make({plays}){
  if(!plays.length)return{why:NEED};
  const S=plays.map(p=>({s:p.t-p.m,e:p.t,m:p.m})).sort((a,b)=>a.s-b.s),out=[];let cur=null;
  for(const p of S){if(cur&&p.s-cur.e<=9e5){cur.e=Math.max(cur.e,p.e);cur.n++}else out.push(cur={s:p.s,e:p.e,n:1})}
  const bars=out.sort((a,b)=>(b.e-b.s)-(a.e-a.s)).slice(0,16).map(x=>({name:longDate(x.s),value:x.e-x.s,text:`${span(x.e-x.s)}, ${many(x.n,'titre')}`}));
  return{bars,title:`${span(bars[0].value)} sans t’arrêter.`,note:`Tes plus longues sessions, sans pause de plus de 15 minutes. Record : le ${bars[0].name}.`}}}
];

/* Ce qui règle la musique : tempo d'après la durée des titres, tonalité d'après l'artiste numéro 1. */
const KEYS=['do','do dièse','ré','mi bémol','mi','fa','fa dièse','sol','la bémol','la','si bémol','si'];
function tuning(tops){
  const T=uniqueTracks(tops).filter(t=>t.duration_ms>0),avg=T.length?T.reduce((s,t)=>s+t.duration_ms,0)/T.length:21e4;
  const artist=(tops.artists.long_term?.[0]||tops.artists.short_term?.[0])?.name||'';
  let h=7;for(const c of artist)h=(h*31+c.codePointAt(0))%9973;
  return{bpm:Math.round(Math.max(126,Math.min(138,138-(avg-15e4)/15e3))),key:h%12,artist,avg};
}
