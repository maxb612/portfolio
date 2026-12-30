/* ---------- Arrière-salle : la techno, entièrement synthétisée ici (Web Audio, aucun son enregistré) ----------
   Les tubes sont les pas du séquenceur : N tubes tournent en boucle contre une grosse caisse à 4 temps.
   Le même moteur sert en direct et pour l'export WAV (OfflineAudioContext). */
const SCALE=[0,3,5,7,10,12,15,17,19,22,24]; // pentatonique mineure sur deux octaves
const VOICES={
  heures:{wave:'sawtooth',oct:0,decay:.16,cut:900,q:9}, decennies:{wave:'square',oct:0,decay:.24,cut:700,q:5},
  durees:{wave:'triangle',oct:1,decay:.3,cut:2200,q:2}, piliers:{wave:'sawtooth',oct:-1,decay:.2,cut:700,q:13},
  fideles:{wave:'square',oct:1,decay:.12,cut:1300,q:7}, mois:{wave:'sawtooth',oct:0,decay:.1,cut:1100,q:15},
  obsessions:{wave:'sawtooth',oct:-1,decay:.13,cut:1000,q:17}, marathons:{wave:'triangle',oct:0,decay:.5,cut:1500,q:3}};
const midi=n=>440*2**((n-69)/12);

function makeEngine(ctx,song){
  const beat=60/song.bpm, six=beat/4, node=(type,set={},to)=>{const n=ctx['create'+type]();for(const k in set)n[k] instanceof AudioParam?n[k].value=set[k]:n[k]=set[k];if(to)n.connect(to);return n};
  const volume=node('Gain',{gain:.8},ctx.destination);
  const limit=node('DynamicsCompressor',{threshold:-9,knee:6,ratio:12,attack:.002,release:.12},volume);
  const wall=node('BiquadFilter',{type:'lowpass',frequency:19000,Q:.6},limit);   // le mur : son étouffé à l'entrée
  const rise=node('BiquadFilter',{type:'highpass',frequency:20,Q:.8},wall);      // la montée vide les basses
  const drums=node('Gain',{gain:.9},rise), duck=node('Gain',{},rise);            // tout le reste s'efface sous la grosse caisse
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);{const d=noise.getChannelData(0);let s=1;for(let i=0;i<d.length;i++){s=(s*16807)%2147483647;d[i]=s/1073741823.5-1}}
  const room=ctx.createBuffer(2,ctx.sampleRate*2.4,ctx.sampleRate);for(let c=0;c<2;c++){const d=room.getChannelData(c);let s=c?77:13;for(let i=0;i<d.length;i++){s=(s*48271)%2147483647;d[i]=(s/1073741823.5-1)*(1-i/d.length)**3.2}}
  const verb=node('Convolver',{},node('Gain',{gain:.5},duck));verb.buffer=room;
  const rumble=node('Convolver',{},node('BiquadFilter',{type:'lowpass',frequency:95,Q:1.2},node('Gain',{gain:1.1},duck)));rumble.buffer=room;
  const echo=node('Delay',{delayTime:six*3});const back=node('Gain',{gain:.42},echo);echo.connect(back);echo.connect(verb);echo.connect(node('Gain',{gain:.5},duck));
  const grit=node('WaveShaper',{oversample:'2x'},drums);{const c=new Float32Array(1024);for(let i=0;i<1024;i++)c[i]=Math.tanh((i/511.5-1)*2.4);grit.curve=c}
  const tone=node('Gain',{gain:.3});tone.connect(duck);tone.connect(node('Gain',{gain:.55},echo));tone.connect(node('Gain',{gain:.25},verb));

  const env=(t,peak,len,to)=>{const g=node('Gain',{gain:0},to);g.gain.setValueAtTime(peak,t);g.gain.exponentialRampToValueAtTime(.0008,t+len);return g};
  const hiss=(t,len,peak,type,freq,q,to)=>{const s=node('BufferSource',{buffer:noise}),f=node('BiquadFilter',{type,frequency:freq,Q:q},env(t,peak,len,to));s.connect(f);s.start(t,(t*7.3)%1.5);s.stop(t+len);return f};
  const kick=(t,power=1)=>{
    const o=node('Oscillator'),g=env(t,power,.34,grit);o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(49,t+.07);o.connect(g);g.connect(node('Gain',{gain:.32},rumble));o.start(t);o.stop(t+.36);
    hiss(t,.012,.35,'highpass',2500,.7,drums);
    duck.gain.cancelScheduledValues(t);duck.gain.setValueAtTime(.18,t);duck.gain.linearRampToValueAtTime(1,t+beat*.72)};
  const bass=(t,n)=>{const o=node('Oscillator',{type:'sawtooth',frequency:midi(n)}),f=node('BiquadFilter',{type:'lowpass',frequency:210,Q:4},env(t,.42,six*.95,duck));o.connect(f);o.start(t);o.stop(t+six)};
  const lead=(t,v,level,open)=>{
    const n=48+(song.key>6?song.key-12:song.key)+v.oct*12+SCALE[Math.round(level*10)],f=node('BiquadFilter',{type:'lowpass',Q:v.q},env(t,.25+.55*level,v.decay+.14*level,tone));
    const top=Math.min(9000,v.cut*(.5+level*2.4)*open);f.frequency.setValueAtTime(top,t);f.frequency.exponentialRampToValueAtTime(Math.max(90,top*.18),t+v.decay+.05);
    for(const d of [-7,7]){const o=node('Oscillator',{type:v.wave,frequency:midi(n),detune:d},f);o.start(t);o.stop(t+v.decay+.32)}};

  return{ctx,beat,six,volume,wall,rise,kick,hiss,
    /* Un double-croche. `levels` : longueur des tubes entre 0 et 1. `mix` : couches allumées. Rend l'indice du tube joué. */
    step(i,t,{levels,voice,mix,open=1,build=0,free=false}){
      const s=i%16,bar=Math.floor(i/16),part=bar%32,played=levels.length?i%levels.length:-1;
      const on=free||build?{k:1,h:1,c:1,b:1}:{k:part<28||part>=30,h:part>=4,c:part>=8,b:part>=2&&part<28};
      if(build){const every=build<.35?4:build<.7?2:1;if(i%every===0)hiss(t,.09,.16+.3*build,'bandpass',1400+2600*build,.9,drums)}
      else{
        if(mix.kick&&on.k&&s%4===0)kick(t);
        if(mix.bass&&on.b&&s%4)bass(t,24+song.key+(s===14&&bar%4===3?3:0)+(24+song.key<29?12:0));
        if(mix.drums&&on.c&&(s===4||s===12)){hiss(t,.19,.42,'bandpass',1500,.9,drums);hiss(t,.3,.12,'bandpass',1900,.6,verb)}
      }
      if(mix.drums&&on.h){if(s%4===2)hiss(t,.15,.34,'highpass',7600,.7,duck);else hiss(t,.035,.15+.08*(s%2),'highpass',9500,.7,duck)}
      if(mix.lead&&played>=0&&levels[played]>0)lead(t,voice,levels[played],open*(1+build*1.6));
      return played;
    },
    drop(t){kick(t);hiss(t,2.6,.34,'highpass',4200,.5,duck);const o=node('Oscillator'),g=env(t,.75,1.7,drums);o.frequency.setValueAtTime(75,t);o.frequency.exponentialRampToValueAtTime(31,t+1.4);o.connect(g);o.start(t);o.stop(t+1.8)}
  };
}

