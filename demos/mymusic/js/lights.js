/* ---------- Arrière-salle : la pièce et ses tubes (WebGL, un seul shader) ----------
   Une rangée de tubes posés au sol, face à la caméra : même base, même échelle, les longueurs se comparent.
   Le brouillard, le mur en béton et le sol mouillé ne reçoivent que leur lumière. */
const MAXT=48, ROOM={row:10,F:1.2,wall:-3.2}; // F et wall : jamais entiers, ils entrent dans le GLSL
const FRAG=`precision highp float;
uniform vec2 R;uniform float T,D,CY,BASE,RAD,KICK,BLAST,EXPO;uniform vec3 GEL;uniform vec3 P[${MAXT}];
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.28+ns(p*4.3+3.)*.17;}
/* Distance entre un rayon et un tube vertical, puis cœur (x) et halo (y). */
vec2 tubes(vec3 o,vec3 d,float blur){
  vec2 s=vec2(0);float a=dot(d.xz,d.xz);
  for(int i=0;i<${MAXT};i++){vec3 q=P[i];if(q.y<.004)continue;
    float t=max(0.,dot(vec2(q.x,0.)-o.xz,d.xz)/a);vec3 c=vec3(q.x,clamp(o.y+d.y*t,0.,q.y),0.);
    t=max(0.,dot(c-o,d));float l=length(o+d*t-c);
    s.x+=q.z*(1.-smoothstep(max(0.,RAD*.55-blur*.4),RAD+blur,l))*(RAD/(RAD+blur*.6));
    s.y+=q.z*(.022/(l*l+.03)+.11/(l+.45)*exp(-l*.7));}
  return s;}
/* Lumière reçue par un point d'une surface. */
float lit(vec3 p,vec3 n){float s=0.;
  for(int i=0;i<${MAXT};i++){vec3 q=P[i];if(q.y<.004)continue;
    vec3 c=vec3(q.x,clamp(p.y,0.,q.y),0.)-p;float r=dot(c,c)+.12;s+=q.z*min(q.y,1.6)*max(0.,dot(n,c)/sqrt(r)*.8+.2)/r;}
  return s*EXPO;}
vec3 wall(vec3 p){float g=.45+.7*fbm(p.xy*1.3);vec2 e=abs(fract(p.xy*vec2(.32,.42)+vec2(.1,.05))-.5);g*=1.-.55*smoothstep(.488,.498,max(e.x,e.y));return GEL*g*lit(p,vec3(0,0,1))*.95;}
void main(){
  vec2 u=(gl_FragCoord.xy-.5*R)/R.y;vec3 o=vec3(0,CY,D),d=normalize(vec3(u.x,u.y-(BASE+${ROOM.F}*CY/D),-${ROOM.F}));
  float tw=(${ROOM.wall}-o.z)/d.z,tf=d.y<0.?-o.y/d.y:1e4;vec3 col;
  float mist=.65+.7*fbm(u*2.6+vec2(T*.045,-T*.02));
  vec2 g=tubes(o,d,0.);
  if(tf<tw){
    vec3 p=o+d*tf;float w=smoothstep(.38,.68,fbm(p.xz*.9+4.));
    vec3 n=normalize(vec3((ns(p.xz*7.+T*.15)-.5)*.07*(1.3-w),1.,(ns(p.xz*7.+31.)-.5)*.07*(1.3-w))),r=reflect(d,n);
    vec2 m=tubes(p,r,.05+.16*(1.-w));float fr=mix(.1,.72,w)*(.35+.65*pow(1.-max(0.,-d.y),3.));
    vec3 back=r.z<0.?wall(p+r*((${ROOM.wall}-p.z)/r.z)):vec3(0);
    col=GEL*lit(p,vec3(0,1,0))*.13*(.4+fbm(p.xz*5.))+fr*((mix(GEL,vec3(1),.72)*m.x*1.3+GEL*m.y*.55*EXPO)+back*.6);
  }else col=wall(o+d*tw);
  col+=GEL*g.y*mist*EXPO*(1.+KICK*.16+BLAST*1.4);
  col=mix(col,mix(GEL,vec3(1),.88)*4.,clamp(g.x,0.,1.));
  col*=1.-.32*dot(u*vec2(R.y/R.x,1.)*1.5,u*vec2(R.y/R.x,1.)*1.5);
  col=1.-exp(-col*1.25);col+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/160.;
  gl_FragColor=vec4(pow(max(col,0.),vec3(.88)),1.);}`;

