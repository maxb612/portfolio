/* ---------- Arrière-salle : assemble les données, la lumière et le son ---------- */
const mk=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const mix={kick:true,bass:true,drums:true,lead:true};
let data=null,song=null,results=[],now=0,levels=[],picked=-1,hover=-1,lights=null;
let audio=null,engine=null,timer=0,step=0,next=0,events=[],press=0,dropAt=0,free=0,power=0,goal=0;

try{lights=makeLights($('room'),calm)}catch(e){console.error(e)}

/* ----- Données ----- */
async function load(){
  try{plays=await db('readonly',s=>s.get('plays'))||[]}catch{plays=[]}
  const tops={tracks:{},artists:{}};let recent=[],problem='';
  if(S.refresh)try{
    for(const kind of ['tracks','artists'])for(const r of ['short_term','medium_term','long_term'])tops[kind][r]=((await get(kind,r)).items||[]).filter(Boolean);
    recent=((await get('recent')).items||[]).filter(x=>x?.played_at);
  }catch(e){problem=e instanceof TypeError?'Impossible de joindre Spotify.':e.message}
  else problem='Tu n’es pas connecté à Spotify. Sors, connecte-toi dans MyMusic, puis reviens.';
  if(lights)status('');
  data={plays,recent,tops};song=tuning(tops);
  results=PISTES.map(p=>{const r=p.make(data);return r.bars&&!r.bars.some(b=>b.value>0)?{why:'Pas assez de données pour cette piste.'}:r});
  const first=results.findIndex(r=>r.bars);
  if(first<0)return status(problem||'Spotify ne renvoie encore rien. Écoute un peu de musique, puis reviens.',true);
  if(problem)status(problem+' Seules les pistes de ton historique sont allumées.',true);
  $('pistes').replaceChildren(...PISTES.map((p,i)=>{const b=mk('button',p.name);b.dataset.i=i;b.style.setProperty('--g',p.gel.map(v=>Math.round(v*255)).join(' '));b.classList.toggle('off',!results[i].bars);return b}));
  now=first;$('enter').disabled=$('quiet').disabled=false;$('enter').focus({preventScroll:true});
}

/* ----- Une piste ----- */
function select(i){
  now=i;const p=PISTES[i],r=results[i];hover=-1;status('');
  for(const b of $('pistes').children)b.setAttribute('aria-pressed',+b.dataset.i===i);
  document.body.style.setProperty('--gel',p.gel.map(v=>Math.round(v*255)).join(' '));
  $('title').textContent=r.bars?r.title:p.name;$('note').textContent=r.bars?r.note:r.why;
  $('numbers').disabled=$('save').disabled=!r.bars;
  const max=r.bars?Math.max(...r.bars.map(b=>b.value)):1;
  levels=r.bars?r.bars.map(b=>b.value/max):[];
  lights?.set(levels,p.gel);$('room').setAttribute('aria-label',r.bars?`${r.title} ${r.note}`:r.why);
  choose(r.bars?levels.indexOf(1):-1);arrange();
}
function choose(i){
  picked=i;lights?.pick(i);const b=results[now].bars?.[i],tag=$('tag');tag.hidden=!b||!lights;if(!b)return;
  if(tag.dataset.k!==now+'/'+i){tag.dataset.k=now+'/'+i;tag.replaceChildren(mk('b',b.name),mk('span',b.text))}
  place();
}
function arrange(){
  if(!lights||document.body.classList.contains('closed'))return;
  const note=$('status').textContent?$('status'):$('note'),top=(note.offsetHeight?note:$('title')).getBoundingClientRect().bottom;
  lights.layout(top+76,$('deck').getBoundingClientRect().top+(PISTES[now].axis?-2:20));labels();place();
}
function place(){
  if(tag_hidden()||!lights)return;const a=lights.at(picked),t=$('tag'),w=t.offsetWidth,right=a.x+w+24>innerWidth;
  const head=$('note').getBoundingClientRect().bottom+8,y=Math.max(head,a.top-t.offsetHeight-10);
  t.style.textAlign=right?'right':'left';t.style.transform=`translate(${Math.round(Math.max(8,right?a.x-w+a.w*.3:a.x-a.w*.3))}px,${Math.round(y)}px)`;
}
const tag_hidden=()=>$('tag').hidden;
function labels(){
  const r=results[now],box=$('axis');if(!r?.bars||!PISTES[now].axis||!lights)return box.replaceChildren();
  let edge=-1e9;const out=[];
  r.bars.forEach((b,i)=>{if(!b.label)return;const a=lights.at(i);if(a.x-edge<44)return;edge=a.x;const s=mk('span',b.label);s.style.left=a.x+'px';s.style.top=a.y+12+'px';out.push(s)});
  box.replaceChildren(...out);
}