/* 32 mesures d'une piste, rendues d'un coup : tous les éléments entrent, une respiration, puis la reprise. */
async function renderTrack(song,options,bars=32,rate=44100){
  const six=60/song.bpm/4,steps=bars*16,ctx=new OfflineAudioContext(2,Math.ceil((steps*six+3)*rate),rate),e=makeEngine(ctx,song);
  /* Mesure par mesure : créer d'avance les milliers de sons rendrait le calcul très lent. */
  const bar=b=>{for(let i=b*16;i<b*16+16;i++)e.step(i,.05+i*six,options)};
  bar(0);for(let b=1;b<bars;b++)ctx.suspend(b*16*six).then(()=>{bar(b);ctx.resume()});
  return ctx.startRendering();
}
function wav(buffer){
  const L=buffer.getChannelData(0),R=buffer.getChannelData(1),v=new DataView(new ArrayBuffer(44+L.length*4)),str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  str(0,'RIFF');v.setUint32(4,36+L.length*4,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,L.length*4,true);
  const put=(o,x)=>v.setInt16(o,Math.max(-1,Math.min(1,x))*32767,true);
  for(let i=0;i<L.length;i++){put(44+i*4,L[i]);put(46+i*4,R[i])}
  return new Blob([v],{type:'audio/wav'});
}