function makeLights(canvas,calm){
  const gl=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)return null;
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
  const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(p,0,'a');gl.vertexAttribPointer(gl.getAttribLocation(p,'a'),2,gl.FLOAT,false,0,0);
  const U={};for(const k of ['R','T','D','CY','BASE','RAD','KICK','BLAST','EXPO','GEL','P'])U[k]=gl.getUniformLocation(p,k);
  const L={x:new Float32Array(MAXT),h:new Float32Array(MAXT),glow:new Float32Array(MAXT),gel:[.1,.1,.12],rad:.05,kick:0,blast:0,expo:1,base:-.2,quality:1,slow:0};
  let levels=[],gel=[.42,.25,1],picked=-1,squeeze=0,power=0,W=1,H=1,last=0,foot=.7,head=.26;const struck=new Float64Array(MAXT);const data=new Float32Array(MAXT*3);
  const view=()=>{const aspect=W/H,D=ROOM.F*ROOM.row/((aspect>1?.8:.86)*aspect);return{aspect,D,cy:.17*D,top:(foot-head)*D/ROOM.F}};
  const xOf=(i,n)=>((i+.5)/n-.5)*ROOM.row;
  const api={
    /* Place libre entre les textes et les commandes, en pixels : pied et sommet des tubes. */
    layout(top,bottom){W=canvas.clientWidth;H=canvas.clientHeight;foot=bottom/H;head=Math.min(top,bottom-110)/H},
    set(l,g){levels=l;gel=g},
    pick(i){picked=i},
    /* Jamais plus de 3 éclats par seconde sur un même tube : au-delà, risque pour les personnes photosensibles. */
    hit(i){const t=performance.now();if(calm||!levels[i]||t-struck[i]<360)return;struck[i]=t;L.glow[i]=2.1},kick(){L.kick=1},blast(){L.blast=1},
    squeeze(v){squeeze=v},power(v){power=v},
    /* Position à l'écran (en pixels CSS) du pied et du sommet du tube i, et tube sous un point. */
    at(i){const v=view(),n=levels.length,x=(.5+xOf(i,n)*ROOM.F/v.D/v.aspect)*W,k=ROOM.F/v.D*H;const y=H*foot;return{x,y,top:y-Math.max(.02,levels[i])*v.top*k,w:ROOM.row/n*k}},
    under(px,py){const n=levels.length;if(!n)return-1;const a=api.at(0),i=Math.floor((px-a.x)/a.w+.5);return i>=0&&i<n&&py<a.y+50&&py>H*head-20?i:-1},
    frame(now){
      const dt=Math.min(.25,(now-last)/1000||.016);last=now;W=canvas.clientWidth;H=canvas.clientHeight;
      /* Si la machine peine, on baisse la finesse plutôt que la fluidité. */
      if(dt>.028&&dt<.1)L.slow++;else L.slow=Math.max(0,L.slow-.5);if(L.slow>40&&L.quality>.35){L.quality-=.15;L.slow=0}
      const s=L.quality*Math.min(devicePixelRatio||1,1.5),w=Math.max(2,Math.round(W*s)),h=Math.max(2,Math.round(H*s));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
      const v=view(),n=levels.length,ease=k=>calm?1:1-Math.exp(-dt*k);
      for(let i=0;i<MAXT;i++){
        const on=i<n,level=on?Math.max(.012,levels[i]):0,goal=level*(1-squeeze*.82)*v.top*power;
        if(on)L.x[i]+=(xOf(i,n)-L.x[i])*ease(7);L.h[i]+=(goal-L.h[i])*ease(6);
        const rest=!on?0:!levels[i]?(i===picked?.5:.1):picked<0?1.1:i===picked?1.7:.85;L.glow[i]+=(rest-L.glow[i])*(1-Math.exp(-dt*9));
        data[i*3]=L.x[i];data[i*3+1]=L.h[i]>.004?L.h[i]:0;data[i*3+2]=L.glow[i]*power}
      for(let c=0;c<3;c++)L.gel[c]+=(gel[c]-L.gel[c])*ease(3.5);
      /* Même ambiance avec 5 tubes ou 40, et avec une gélatine claire ou sombre. */
      const sum=levels.reduce((a,b)=>a+b,0),lum=gel[0]*.25+gel[1]*.65+gel[2]*.1;L.expo+=(Math.min(1.5,Math.pow(7/Math.max(sum,1),.75)*1.25/(.75+lum))-L.expo)*ease(5);
      L.rad+=(Math.min(.085,ROOM.row/Math.max(n,1)*.15)-L.rad)*ease(6);L.kick*=Math.exp(-dt*7);L.blast*=Math.exp(-dt*1.6);
      gl.uniform2f(U.R,w,h);gl.uniform1f(U.T,calm?0:now/1000);gl.uniform1f(U.D,v.D);gl.uniform1f(U.CY,v.cy);L.base+=(.5-foot-L.base)*ease(6);gl.uniform1f(U.BASE,L.base);
      gl.uniform1f(U.RAD,L.rad*Math.max(1,v.D/16));gl.uniform1f(U.KICK,calm?0:L.kick);gl.uniform1f(U.BLAST,calm?0:L.blast);gl.uniform1f(U.EXPO,L.expo);
      gl.uniform3fv(U.GEL,L.gel);gl.uniform3fv(U.P,data);gl.drawArrays(gl.TRIANGLES,0,3)}};
  return api;
}