/* ----- Son : on programme un peu en avance, l'horloge audio fait foi ----- */
const heldFor=()=>press?Math.min(1,(performance.now()-press)/6500):0;
function tick(){
  const ahead=document.hidden?1.6:.14;if(next<audio.currentTime-.3)next=audio.currentTime+.05;
  while(next<audio.currentTime+ahead){
    const build=heldFor(),wait=dropAt&&next<dropAt-.001;
    if(dropAt&&!wait){engine.drop(dropAt);events.push({t:dropAt,drop:true});dropAt=0;free=128;step=0}
    if(!wait){
      const played=engine.step(step,next,{levels,voice:VOICES[PISTES[now].id],mix,open:2**+$('filter').value*(free>0?1.35:1),build,free:free>0});
      events.push({t:next,i:played,kick:!build&&mix.kick&&step%4===0});step++;if(free>0)free--;
    }
    next+=engine.six;
  }
}
function start(){
  if(!audio){audio=new AudioContext({latencyHint:'playback'});engine=makeEngine(audio,song);engine.volume.gain.value=+$('volume').value;engine.wall.frequency.value=170;next=0}
  audio.resume();if(!next||next<audio.currentTime)next=audio.currentTime+.12;
  engine.wall.frequency.cancelScheduledValues(audio.currentTime);engine.wall.frequency.setValueAtTime(Math.max(170,Math.min(engine.wall.frequency.value,19000)),audio.currentTime);engine.wall.frequency.exponentialRampToValueAtTime(19000,audio.currentTime+engine.beat*8);
  clearInterval(timer);timer=setInterval(tick,25);tick();$('play').textContent='Arrêter';$('play').setAttribute('aria-pressed','true');
}
function stop(){
  release();clearInterval(timer);timer=0;events=[];dropAt=0;audio?.suspend();$('play').textContent='Jouer';$('play').setAttribute('aria-pressed','false');
}
const toggle=()=>timer?stop():start();
function hold(){if(press)return;if(!timer)start();dropAt=0;press=performance.now();const g=engine.rise.frequency,t=audio.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(30,t);g.exponentialRampToValueAtTime(900,t+6.5)}
function release(){
  if(!press)return;const long=performance.now()-press>700;press=0;$('build').style.setProperty('--p',0);
  const g=engine.rise.frequency,t=audio.currentTime;g.cancelScheduledValues(t);
  if(!long||!timer){g.setTargetAtTime(20,t,.02);return}
  /* Le vide, puis tout revient sur le temps d'après. */
  dropAt=next+engine.six*4;g.setTargetAtTime(20,dropAt-.03,.004);
}

/* ----- Image ----- */
function frame(ms){
  requestAnimationFrame(frame);
  const t=audio?audio.currentTime-(audio.outputLatency||0):0;
  if(events.length>400)events.splice(0,events.length-400);
  while(events.length&&events[0].t<=t){const e=events.shift();if(t-e.t>.25)continue;if(e.drop)lights?.blast();else{lights?.hit(e.i);if(e.kick)lights?.kick()}}
  const b=heldFor();if(press)$('build').style.setProperty('--p',b);
  power+=(goal-power)*(calm?1:.045);lights?.power(power);lights?.squeeze(dropAt?1:b);lights?.frame(ms);
}

/* ----- Commandes ----- */
function enter(sound){document.body.classList.remove('closed');goal=1;select(now);if(sound)start();$('play').focus({preventScroll:true})}
$('enter').onclick=()=>enter(true);$('quiet').onclick=()=>enter(false);
$('play').onclick=toggle;
$('pistes').onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.i)};
$('mix').onclick=e=>{const b=e.target.closest('button');if(b){mix[b.dataset.m]=!mix[b.dataset.m];b.setAttribute('aria-pressed',mix[b.dataset.m])}};
$('volume').oninput=()=>{if(engine)engine.volume.gain.setTargetAtTime(+$('volume').value,audio.currentTime,.02)};
const build=$('build');
build.onpointerdown=e=>{build.setPointerCapture(e.pointerId);hold()};build.onpointerup=build.onpointercancel=build.onlostpointercapture=release;
build.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();hold()}};build.onkeyup=e=>{if(e.key===' '||e.key==='Enter')release()};build.onblur=release;
$('room').onpointermove=$('room').onpointerdown=e=>{if(!lights||document.body.classList.contains('closed')||!results[now].bars)return;const i=lights.under(e.clientX,e.clientY);if(i!==hover){hover=i;choose(i<0?levels.indexOf(1):i)}};
$('numbers').onclick=()=>{
  const r=results[now];$('sheet-title').textContent=r.title;
  $('tuning').textContent=`${r.note} La musique tourne à ${song.bpm} battements par minute, d’après la durée moyenne de tes titres, en ${KEYS[song.key]} mineur${song.artist?`, d’après le nom de ${song.artist}`:''}.`;
  $('rows').replaceChildren(...r.bars.map(b=>{const tr=mk('tr'),th=mk('th',b.name);th.scope='row';tr.append(th,mk('td',b.text));return tr}));$('sheet').showModal();
};
$('save').onclick=async()=>{
  const b=$('save'),p=PISTES[now];b.disabled=true;status('Enregistrement de 32 mesures, une vingtaine de secondes…');
  try{
    const a=mk('a');a.href=URL.createObjectURL(wav(await renderTrack(song,{levels:[...levels],voice:VOICES[p.id],mix:{...mix},open:2**+$('filter').value})));
    a.download=`arriere-salle-${p.id}.wav`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);status(`Piste enregistrée : ${a.download}`);
  }catch(e){status('Enregistrement impossible : '+e.message,true)}finally{b.disabled=!results[now].bars}
};
addEventListener('keydown',e=>{
  if(document.body.classList.contains('closed')||$('sheet').open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(/^[1-8]$/.test(e.key))select(e.key-1);
  else if(e.key===' '&&!e.target.closest('button,input,a')){e.preventDefault();toggle()}
  else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.target.closest('input')&&levels.length){e.preventDefault();choose((picked+(e.key==='ArrowRight'?1:-1)+levels.length)%levels.length)}
});
addEventListener('resize',()=>requestAnimationFrame(arrange));
addEventListener('pagehide',()=>{if(timer)stop()});
$('room').addEventListener('webglcontextlost',e=>{e.preventDefault();lights=null});
$('room').addEventListener('webglcontextrestored',()=>{lights=makeLights($('room'),calm);if(!document.body.classList.contains('closed'))select(now)});
if(!lights){$('room').hidden=true;status('Ce navigateur n’affiche pas la lumière (WebGL absent). Le son et les chiffres marchent quand même.',true)}
if(lights)status('Je lis tes écoutes…');
requestAnimationFrame(frame);load().catch(e=>status('Impossible de préparer la salle : '+e.message,true));
