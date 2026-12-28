// Toda a arte do jogo é procedural: estes shaders desenham peças, obstáculos,
// cenários e efeitos. Não há nenhuma imagem no projeto.

import { SIGNATURES, signature } from './signatures.js';

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

export const LIB = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ return vec2(hash(p),hash(p+17.17)); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
// x: distância à borda da célula, y: distância ao centro, zw: id
vec4 voro(vec2 p,float t){ vec2 n=floor(p),f=fract(p); float d1=8.,d2=8.; vec2 id=vec2(0);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),o=hash2(n+g); o=.5+.42*sin(t+6.283*o);
    float d=length(g+o-f); if(d<d1){d2=d1;d1=d;id=n+g;} else if(d<d2)d2=d; }
  return vec4(d2-d1,d1,id); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec4 over(vec4 a,vec4 b){ return a+b*(1.-a.a); } // premultiplicado: a sobre b
vec4 pm(vec3 c,float a){ return vec4(c*a,a); }
vec3 fireRamp(float h){ vec3 c=mix(vec3(.55,.02,.02),vec3(.98,.22,.02),smoothstep(0.,.35,h));
  c=mix(c,vec3(1.,.68,.08),smoothstep(.3,.65,h)); return mix(c,vec3(1.,.97,.72),smoothstep(.65,1.05,h)); }
vec3 elCol(int e){ return e==0?vec3(1.,.42,.1):e==1?vec3(.15,.62,1.):e==2?vec3(.4,.85,.25):e==3?vec3(.8,.74,1.):vec3(1.,.95,.8); }
`;

export const QUAD_VS = HEAD + `
in vec4 a; out vec2 p; uniform vec4 R; // R: retângulo em clip space; R.x>1 = vértices prontos (xy posição 0..1, zw uv)
void main(){ if(R.x>1.){ p=a.zw*2.-1.; gl_Position=vec4(a.xy*2.-1.,0,1); } else { p=a.xy*2.-1.; gl_Position=vec4(mix(R.xy,R.zw,a.xy),0,1); } }`;

// ---------------------------------------------------------------- PEÇAS
const PIECE_MAIN = (scale, extra = '') => `
float H(vec2 p){ float k=clamp(-sd(p)/.5,0.,1.); return sqrt(1.-(1.-k)*(1.-k)); }
void main(){
  float s=${scale.toFixed(2)}*(S==3?1.22:1.);
  vec2 q=p*s; float d=sd(q); float aa=2.6*s/128.;
  vec2 e=vec2(.025,0);
  vec3 n=normalize(vec3((H(q-e.xy)-H(q+e.xy))*8.,(H(q-e.yx)-H(q+e.yx))*8.,1.));
  vec4 body=pm(shade(q,n,d),smoothstep(aa,-aa,d));
  float sh=smoothstep(.2,-.12,sd(q+vec2(0,.11)))*.42;
  o=over(body,vec4(0,0,0,sh));
  ${extra}
  vec3 g=elCol(EL);
  if(S==1||S==2){ // varredura: faixas de energia + setas
    vec2 r=S==1?p:p.yx; float inside=smoothstep(aa,-aa,d+.06);
    float st=smoothstep(.12,.0,abs(fract(r.y*2.1+.5)-.5)-.13);
    float flow=.72+.28*sin(abs(r.x)*7.-T*9.);
    o.rgb=mix(o.rgb,vec3(1),st*inside*.78*flow);
    float x=abs(r.x)-.80-.045*sin(T*6.); float ar=max(abs(r.y)*.75+x,-x-.13);
    o=over(pm(vec3(1),smoothstep(.02,-.02,ar)),o);
    o.rgb+=g*.9*exp(-max(ar,0.)*14.)*(1.-o.a*.7);
  }
  if(S==3){ // bomba: anel rúnico girando
    float r=length(p),a=atan(p.y,p.x); float pul=.5+.5*sin(T*5.);
    float ring=smoothstep(.035,.012,abs(r-.84));
    float tick=smoothstep(.09,.05,abs(r-.84))*step(.72,fract((a+T*1.4)/6.2832*8.));
    float m=max(ring*.9,tick);
    o=over(pm(mix(g,vec3(1),.65),m),o);
    o.rgb+=g*(.35+.45*pul)*exp(-abs(r-.84)*12.)*(1.-o.a*.6);
  }
}`;
const PIECE_HEAD = (el) => `const int EL=${el}; uniform float T,V; uniform int S; in vec2 p; out vec4 o;
float tear(vec2 p,float top,float bot,float w){ float u=(top-p.y)/(top-bot);
  if(u<=0.||u>=1.) return length(vec2(p.x,u<=0.?p.y-top:bot-p.y))*.8;
  return (abs(p.x)-w*2.7*pow(u,1.05)*sqrt(1.-u))*.72; }
`;

const FIRE = PIECE_HEAD(0) + `
float sd(vec2 p){ float up=smoothstep(-.45,.9,p.y);
  p.x+=(noise(vec2(p.y*2.1-T*2.4+V*7.,V*3.))-.5)*.62*up;
  float k=.05*sin(T*6.+V*4.);
  float d=tear(p,.93+k,-.76,.61);
  d=smin(d,tear(rot(-.28)*(p-vec2(.36,-.08)),.62-k,-.55,.27),.09);
  d=smin(d,tear(rot(.3)*(p-vec2(-.38,-.14)),.56+k,-.5,.26),.09);
  return d; }
vec3 shade(vec2 p,vec3 n,float d){
  float f=clamp(-d/.44,0.,1.); float t=fbm(vec2(p.x*2.6+V*5.,p.y*2.-T*2.6));
  vec3 c=fireRamp(f*1.12+(t-.5)*.75-.1-max(p.y,0.)*.3+.06);
  c=mix(c,vec3(.5,.02,.03),smoothstep(-.085,-.02,d)*.85);
  c+=vec3(1.,.8,.5)*pow(max(dot(n,normalize(vec3(-.5,.6,.6))),0.),14.)*.55;
  return c; }` + PIECE_MAIN(1.06);

const WATER = PIECE_HEAD(1) + `
float sd(vec2 p){ p.x+=.035*sin(p.y*5.+T*3.+V*5.); p.y+=.02*sin(p.x*6.-T*2.6+V);
  return smin(tear(p,.95,-.78,.63),length(p-vec2(0,-.16))-.6,.05); }
vec3 shade(vec2 p,vec3 n,float d){
  float y=p.y+.05*sin(p.x*5.+T*2.5+V);
  vec3 c=mix(vec3(.12,.72,1.),vec3(.01,.17,.78),smoothstep(-.75,.55,y));
  vec4 v=voro(p*2.6+n.xy*.6+vec2(V*9.,-T*.35),T*1.3);
  c+=vec3(.25,.7,.9)*smoothstep(.16,.0,v.x)*.42*smoothstep(.6,-.6,p.y);
  for(int i=0;i<4;i++){ float k=float(i),t=fract(T*.35+k*.27+V); vec2 b=vec2(sin(k*9.+V*8.)*.32+.05*sin(T*3.+k),-.62+t*.95);
    float r=.045+.03*fract(k*.37), l=length(p-b); c+=vec3(.7,.95,1.)*smoothstep(.025,.0,abs(l-r))*.65*(1.-t); }
  c=mix(c,vec3(0.,.08,.5),smoothstep(-.09,-.015,d)*.8);
  c+=vec3(.3,.8,1.)*pow(1.-n.z,2.)*.45*smoothstep(.2,-.7,p.y);
  float sp=pow(max(dot(n,normalize(vec3(-.55,.5,.62))),0.),26.);
  return c+vec3(1)*smoothstep(.25,.75,sp)*.95; }` + PIECE_MAIN(1.06);

const EARTH = PIECE_HEAD(2) + `
float sd(vec2 p){ float d=-1.; for(int i=0;i<7;i++){ float a=float(i)*.8976+.35; float r=.66+.05*sin(float(i)*4.7+1.);
    d=max(d,dot(p,vec2(cos(a),sin(a)))-r); } return d*.95-.02; }
vec3 shade(vec2 p,vec3 n,float d){
  vec4 v=voro(p*1.9+4.3,1.7); vec2 h=hash2(v.zw+2.)-.5;
  vec3 fn=normalize(n+vec3(h*1.5,0.)); float l=clamp(dot(fn,normalize(vec3(-.45,.75,.6))),0.,1.);
  vec3 c=mix(vec3(.24,.13,.08),vec3(.72,.47,.27),l); c*=.8+.35*fbm(p*7.);
  float crack=smoothstep(.09,.02,v.x); float pulse=.65+.35*sin(T*2.6+V*6.);
  c=mix(c,vec3(.12,.06,.04),smoothstep(.13,.06,v.x)*.8);
  float edge=.02+.13*sin(p.x*7.+1.)+.09*sin(p.x*15.+V)+.02*sin(T*1.6+p.x*4.);
  float moss=smoothstep(edge-.03,edge+.03,p.y);
  vec3 m=mix(vec3(.08,.45,.1),vec3(.55,.93,.2),clamp(.35+n.y*.55+.5*(fbm(p*8.)-.4)-n.x*.15,0.,1.));
  c+=vec3(.35,1.,.25)*crack*pulse*(1.-moss)*.95;
  c=mix(c,vec3(.1,.12,.03),smoothstep(edge-.16,edge-.02,p.y)*(1.-moss)*.55);
  c=mix(c,m,moss);
  for(int i=0;i<3;i++){ vec2 f=vec2(-.3+.3*float(i),.33+.14*sin(float(i)*2.3)); float r=length(p-f),a=atan(p.y-f.y,p.x-f.x);
    float fl=smoothstep(.02,-.01,r-.075-.025*cos(a*5.+float(i))); c=mix(c,vec3(1.,.97,.8),fl); c=mix(c,vec3(1.,.75,.1),smoothstep(.035,.02,r)); }
  c=mix(c,vec3(.07,.08,.03),smoothstep(-.075,-.01,d)*.8);
  return c+vec3(1.,1.,.85)*pow(max(dot(n,normalize(vec3(-.5,.6,.6))),0.),18.)*.35; }` + PIECE_MAIN(1.0);

// tornado: funil de faixas de vento girando, com a boca aberta no topo
const AIR = PIECE_HEAD(3) + `
float cx(float y){ return .1*sin(y*3.2-T*2.6+V*6.)*(1.-smoothstep(-.2,.75,y)*.75); }
float wd(float y){ float k=clamp((y+.86)/1.44,0.,1.); return .1+.6*pow(k,1.25); }
float bands(vec2 p){ float x=clamp((p.x-cx(p.y))/wd(p.y),-1.,1.); return (p.y+.2*sqrt(1.-x*x)*wd(p.y)/.6+x*.07)*3.5; }
float sd(vec2 p){ float b=abs(fract(bands(p)+.5)-.5); float w=wd(p.y)*(1.-.2*smoothstep(.2,.5,b)); float f=max(abs(p.x-cx(p.y))-w,max(p.y-.58,-p.y-.86)); vec2 e=(p-vec2(cx(.58),.58))/vec2(.72,.23); return min(f*.85,(length(e)-1.)*.23); }
vec3 shade(vec2 p,vec3 n,float d){ float x=clamp((p.x-cx(p.y))/wd(p.y),-1.,1.),b=bands(p),id=floor(b),f=fract(b); float ang=asin(x);
  vec3 c=mix(vec3(.5,.42,.86),vec3(1.,1.,1.),smoothstep(.02,.45,f)*(1.-smoothstep(.72,1.,f)*.75)); c*=.8+.24*cos(ang+.5);
  float st=noise(vec2(ang*2.2+T*6.+id*3.7,b*4.)); c=mix(c,vec3(.62,.6,.95),smoothstep(.55,.85,st)*.5); c+=vec3(1)*smoothstep(.72,.95,noise(vec2(ang*1.6+T*7.5+id*5.,id)))*.35; // rajadas dando a volta
  vec2 e=(p-vec2(cx(.58),.6))/vec2(.55,.135); float r=length(e); float a=atan(e.y,e.x); float sp=.5+.5*sin(a*2.+r*7.+T*6.); c=mix(c,mix(vec3(.2,.13,.5),vec3(.66,.6,.98),sp*smoothstep(.1,1.,r)),smoothstep(1.06,.94,r));
  return mix(c,vec3(.24,.18,.6),smoothstep(-.05,.0,d)*.8); }` + PIECE_MAIN(1.02, `
  { // poeira e fiapos de vento em volta
    float g=0.; for(int i=0;i<3;i++){ float k=float(i),y0=.12-.42*k,h=wd(y0)+.2; float an=T*(3.4+k*.5)+k*2.1+V*6.; vec2 v=p-vec2(cx(y0),y0); v.y/=.3; float r=length(v),a=atan(v.y,v.x); float tr=fract((a-an)/6.2832); g+=smoothstep(.055,.0,abs(r-h))*smoothstep(.45,1.,tr)*(v.y>0.?.35:1.); }
    o=over(o,pm(vec3(.93,.92,1.),clamp(g,0.,1.)*.85)); }`);

const SIMPLE = `uniform float T,V; uniform int S; in vec2 p; out vec4 o;`;

const PRISM = SIMPLE + `
void main(){ float r=length(p),a=atan(p.y,p.x); float R=.7;
  vec2 q=p/R; float z=sqrt(max(0.,1.-dot(q,q)));
  float tw=a+2.6*(1.-r/R)+T*1.3+.35*fbm(p*3.+T*.5); float sec=fract(tw/6.2832)*4.;
  vec3 c0=vec3(1.,.36,.05),c1=vec3(.4,.88,.2),c2=vec3(.1,.55,1.),c3=vec3(.86,.78,1.);
  float k=floor(sec),f=smoothstep(.72,1.,fract(sec));
  vec3 A=k<1.?c0:k<2.?c1:k<3.?c2:c3, B=k<1.?c1:k<2.?c2:k<3.?c3:c0; vec3 c=mix(A,B,f);
  c*=.62+.6*z; c+=smoothstep(.32,.0,r)*vec3(1.,.95,.8)*(.85+.15*sin(T*7.));
  vec2 g=p*7.; float st=hash(floor(g)); vec2 fp=fract(g)-.5; c+=step(.8,st)*smoothstep(.16,.0,length(fp))*(.5+.5*sin(T*6.+st*50.))*1.2;
  c+=pow(max(dot(vec3(q,z),normalize(vec3(-.5,.6,.65))),0.),30.);
  c=mix(c,vec3(.16,.07,.3),smoothstep(R-.09,R-.01,r)*.6);
  o=over(pm(c,smoothstep(R+.02,R-.02,r)),vec4(0,0,0,smoothstep(.22,-.1,length(p+vec2(0,.11))-R)*.42));
  for(int i=0;i<4;i++){ float b=T*2.+float(i)*1.5708; vec2 s=vec2(cos(b)*.86,sin(b)*.34); s=rot(.5+.3*sin(T))*s;
    vec3 sc=i==0?c0:i==1?c1:i==2?c2:c3; float l=length(p-s); if(sin(b)<0.||l>.0){ o.rgb+=sc*exp(-l*17.)*1.2; o=over(pm(vec3(1),smoothstep(.055,.03,l)),o);} }
  o.rgb+=vec3(1.,.85,.6)*exp(-max(r-R,0.)*13.)*.35*(1.-o.a);
}`;

const RELIC = SIMPLE + `
float hex(vec2 p,float r){ p=abs(p); return max(p.x*.866+p.y*.5,p.y)-r; }
void main(){ float d=hex(p,.68), a=atan(p.y,p.x), r=length(p);
  vec2 n=normalize(p+1e-4); float bev=smoothstep(-.2,0.,d);
  vec3 c=mix(vec3(.95,.66,.16),vec3(1.,.9,.5),.5+.5*dot(n,normalize(vec2(-.5,.8))));
  c*=mix(1.,.62+.6*dot(n,normalize(vec2(-.4,.8))),bev); c*=.9+.15*fbm(p*9.);
  float g=hex(p.yx,.4); c=mix(c,vec3(.42,.2,.05),smoothstep(.05,.0,abs(g)-.0));
  if(g<0.){ vec2 q=p; float fa=floor((a+T*.2)/1.0472); float l=.45+.55*hash(vec2(fa,3.)); vec3 gem=mix(vec3(.75,.08,.5),vec3(1.,.5,.85),l*(1.-r)); gem+=smoothstep(.16,.0,r)*.6; gem+=smoothstep(.02,.0,abs(fract((a+T*.2)/1.0472)-.5)-.47)*.18; c=gem; }
  for(int i=0;i<6;i++){ float b=float(i)*1.0472; vec2 s=vec2(cos(b),sin(b))*.6; c=mix(c,vec3(1.,.97,.8),smoothstep(.05,.03,length(p-s))); }
  float sweep=smoothstep(.12,.0,abs(p.x+p.y*.5-mod(T*.9,4.)+1.5)); c+=sweep*.55;
  c=mix(c,vec3(.32,.13,.02),smoothstep(-.05,.0,d)*.8);
  o=over(pm(c,smoothstep(.02,-.02,d)),vec4(0,0,0,smoothstep(.2,-.1,hex(p+vec2(0,.1),.68))*.45)); }`;

// V = camadas restantes
const ICE = SIMPLE + `
void main(){ float d=box(p,vec2(.76),.2); vec4 v=voro(p*(1.2+V*.35)+V*3.,2.); vec2 h=hash2(v.zw)-.5;
  float l=.55+.7*h.x+.35*p.y; vec3 c=mix(vec3(.3,.66,.95),vec3(.86,.97,1.),clamp(l,0.,1.));
  c=mix(c,mix(vec3(.2,.45,.85),c,.45),step(2.5,V)*.7);
  float cr=smoothstep(.07,.0,v.x); c=mix(c,vec3(1),cr*(V<1.5?.95:.4));
  if(V<1.5){ vec4 w=voro(p*3.1,5.); c=mix(c,vec3(.25,.5,.8),smoothstep(.06,.0,w.x)*.45); }
  float b=smoothstep(-.2,-.02,d); c=mix(c,mix(vec3(.18,.42,.8),vec3(1),smoothstep(-.35,.35,p.y-p.x*.4)),b*.7);
  if(V>1.5){ float s=abs(box(p,vec2(.48),.12)); c=mix(c,vec3(1),smoothstep(.035,.01,s)*.7); }
  if(V>2.5){ vec2 q=abs(p); float s=min(q.x,q.y); float sn=max(smoothstep(.045,.02,s)*step(max(q.x,q.y),.36),smoothstep(.04,.02,abs(q.x-q.y))*step(length(p),.36)); c=mix(c,vec3(1),sn); }
  c+=smoothstep(.1,.0,length(p-vec2(-.42,.46)))*.7;
  o=over(pm(c,smoothstep(.02,-.02,d)*.94),vec4(0,0,0,smoothstep(.15,-.1,box(p+vec2(0,.08),vec2(.76),.2))*.35)); }`;

const STONE = SIMPLE + `
void main(){ float d=box(p,vec2(.78),.16)+.03*(noise(p*4.+V)-.5); vec4 v=voro(p*1.5+V*2.7,1.); vec2 h=hash2(v.zw)-.5;
  float l=clamp(.5+h.x*.6+p.y*.3-p.x*.1,0.,1.); vec3 c=mix(vec3(.27,.25,.33),vec3(.66,.62,.66),l)*(.75+.5*fbm(p*6.));
  c=mix(c,vec3(.13,.11,.17),smoothstep(.09,.02,v.x)*(V<1.5?.95:.55));
  if(V<1.5) c+=vec3(.35,.9,.2)*smoothstep(.035,.0,v.x)*.6;
  float b=smoothstep(-.17,-.02,d); c=mix(c,mix(vec3(.12,.1,.16),vec3(.85,.82,.82),smoothstep(-.35,.35,p.y-p.x*.5)),b*.65);
  if(V>1.5){ float s=box(p,vec2(.5),.1); c=mix(c,c*1.35+.05,smoothstep(.02,-.02,s)); c=mix(c,vec3(.13,.11,.17),smoothstep(.04,.01,abs(s))*.8); }
  if(V>2.5){ float m=min(abs(p.x+p.y),abs(p.x-p.y)); float bar=smoothstep(.11,.08,m)*step(d,-.03); vec3 g=mix(vec3(.6,.36,.08),vec3(1.,.8,.35),.5+.5*p.y); c=mix(c,vec3(.2,.1,.05),smoothstep(.15,.1,m)*step(d,-.03)*.7); c=mix(c,g,bar); c=mix(c,vec3(1.,.9,.55),smoothstep(.17,.14,length(p))); }
  o=over(pm(c,smoothstep(.025,-.02,d)),vec4(0,0,0,smoothstep(.16,-.1,box(p+vec2(0,.09),vec2(.78),.16))*.45)); }`;

const LAVA = SIMPLE + `
void main(){ float d=box(p,vec2(.86),.2)+.07*(noise(p*3.+T*.5)-.5); vec2 q=p*1.7+vec2(T*.13,-T*.1);
  float f=fbm(q+fbm(q*1.3-T*.25)*1.4); vec4 v=voro(p*1.5+f*.5,T*.35);
  float crust=smoothstep(.07,.3,v.x+f*.12); if(V<1.5) crust=max(crust,.55);
  vec3 c=mix(fireRamp(.45+f*.75),vec3(.2,.05,.06)+.14*f,crust*.9);
  if(V<1.5) c=mix(c,vec3(.32,.3,.36)*(.6+f),.55);
  c=mix(c,vec3(1.,.55,.1),smoothstep(-.14,-.02,d)*.7);
  o=over(pm(c,smoothstep(.03,-.02,d)),vec4(vec3(.9,.25,.02)*smoothstep(.2,-.1,d)*.55,smoothstep(.2,-.1,d)*.25)); }`;

const FOG = SIMPLE + `
void main(){ float d=length(p*vec2(1.,1.06))-.76; float a=atan(p.y,p.x); d+=.07*sin(a*6.+T*1.2);
  float f=fbm(p*2.1+vec2(T*.35,T*.12)); float g=fbm(p*3.6-vec2(T*.3,0.)+f);
  float al=smoothstep(.08,-.16,d)*(.42+.62*smoothstep(.3,.75,f*.6+g*.5)); al*=mix(.62,1.,smoothstep(.1,.65,length(p)));
  vec3 c=mix(vec3(.42,.36,.58),vec3(.96,.94,1.),smoothstep(.25,.7,g)); c=mix(c,vec3(.3,.22,.48),smoothstep(-.1,.02,d)*.5);
  vec4 r=pm(c,clamp(al,0.,.95)); float m=min(abs(p.x+p.y),abs(p.x-p.y)); float ch=smoothstep(.08,.05,m)*step(length(p),.86)*(.55+.45*step(.35,fract(length(p)*6.)));
  o=over(pm(mix(vec3(.45,.36,.7),vec3(.95,.92,1.),.5+.5*p.y),ch*.85),r); }`;

const RUNE = SIMPLE + `
void main(){ float d=box(p,vec2(.93),.12); float r=length(p),a=atan(p.y,p.x); float pu=.75+.25*sin(T*2.2);
  vec3 b=V>1.5?vec3(.86,.5,.1):vec3(.62,.42,.2); vec3 c=b*(.78+.3*fbm(p*5.+V));
  c=mix(c,b*1.6,smoothstep(-.12,-.02,d)*.8);
  float g=smoothstep(.04,.01,abs(r-.7)); g=max(g,smoothstep(.04,.01,abs(max(abs(p.x)*.866-p.y*.5,p.y)-.32)));
  g=max(g,smoothstep(.05,.02,abs(r-.58))*step(.5,fract(a/6.2832*12.))); if(V>1.5) g=max(g,smoothstep(.04,.01,abs(max(abs(p.x)*.866+p.y*.5,-p.y)-.32)));
  c+=vec3(1.,.8,.3)*g*pu*.8; o=pm(c,smoothstep(.02,-.02,d)*.92); }`;

// ---------- chão vivo ----------
const PLANT = SIMPLE + `
void main(){ float d=box(p,vec2(.9),.3)+.1*(noise(p*5.)-.5); vec3 c=mix(vec3(.05,.24,.05),vec3(.2,.5,.09),fbm(p*4.)); float a=smoothstep(.03,-.05,d); o=pm(c,a*.95);
  for(int j=0;j<7;j++){ float k=float(j); float y0=.8-k*.27; for(int i=-1;i<=1;i++){ float gx=floor(p.x*5.+k*.5)+float(i); vec2 h=hash2(vec2(gx,k+3.)); float x0=(gx+.5-k*.5+(h.x-.5)*.6)/5.; if(abs(x0)>.88) continue; float H=.3+.2*h.y; float u=(p.y-y0+.12)/H; if(u<0.||u>1.) continue; float sw=(.07*sin(T*1.7+x0*3.+k)+(h.x-.5)*.22)*u*u; float w=.055*(1.-u); float m=smoothstep(.018,-.008,abs(p.x-x0-sw)-w); vec3 g=mix(vec3(.08,.36,.05),vec3(.62,.93,.2),u*.8+h.y*.25)*(p.x-x0-sw>0.?.82:1.08); o=over(pm(g,m),o); } }
  for(int i=0;i<4;i++){ float k=float(i); vec2 f=vec2(i%2==0?-.74:.74,i<2?.7:-.72)+.07*vec2(sin(k*5.),cos(k*3.)); vec2 v=p-f; float r=length(v),an=atan(v.y,v.x); float s=.1+.035*cos(an*5.+k); vec3 fc=i%2==0?vec3(1.,.95,.98):vec3(1.,.62,.8); o=over(pm(fc,smoothstep(.02,-.01,r-s)),o); o=over(pm(vec3(1.,.8,.2),smoothstep(.055,.035,r)),o); } }`;
const PUDDLE = SIMPLE + `
void main(){ float d=box(p,vec2(.9),.36)+.12*(noise(p*2.6+3.)-.5); vec4 v=voro(p*2.6+.2*sin(T*.7+p.yx*3.),T*.9); float ca=smoothstep(.16,.0,v.x); vec3 c=mix(vec3(.02,.2,.62),vec3(.1,.62,.98),smoothstep(-.7,.0,d)); c+=vec3(.5,.9,1.)*ca*.55; float r=length(p-vec2(.25,-.2)); float rp=smoothstep(.05,.0,abs(r-fract(T*.45)*1.1))*(1.-fract(T*.45)); c+=vec3(.6,.9,1.)*rp*.5; c=mix(c,vec3(.75,.97,1.),smoothstep(-.1,-.03,d)*.75); c+=vec3(.9)*smoothstep(.09,.0,length((p-vec2(-.6,.66))*vec2(.55,1.4))); o=pm(c,smoothstep(.02,-.03,d)*.93); }`;
const EMBER = SIMPLE + `
void main(){ float d=box(p,vec2(.9),.3)+.12*(noise(p*4.)-.5); vec4 v=voro(p*2.5+7.,.6); float pu=.6+.4*sin(T*2.6+hash(v.zw)*6.28); float n=fbm(p*5.+vec2(0.,-T*.7)); vec3 c=mix(vec3(.09,.05,.06),vec3(.27,.14,.12),noise(p*9.))*(.5+smoothstep(.05,.35,v.x)); float hot=smoothstep(.24,.02,v.x); c+=vec3(1.,.28,.03)*hot*(.8+.6*n); c=mix(c,vec3(1.,.85,.35),smoothstep(.1,.0,v.x)*(.45+.55*n)); c+=vec3(1.,.25,.03)*pu*smoothstep(.55,.95,hash(v.zw+4.))*.85; float a=smoothstep(.02,-.05,d); o=pm(c,a*.97); float gl=smoothstep(.12,-.1,d)*(1.-a); o+=vec4(1.,.35,.05,.4)*gl*.5; }`;

// ---------- formas evoluídas ----------
const SUN = PIECE_HEAD(0) + `
float sd(vec2 p){ float r=length(p),a=atan(p.y,p.x); float k=.5+.5*cos(a*10.+T*.9+V*6.+1.1*sin(r*8.-T*4.)); return (r-.5-.24*pow(k,1.7))*.8; }
vec3 shade(vec2 p,vec3 n,float d){ float r=length(p),a=atan(p.y,p.x); float f=fbm(p*4.+vec2(T*.35,V*5.)); float g=fbm(p*8.-T*.3);
  vec3 c=mix(vec3(1.,.86,.32),vec3(.95,.2,.02),smoothstep(.4,.74,r)); c=mix(c,vec3(.45,.03,.02),smoothstep(-.06,-.0,d)*.8);
  vec3 core=mix(vec3(1.,.5,.05),vec3(1.,.95,.6),smoothstep(.25,.7,f*.7+g*.45)); core+=vec3(1.,.8,.4)*smoothstep(.32,.0,r)*.35; float disc=smoothstep(.47,.44,r);
  c=mix(c,vec3(.55,.08,.01),smoothstep(.1,.0,abs(r-.47))*.55); c=mix(c,core,disc); c+=vec3(1.,.9,.6)*smoothstep(.035,.0,abs(r-.43))*.5;
  vec2 h=p-vec2(-.17,.2); return c+vec3(1)*smoothstep(.16,.02,length(h*vec2(1.,1.5)))*.55; }` + PIECE_MAIN(1.12, `
  { // aura sutil de labaredas subindo ao redor do sol
    float r=length(p),up=max(p.y,0.)*.16; vec2 u=p/max(r,.01); float f=fbm(vec2(u.x*2.6+V*7.,u.y*2.6+r*2.4-T*1.9)+vec2(0.,-T*.5)); float len=.3+up+1.25*(f-.42); float h=clamp(1.-(r-.52)/clamp(len,.08,.5),0.,1.); float k=h*h*(3.-2.*h)*smoothstep(1.02,.8,r);
    vec3 fc=mix(vec3(.95,.12,.02),vec3(1.,.5,.08),h); o+=vec4(fc*k*.78,k*.6)*(1.-o.a); } // some do sol para fora`);

const GEM = `
float oct(vec2 p,float r){ p=abs(p); return max(max(p.x,p.y),(p.x+p.y)*.7071)-r; }`;
const RUBY = PIECE_HEAD(0) + GEM + `
float sd(vec2 p){ return oct(p*vec2(1.06,.96),.66); }
vec3 shade(vec2 p,vec3 n,float d){ float a=atan(p.y,p.x)+.3927; float s=floor(a/.7854); float ca=(s+.5)*.7854-.3927; vec2 fd=vec2(cos(ca),sin(ca));
  float t=oct(p*vec2(1.06,.96),.36); float l=clamp(.5+.55*dot(fd,normalize(vec2(-.5,.85))),0.,1.);
  vec3 c=mix(vec3(.36,.0,.05),vec3(1.,.27,.12),l); float e=abs(fract(a/.7854)-.5); c+=vec3(1.,.5,.3)*smoothstep(.47,.5,e)*.5;
  float f=fbm(vec2(p.x*3.+V*4.,p.y*2.4-T*1.5)); vec3 in1=fireRamp(.25+f*.85-length(p)*.35); in1+=vec3(1.,.6,.4)*step(.0,p.x*.6+p.y-.12)*.14;
  c=mix(c,in1,smoothstep(.015,-.015,t)); c+=vec3(1.,.75,.5)*smoothstep(.03,.0,abs(t))*.65; c=mix(c,vec3(.25,0.,.04),smoothstep(-.06,-.0,d)*.85);
  float sw=smoothstep(.09,.0,abs(p.x+p.y*.6-mod(T*.8+V*3.,4.)+1.6)); c+=sw*.5; return c+vec3(1)*smoothstep(.1,.02,length((p-vec2(-.22,.27))*vec2(1.,2.)))*.9; }` + PIECE_MAIN(1.0);

const SNOW = PIECE_HEAD(1) + `
vec2 fold(vec2 p){ float a=atan(p.y,p.x)+.5236+1.5708; a=mod(a,1.0472)-.5236; return length(p)*vec2(cos(a),abs(sin(a))); }
float seg(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r; }
float sd(vec2 p){ vec2 q=fold(p); float d=seg(q,vec2(0),vec2(.7,0),.105); d=smin(d,seg(q,vec2(.4,0),vec2(.58,.2),.075),.05); d=smin(d,q.x-.33,.06); return d; }
vec3 shade(vec2 p,vec3 n,float d){ vec2 q=fold(p); float r=length(p); float l=clamp(.5+n.x*-.45+n.y*.6,0.,1.); vec3 c=mix(vec3(.04,.3,.92),vec3(.5,.88,1.),l); c=mix(c,vec3(.85,.98,1.),smoothstep(.42,.05,r)*.55);
  c+=vec3(.6,.9,1.)*smoothstep(.03,.0,abs(q.x-.27+q.y*.0))*.55*step(r,.36); c+=vec3(1)*smoothstep(.035,.0,q.y)*smoothstep(.75,.2,r)*.5; c=mix(c,vec3(.01,.12,.6),smoothstep(-.055,-.0,d)*.85);
  float tw=pow(.5+.5*sin(T*3.+V*9.),6.); return c+vec3(1)*(smoothstep(.17,.0,r)*(.35+.5*tw)); }` + PIECE_MAIN(1.02);

const TIDE = PIECE_HEAD(1) + `
float sd(vec2 p){ return length(p)-.68; }
vec3 shade(vec2 p,vec3 n,float d){ float r=length(p); vec3 c=mix(vec3(.02,.12,.45),vec3(.2,.5,.95),smoothstep(-.4,.7,p.y)); c+=vec3(.6,.85,1.)*pow(1.-n.z,2.)*.4;
  for(int i=0;i<3;i++){ float k=float(i); float x=p.x*(3.6-k*.5)+T*(1.5-k*.35)*(i==1?-1.:1.)+V*7.+k*2.; float h=.2-k*.24+.1*sin(x)+.045*sin(x*2.3+1.); float m=smoothstep(.015,-.015,p.y-h); vec3 w=mix(vec3(.0,.2,.8),vec3(.1,.8,1.),clamp(1.+(p.y-h)*1.6,0.,1.)); w=mix(w,vec3(.95,1.,1.),smoothstep(-.075,-.03,p.y-h)); c=mix(c,w*(1.-k*.08),m); }
  c=mix(c,vec3(.0,.06,.42),smoothstep(-.09,-.0,d)*.8); c+=vec3(.4,.85,1.)*smoothstep(.12,.0,abs(r-.56))*smoothstep(.1,-.6,p.y)*.5;
  vec2 h=rot(.6)*(p-vec2(-.27,.36)); return c+vec3(1)*smoothstep(.17,.09,length(h*vec2(1.,2.1)))*.9+vec3(1)*smoothstep(.06,.03,length(p-vec2(.33,.36)))*.6; }` + PIECE_MAIN(1.02);

const EMERALD = PIECE_HEAD(2) + `
float cr(vec2 p,float w,float h){ p.y+=.0; return max(abs(p.x)-w,max((p.y-h)+abs(p.x)*1.15,(-p.y-h)+abs(p.x)*.7)*.7); }
vec2 A(vec2 p){ return p-vec2(.0,.06); } vec2 B(vec2 p){ return rot(-.52)*(p-vec2(.33,-.2)); } vec2 D(vec2 p){ return rot(.5)*(p-vec2(-.34,-.24)); }
// montinho de terra de onde os cristais brotam (na frente da base deles)
float crest(float x){ return -.36-.62*x*x+.035*sin(x*9.+1.); }
float grass(float x){ return .05+.07*abs(sin(x*17.+.12*sin(T*1.8+x*4.+V*6.)))+.03*sin(x*31.); }
float mound(vec2 p){ vec2 q=p-vec2(0.,-.84); float side=length(vec2(p.x/.78,max(-p.y-.62,0.)/.27))-1.; return max(max(p.y-crest(p.x)-grass(p.x)*.8,side*.6),-q.y-.05)*.8; }
float gems(vec2 p){ return min(cr(A(p),.27,.78),min(cr(B(p),.19,.5),cr(D(p),.18,.45)))-.015; }
float sd(vec2 p){ return min(gems(p),mound(p)-.015); }
vec3 fac(vec2 q,float w,float h){ float x=q.x/w; float l=x<-.3?.78:x<.35?.52:.2; if(q.y>h-w*1.1-abs(q.x)*.0) l+=.24-abs(x)*.12; vec3 c=mix(vec3(.0,.26,.12),vec3(.35,1.,.5),l); c+=vec3(.5,1.,.7)*(smoothstep(.06,.0,abs(x+.3))+smoothstep(.06,.0,abs(x-.35)))*.32; c+=vec3(.3,1.,.4)*.3*smoothstep(.2,-h,q.y); return c; }
vec3 soil(vec2 p,float m){
  vec4 v=voro(p*3.4+2.7,1.7); vec2 h=hash2(v.zw+2.)-.5; float up=clamp((p.y+.88)/.5,0.,1.);
  vec3 c=mix(vec3(.25,.13,.07),vec3(.74,.47,.26),clamp(.2+up*.65-p.x*.25+h.x*.45,0.,1.)); c*=.8+.4*fbm(p*9.); c=mix(c,vec3(.15,.07,.04),smoothstep(.12,.03,v.x)*.65);
  for(int i=0;i<3;i++){ float k=float(i); vec2 q=(p-vec2(-.4+.4*k,-.68-.05*mod(k,2.)))/vec2(.13,.095); float l=length(q); c=mix(c,vec3(.1,.07,.07),smoothstep(1.3,1.05,l)*.8); c=mix(c,mix(vec3(.36,.36,.42),vec3(.86,.85,.88),clamp(.5+q.y*.45-q.x*.25,0.,1.)),smoothstep(1.05,.92,l)); } // pedrinhas
  float g=p.y-crest(p.x),b=grass(p.x); float gr=smoothstep(-.02,.02,g+b*.9);
  c=mix(c,c*.45,smoothstep(-.12,.0,g+b*.9)*(1.-gr)); c=mix(c,mix(vec3(.12,.42,.06),vec3(.7,.92,.22),clamp(.5+g*4.+.25*sin(p.x*34.),0.,1.)),gr);
  return mix(c,vec3(.12,.07,.03),smoothstep(-.05,.0,m)*.85); }
vec3 shade(vec2 p,vec3 n,float d){ float mo=mound(p); if(mo<.012) return soil(p,mo);
  float a=cr(A(p),.27,.78),b=cr(B(p),.19,.5),e=cr(D(p),.18,.45); vec3 c; float k; if(a<.015){c=fac(A(p),.27,.78);k=a;} else if(b<e){c=fac(B(p),.19,.5)*.92;k=b;} else {c=fac(D(p),.18,.45)*.96;k=e;}
  c=mix(c,vec3(.0,.13,.07),smoothstep(-.045,.01,k)*.85); float sw=smoothstep(.1,.0,abs(p.y-p.x*.5-mod(T*.9+V*3.,4.)+1.6)); c+=vec3(.8,1.,.85)*sw*.55; float pu=.5+.5*sin(T*2.+V*6.);
  c*=1.-.45*smoothstep(.16,.0,mo); // sombra no pé do cristal
  return c+vec3(.4,1.,.5)*smoothstep(.4,.0,length(p-vec2(0,-.25)))*.22*pu+vec3(1)*smoothstep(.05,.02,length((p-vec2(-.12,.42))*vec2(1.6,.7)))*.8; }` + PIECE_MAIN(1.08);

const LEAF = PIECE_HEAD(2) + `
vec2 L(vec2 p){ p=rot(-.62+.05*sin(T*1.8+V*5.))*p; p.x+=.12*p.y*p.y; return p-vec2(.03,.04); }
float sd(vec2 p){ vec2 q=L(p); float d=max(length(q-vec2(.42,0))-.86,length(q+vec2(.42,0))-.86); float st=box(q-vec2(.0,-.8),vec2(.045,.14),.04); return smin(d,st,.05)-.01; }
vec3 shade(vec2 p,vec3 n,float d){ vec2 q=L(p); float side=step(0.,q.x); float v=abs(fract((q.y-abs(q.x)*.85)*4.6+.1)-.5); vec3 c=mix(vec3(.45,.86,.16),vec3(.08,.5,.15),side*.65+smoothstep(.3,-.7,q.y)*.35); c*=.86+.3*fbm(q*7.+V); c+=vec3(.5,.7,.2)*(1.-side)*.12;
  c=mix(c,vec3(.8,1.,.45),smoothstep(.09,.03,v)*.42*smoothstep(-.0,-.12,d)); c=mix(c,vec3(.9,1.,.6),smoothstep(.035,.012,abs(q.x))*smoothstep(.75,.5,q.y)); c=mix(c,vec3(.02,.2,.05),smoothstep(-.06,-.0,d)*.85);
  vec2 w=q-vec2(-.17,.2+.03*sin(T+V)); float r=length(w); c=mix(c,c*1.25+vec3(.12,.2,.15),smoothstep(.12,.1,r)); c+=vec3(1)*(smoothstep(.035,.015,length(w-vec2(-.04,.045)))+smoothstep(.02,.0,abs(r-.1))*.35);
  return c+vec3(1.,1.,.7)*pow(max(dot(n,normalize(vec3(-.5,.6,.6))),0.),18.)*.3; }` + PIECE_MAIN(1.02);

const STORM = PIECE_HEAD(3) + `
float cl(vec2 p){ p.y+=.015*sin(T*2.+V*5.); float d=length(p-vec2(-.34,.12))-.3; d=smin(d,length(p-vec2(.02,.32))-.37,.08); d=smin(d,length(p-vec2(.38,.14))-.29,.08); return smin(d,box(p-vec2(.01,.0),vec2(.56,.17),.16),.06); }
float bo(vec2 p){ p-=vec2(.02,-.38); float a=max(abs(p.x+.02-(p.y)*.35)-.17,max(p.y-.42,-p.y-.04)); vec2 q=p-vec2(-.0,-.12); float w=.17*clamp((q.y+.36)/.5,0.,1.); float b=max(abs(q.x-(q.y)*.42+.02)-w,max(q.y-.2,-q.y-.36)); return min(a,b)*.8; }
float sd(vec2 p){ return min(cl(p),bo(p))-.01; }
vec3 shade(vec2 p,vec3 n,float d){ float c0=cl(p),b0=bo(p); float fl=pow(noise(vec2(T*5.,V*20.)),3.)*1.6; float f=fbm(p*4.+vec2(T*.3,V*4.));
  vec3 c=mix(vec3(.42,.3,.82),vec3(1.,.98,1.),clamp(.45+p.y*.75+n.y*.35-n.x*.2+(f-.5)*.5,0.,1.)); c+=vec3(.7,.6,1.)*fl*smoothstep(.45,.0,length(p-vec2(.05,.05)))*.7; c=mix(c,vec3(.24,.14,.6),smoothstep(-.06,.005,c0)*.8);
  vec3 b=mix(vec3(1.,.93,.55),vec3(1),.35+fl*.4); b=mix(b,vec3(.45,.25,.8),smoothstep(-.045,.0,b0)*.85); return c0<0.01?c:b; }` + PIECE_MAIN(1.04);

const PLUME = PIECE_HEAD(3) + `
vec2 L(vec2 p){ p=rot(.55+.06*sin(T*1.6+V*5.))*p; p.x-=.2*p.y*p.y-.05; return p; }
float sd(vec2 p){ vec2 q=L(p); float y=(q.y+.52)/1.34; float w=.36*pow(clamp(y,0.,1.),.42)*pow(clamp(1.-y,0.,1.),.5)*1.5; float cut=.05*smoothstep(.04,.0,abs(q.y-.02-abs(q.x)*.7))+.04*smoothstep(.03,.0,abs(q.y+.26-abs(q.x)*.7)); float d=y<0.||y>1.?length(vec2(q.x,y<0.?q.y+.52:q.y-.82)):(abs(q.x)-w+cut)*.85; return min(d,box(q+vec2(0,.62),vec2(.035,.24),.03))-.02; }
vec3 shade(vec2 p,vec3 n,float d){ vec2 q=L(p); float s=.5+.5*sin((q.y-abs(q.x)*.75)*48.); float y=clamp((q.y+.55)/1.35,0.,1.); vec3 c=mix(vec3(1.,.99,1.),vec3(.6,.47,.98),smoothstep(.45,1.,y+abs(q.x)*.5)); c=mix(c,vec3(.74,.67,1.),s*.4); c*=q.x>0.?.88:1.04;
  c=mix(c,vec3(1.,.93,.75),smoothstep(.04,.015,abs(q.x))); c=mix(c,vec3(.32,.2,.68),smoothstep(-.055,-.0,d)*.8); float sh=smoothstep(.12,.0,abs(q.y-mod(T*.8+V*3.,3.)+1.)); return c+sh*.35; }` + PIECE_MAIN(1.0);

export const TILE_FS = Object.fromEntries(Object.entries({ fire0: FIRE, water0: WATER, earth0: EARTH, air0: AIR, fire1: SUN, water1: SNOW, earth1: EMERALD, air1: STORM, fire2: RUBY, water2: TIDE, earth2: LEAF, air2: PLUME, prism: PRISM, relic: RELIC, ice: ICE, stone: STONE, lava: LAVA, fog: FOG, rune: RUNE, plant: PLANT, puddle: PUDDLE, ember: EMBER })
  .map(([k, v]) => [k, HEAD + LIB + v]));

// ---------------------------------------------------------------- CENÁRIOS
// 0 bosque, 1 abismo, 2 picos, 3 vulcão
export const BG_FS = HEAD + LIB + `
in vec2 p; out vec4 o; uniform float T,M,asp,scroll; uniform int A,B;
float ridge(float x,float s){ return fbm(vec2(x*s,s*3.7)); }
vec3 forest(vec2 u){ vec3 c=mix(vec3(1.,.93,.6),vec3(.2,.72,.74),smoothstep(.25,1.,u.y)); c=mix(vec3(.62,.88,.5),c,smoothstep(.1,.42,u.y));
  vec2 s=u-vec2(.72*asp,.78); c+=vec3(1.,.85,.45)*exp(-length(s)*3.)*.6; float an=atan(s.y,s.x);
  c+=vec3(1.,.9,.5)*.13*smoothstep(.45,.8,noise(vec2(an*9.,T*.15)))*smoothstep(1.5,.1,length(s));
  for(int i=0;i<4;i++){ float k=float(i); float x=u.x+scroll*(.1+k*.12)+k*3.3; float tr=abs(fract(x*(9.-k*1.6))-.5); float id=floor(x*(9.-k*1.6));
    float h=.52-k*.13+.16*(ridge(x,2.2-k*.25)-.4); float tree=h+(.05+.022*k+.05*hash(vec2(id,k)))*pow(1.-tr*1.75,.8)*step(tr,.57);
    tree+=.008*noise(vec2(u.x*90.,k)); vec3 g=mix(vec3(.36,.76,.55),vec3(.03,.24,.18),k/3.); c=mix(c,g+.12*smoothstep(tree-.13,tree,u.y)*vec3(.7,1.,.3),smoothstep(.004,-.004,u.y-tree)); }
  return c; }
vec3 ocean(vec2 u){ vec3 c=mix(vec3(.01,.08,.32),vec3(.08,.72,.88),smoothstep(-.1,1.15,u.y));
  vec2 s=vec2(u.x-.5*asp,1.35-u.y); float an=atan(s.x,s.y); c+=vec3(.35,.85,.8)*.34*smoothstep(.4,.85,noise(vec2(an*8.+T*.12,T*.2)))*smoothstep(-.1,1.1,u.y);
  vec4 v=voro(vec2(u.x*5.,u.y*9.)+T*.1,T*.8); c+=vec3(.4,.9,.9)*smoothstep(.12,.0,v.x)*smoothstep(.7,1.05,u.y)*.45;
  for(int i=0;i<3;i++){ float k=float(i),x=u.x+scroll*(.1+k*.12)+k*2.7; float h=.26-k*.07+.22*(ridge(x,2.6)-.35); vec3 g=mix(vec3(.05,.36,.62),vec3(.01,.09,.27),k/2.);
    float q=x*7.+.35*sin(u.y*9.+T*.9+k)*u.y; float id=floor(q); float w=abs(fract(q)-.5); float kh=h+.32*hash(vec2(id,k+4.))*step(.45,hash(vec2(id,k)));
    float leaf=.1+.09*abs(sin(u.y*42.+id)); c=mix(c,g*1.12,smoothstep(.02,-.02,w-leaf*(1.-u.y/max(kh,.01)*.6))*step(u.y,kh)); c=mix(c,g,smoothstep(.006,-.006,u.y-h)); }
  return c; }
vec3 sky(vec2 u){ vec3 c=mix(vec3(1.,.8,.76),vec3(.42,.5,.95),smoothstep(.1,1.,u.y)); c=mix(c,vec3(1.,.9,.72),smoothstep(.5,.0,abs(u.y-.3))*.45);
  c+=vec3(1.,.9,.75)*exp(-length(u-vec2(.25*asp,.72))*4.)*.6;
  for(int i=0;i<3;i++){ float k=float(i); vec2 q=vec2(u.x+scroll*(.08+.1*k)+k*1.9-.0,u.y); float cx=(floor(q.x/.62)+.5)*.62; float hh=hash(vec2(cx,k)); vec2 r=q-vec2(cx,.36+.4*hh+.012*sin(T*.7+hh*9.));
    float w=(.1+.07*hh)*(1.-k*.15); float top=box(r,vec2(w,.012),.012); float und=max(r.y,-(r.y)-w*1.1*(1.-pow(abs(r.x)/w,1.4))-.03*noise(vec2(r.x*50.,k)));
    und=max(und,abs(r.x)-w); vec3 g=mix(vec3(.68,.6,.86),vec3(.5,.4,.74),k*.5); c=mix(c,g-.2*smoothstep(0.,-.15,r.y),smoothstep(.004,-.004,und)); c=mix(c,vec3(.62,.86,.62)*1.05,smoothstep(.004,-.004,top)); }
  for(int i=0;i<4;i++){ float k=float(i); vec2 q=vec2(u.x*1.5+scroll*(.1+.12*k)+T*(.012+.01*k)+k*5.,u.y); float h=.5-k*.14; float f=fbm(vec2(q.x*2.6,q.y*4.5+k*9.)); float m=smoothstep(.0,.16,h+.26*(f-.42)-u.y); c=mix(c,mix(vec3(.66,.55,.93),vec3(1.,.93,.96),clamp(.4+k*.2+f*.4-.2,0.,1.)),m*.88); }
  return c; }
vec3 volcano(vec2 u){ vec3 c=mix(vec3(1.,.42,.12),vec3(.17,.03,.2),smoothstep(.2,.95,u.y)); float sm=fbm(vec2(u.x*2.+T*.04,u.y*3.-T*.07)); c=mix(c,vec3(.12,.03,.12),smoothstep(.45,.75,sm)*smoothstep(.35,.9,u.y)*.75);
  vec2 v=u-vec2(.5*asp+scroll*-.05,.0); float cone=.62-abs(v.x)*1.25; cone=min(cone,.56+.02*noise(vec2(u.x*40.,1.))); cone+=.03*(noise(vec2(u.x*22.,2.))-.5);
  float pl=exp(-pow(abs(v.x)*(9.-6.*(u.y-.55)),2.))*smoothstep(.5,.6,u.y)*smoothstep(1.05,.55,u.y); c+=fireRamp(.4+.6*fbm(vec2(v.x*9.,u.y*7.-T*1.6)))*pl*.9;
  vec3 m=mix(vec3(.13,.04,.12),vec3(.36,.1,.13),smoothstep(-.2,.15,-v.x+.1*noise(u*20.))); float riv=abs(v.x-.05*sin(u.y*17.)-.03*sin(u.y*37.+1.)); m+=fireRamp(.7)*smoothstep(.028,.008,riv-(.56-u.y)*.03); c=mix(c,m,smoothstep(.004,-.004,u.y-cone));
  for(int i=0;i<3;i++){ float k=float(i),x=u.x+scroll*(.12+k*.12)+k*4.1; float h=.3-k*.1+.24*(ridge(x,4.)-.4)+.05*abs(fract(x*5.)-.5); vec3 g=mix(vec3(.3,.07,.12),vec3(.07,.02,.07),k/2.); g+=vec3(1.,.35,.05)*.5*smoothstep(-.03,.0,u.y-h); c=mix(c,g,smoothstep(.005,-.005,u.y-h)); }
  float lv=.055+.01*sin(u.x*12.+T); if(u.y<lv) c=fireRamp(.45+.5*fbm(vec2(u.x*5.+T*.15,u.y*18.)));
  return c; }
vec3 W(int i,vec2 u){ return i==0?forest(u):i==1?ocean(u):i==2?sky(u):volcano(u); }
void main(){ vec2 u=(p*.5+.5)*vec2(asp,1.); vec3 c=W(A,u); if(M>.001) c=mix(c,W(B,u),M); o=vec4(c,0.); }`;

// ---------------------------------------------------------------- EFEITOS
// q em células a partir da origem; E = extensão (esq, dir) ; t 0..1
const BEAM = (body) => HEAD + LIB + `
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec3 C; uniform vec2 E; const float HH=1.5;
void main(){ vec2 q=vec2(mix(-E.x-1.,E.y+1.,p.x*.5+.5),p.y*HH); float ax=abs(q.x); float mx=max(E.x,E.y)+1.;
  float head=pow(min(t*2.1,1.),.8)*(mx+1.5); float reach=smoothstep(head,head-1.2,ax);
  float env=reach*(1.-smoothstep(.5,1.,t+ax*.02)); env*=smoothstep(q.x<0.?E.x+1.:E.y+1.,(q.x<0.?E.x:E.y)+.35,ax);
  float tip=exp(-pow((ax-head+.7)*1.6,2.))*step(t,.55);
  ${body} }`;

export const BEAM_FS = {
  // jato de fogo turbulento
  0: BEAM(`vec2 c=vec2(ax*1.15-T*8.5,q.y*1.7+seed); vec2 w=vec2(fbm(c*1.3),fbm(c*1.3+5.2))-.45; float n=fbm(c+w*1.7); float rg=1.-abs(n*2.-.95); float W=(.5+.42*tip+.24*(n-.4))*(1.-.35*smoothstep(.45,1.,t)); float y=abs(q.y+.3*w.x)/W; float h=(pow(rg,1.8)*.95+n*.3)*(1.15-.6*y*y)-.3-smoothstep(.75,1.7,y)+tip*.35; h-=smoothstep(.5,1.,t)*.75;
    float a=smoothstep(.04,.32,h)*env; vec3 k=mix(vec3(.35,.015,.01),vec3(.96,.17,.01),smoothstep(.04,.26,h)); k=mix(k,vec3(1.,.53,.05),smoothstep(.26,.5,h)); k=mix(k,vec3(1.1,.84,.28),smoothstep(.5,.85,h)); float gl=exp(-q.y*q.y*2.2)*env*(1.-t); o=vec4(k*a+vec3(1.,.25,.02)*gl*.35*(1.-a),max(a*.95,gl*.3));`),
  // torrente com relevo, crista e espuma
  1: BEAM(`float wv=.14*sin(ax*2.3-T*9.+seed)+.07*sin(ax*5.1-T*13.); float y=q.y+wv; float W=.52+.34*tip+.1*noise(vec2(ax*3.-T*8.,seed)); W*=1.-.6*smoothstep(.5,1.,t); vec2 c=vec2(ax*1.6-T*8.,y*2.6); float n=fbm(c),nx=fbm(c+vec2(.12,0.)),ny=fbm(c+vec2(0.,.12)); float u=y/W; vec3 N=normalize(vec3((n-nx)*5.,(n-ny)*5.+u*.9,.75)); float df=max(dot(N,normalize(vec3(-.35,.75,.55))),0.); float sp=pow(max(dot(reflect(vec3(0.,0.,-1.),N),normalize(vec3(-.35,.75,.55))),0.),20.);
    float a=smoothstep(1.06,.9,abs(u)+.22*(n-.45))*env; vec3 k=mix(vec3(.0,.1,.5),vec3(.03,.55,1.),df*1.1); k+=vec3(.1,.5,.6)*pow(abs(u),3.)*.6; k+=sp*vec3(.9,1.,1.); float bb=1.-smoothstep(.0,.4,voro(vec2(ax*4.-T*14.,y*7.),T).y); float fo=smoothstep(.62,.98,abs(u)+.4*(n-.45)+tip*.7); k=mix(k,vec3(.94,1.,1.),clamp(fo*(.6+.5*bb),0.,1.)); o=vec4(k*a,a*.96); float ms=exp(-q.y*q.y*1.6)*env*.3; o+=vec4(vec3(.2,.65,1.)*ms,ms*.5)*(1.-o.a);`),
  // ruptura: lajes erguidas por uma fenda de lava
  2: BEAM(`float jag=.2*sin(q.x*1.7+seed)+.25*(noise(vec2(q.x*2.4,seed))-.5); float y=q.y+jag; vec4 v=voro(vec2(q.x*2.1,y*2.5)+seed,1.); float h=hash(v.zw+.7); float op=(1.-smoothstep(.55,1.,t)); float d=abs(y)+.32*(h-.5); float W=.74*reach; float in1=smoothstep(W,W-.08,d)*env; float hot=smoothstep(.75,.0,abs(y)); float gap=(.03+.2*hot*hot)*(.35+.65*op); float slab=smoothstep(gap,gap+.03,v.x);
    float lift=smoothstep(gap,gap+.2,v.x); vec2 g=vec2(noise(vec2(q.x*2.1,y*2.5)*3.+h*9.),h); vec3 k=mix(vec3(.2,.12,.08),vec3(.72,.5,.33),g.x*.6+h*.45)*(.55+.6*lift); k=mix(k,vec3(.3,.6,.14)*(.6+.7*g.x),step(.66,h)*smoothstep(.1,.35,abs(y))); k+=vec3(1.,.85,.6)*smoothstep(.1,.02,abs(v.x-gap-.05))*.22; k+=vec3(1.,.3,.04)*hot*.1*op; vec3 lv=mix(vec3(.95,.14,.01),vec3(1.4,.95,.35),smoothstep(gap,.0,v.x)*hot)*(.7+.6*fbm(vec2(q.x*3.-T*2.,y*4.))); k=mix(lv,k,slab); o=vec4(k*in1,in1*.97);
    float fl=pow(fbm(vec2(q.x*3.5,q.y*1.6-T*3.5)),1.6)*exp(-abs(y)*2.4)*env*op; o+=vec4(vec3(1.,.42,.07)*fl*.8,fl*.25); float du=fbm(q*2.6-vec2(T,T*.6))*smoothstep(1.4,.5,abs(q.y))*env*.5*tip; o=over(o,pm(vec3(.62,.5,.38),du));`),
  // vento: cilindro de rajadas, com frente e verso
  3: BEAM(`float W=(.62+.2*tip)*(1.+.12*sin(ax*2.-T*8.)); float u=q.y/W; o=vec4(0); if(abs(u)<1.){ float an=asin(u); for(int i=0;i<2;i++){ float s=i==0?1.:-1.; float A=(i==0?an:3.1416-an); float ph=A*1.1+ax*1.5*1.-T*15.; float n=fbm(vec2(ax*.55-T*7.,ph*.9+seed)); float st=smoothstep(.42,.75,fbm(vec2(ax*.8-T*11.,ph*2.4))*.75+n*.4); float rb=pow(.5+.5*sin(ph*1.6+n*3.),5.); float d=clamp(st*.75+rb*.9,0.,1.)*smoothstep(1.,.8,abs(u)); float lt=i==0?.62+.38*cos(an+.7):.42; vec4 L=vec4(mix(vec3(.4,.32,.88),vec3(1.12,1.1,1.2),lt*d)*d,d*.9)*env; o=i==0?L:over(o,L); } }
    float gl=exp(-q.y*q.y*3.)*env; o+=vec4(vec3(.62,.5,1.)*gl*.38,gl*.25)*(1.-o.a*.7);`),
  // cristal: agulhas lapidadas brotando de um veio de luz
  4: BEAM(`float gl=exp(-abs(q.y)*4.2)*env; o=vec4((C*1.1+.12)*gl,gl*.75); for(int L=0;L<4;L++){ float k=float(L); float dn=1.25+.18*k; float fx=q.x*dn+k*.37+seed; float id=floor(fx); vec2 h=hash2(vec2(id,k+seed)); float ix=abs((id+.5-k*.37-seed)/dn); float s0=ix/(mx+1.5)*.42; float gr=clamp((t-s0)*9.,0.,1.); float gb=gr-1.; gr=1.+2.7*gb*gb*gb+1.7*gb*gb; gr*=1.-smoothstep(.72,1.,t); float sg=mod(id+k,2.)<.5?1.:-1.; float ln=(h.x-.5)*.95; vec2 v=vec2((fract(fx)-.5-(h.y-.5)*.4)/dn,(q.y+.1*sg)*sg); v=rot(ln)*v; float H=(.62+.5*h.y)*gr, w=(.1+.05*h.x)*min(gr,1.); float d=max(abs(v.x)-w,max(v.y-H+abs(v.x)*2.1,-v.y-.12)); float m=smoothstep(.012,-.012,d)*step(ix,mx-.4)*step(.05,gr);
      float fc=v.x<-w*.3?0.:v.x<w*.45?1.:2.; float en=.5+.5*sin(v.y*7.+fc*2.1+h.x*20.+T*2.); vec3 c=C*(fc<.5?1.05:fc<1.5?.62:.3)*(.65+.7*en); c+=vec3(.9)*smoothstep(.014,.0,abs(v.x+w*.3))*.75+C*.5*smoothstep(.45,.0,v.y); c+=vec3(1.)*smoothstep(.0,.3,en-.78)*.6*step(fc,.5); c+=vec3(.7)*smoothstep(H-.16,H,v.y)*.45; c=mix(c,C*.18,smoothstep(-.02,.0,d)*.6); o=over(pm(c,m),o); }`),
};

const BURST = (body) => HEAD + LIB + `
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec3 C; void main(){ float r=length(p),a=atan(p.y,p.x); float R=.86*pow(min(t*1.9,1.),.42); float fade=1.-smoothstep(.45,1.,t); o=vec4(0);
  ${body} o*=smoothstep(1.,.92,r); }`;

export const BURST_FS = {
  0: BURST(`float n=fbm(vec2(a*2.+seed,r*3.-T*3.))*.6+fbm(p*4.+seed-vec2(0,T*2.))*.6; float d=r/max(R,.01)+ (n-.6)*.75; float h=(1.15-d)*(1.6-t*1.1); float al=smoothstep(.0,.25,1.05-d)*fade;
    vec3 c=fireRamp(h*1.25); c=mix(c,vec3(.16,.07,.09),smoothstep(.35,.9,t)*smoothstep(.3,.8,d)); o=vec4(c*al*1.15,al); float ring=smoothstep(.07,.0,abs(r-R*1.08))*fade; o+=vec4(1.,.7,.3,.5)*ring*.8;`),
  1: BURST(`float f=noise(vec2(a*5.+seed,seed))*.55+noise(vec2(a*12.,seed+3.))*.3; float out1=R*(.68+f*.42); float in1=R*(.15+.72*t); float m=smoothstep(.03,-.02,r-out1)*smoothstep(-.03,.03,r-in1); float k=(r-in1)/max(out1-in1,.01);
    vec4 v=voro(p*6.+seed,T*4.); vec3 c=mix(vec3(.02,.4,1.),vec3(.45,.92,1.),k); c+=smoothstep(.16,.0,v.x)*.5; c=mix(c,vec3(1),smoothstep(.72,.95,k)); o=vec4(c,.93)*m*fade; float r2=abs(r-R*.97*min(1.,t*1.4)); o+=vec4(.6,.95,1.,.5)*smoothstep(.035,.0,r2)*fade*.7; o+=vec4(.6,.9,1.,1.)*exp(-r*7.)*(1.-smoothstep(.0,.35,t));`),
  2: BURST(`for(int L=0;L<2;L++){ float k=float(L); float nn=12.-k*3.; float sa=a/6.2832*nn+seed+k*.5; float id=mod(floor(sa),nn); float h=hash(vec2(id,seed+k)); float cx=(fract(sa)-.5)*6.2832/nn*r; float len=R*(.68+.38*h)*(1.-k*.28)*(1.-smoothstep(.7,1.,t)); float yy=r/max(len,.01);
      float w=.13*(1.-yy)*(.5+yy*1.6); float m=smoothstep(.012,-.012,abs(cx)-w)*step(yy,1.); vec3 c=cx<0.?vec3(.68,.47,.3):vec3(.34,.2,.13); c*=.75+.45*noise(p*14.); c=mix(c,vec3(.45,.9,.25),smoothstep(.86,1.,yy)); c=mix(c,vec3(.1,.05,.02),smoothstep(.025,.0,w-abs(cx))*.6); o=over(pm(c,m),o); }
    vec4 v=voro(p*3.+seed,1.); o+=vec4(.5,1.,.2,.7)*smoothstep(.08,.0,v.x)*smoothstep(R,R-.3,r)*fade*(1.-o.a); float du=fbm(p*4.+seed)*smoothstep(.22,.0,abs(r-R))*fade; o=over(o,pm(vec3(.7,.55,.36),du*.8));`),
  3: BURST(`float s=a*3.-6.*log(r+.04)-T*14.; float arm=pow(.5+.5*sin(s),2.); float arm2=pow(.5+.5*sin(a*2.-9.*log(r+.05)-T*20.+1.),5.); float m=smoothstep(R,R*.75,r)*smoothstep(.02,.18,r)*fade; float f=fbm(p*5.+T);
    vec3 c=mix(vec3(.55,.42,1.),vec3(1),arm*.7+arm2); float al=clamp(arm*.75*(.5+f)+arm2*.8,0.,1.)*m; o=vec4(c*al,al*.8); o+=vec4(.85,.8,1.,.6)*smoothstep(.05,.0,abs(r-R*1.02))*fade*.8;`),
  4: BURST(`float s=a+5.*r-T*5.; float k=fract(s/6.2832)*4.; int i=int(k); int j=(i+1)%4; int e0=i==0?0:i==1?2:i==2?1:3, e1=j==0?0:j==1?2:j==2?1:3; vec3 c=mix(elCol(e0),elCol(e1),smoothstep(.6,1.,fract(k)));
    float f=fbm(vec2(a*3.,r*6.-T*6.)); float m=smoothstep(R,R*.7,r+(f-.5)*.3)*fade; c=mix(c,vec3(1.,.97,.85),smoothstep(.5,.0,r/max(R,.01))+.35*step(.7,f)); o=vec4(c*m*1.1,m*.9); o+=vec4(1.,.95,.8,.8)*smoothstep(.05,.0,abs(r-R*1.02))*fade;`),
};

// 6: raios de luz; 10 a 21: animação de cada forma
Object.assign(BURST_FS, Object.fromEntries(Object.entries(SIGNATURES).map(([k, b]) => [k, signature(HEAD, LIB, b)])), {
  6: BURST(`float n=noise(vec2(a*4.+seed+T*.4,seed))*.6+noise(vec2(a*11.-T*.6,seed+5.))*.5; float k=pow(clamp(n,0.,1.),2.2)*smoothstep(1.,.1,r/max(R*1.15,.01))*fade; vec3 c=mix(C,vec3(1),k*.7); float co=exp(-r*8.)*fade*.3; o=vec4(c*(k*1.1+co),k*.35+co*.2);`),
});

export const BOLT_FS = HEAD + LIB + `
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec2 E; uniform vec3 C; // E.x: comprimento/altura
void main(){ float x=(p.x*.5+.5)*E.x; float pin=smoothstep(0.,.12,p.x*.5+.5)*smoothstep(1.,.9,p.x*.5+.5); float k=floor(T*24.);
  float g=0.; for(int i=0;i<2;i++){ float s=seed+float(i)*7.+k; float y=((noise(vec2(x*1.4,s))-.5)*1.1+(noise(vec2(x*4.,s))-.5)*.45)*pin; g+=(i==0?.055:.022)/(abs(p.y-y)+.02); }
  float head=smoothstep(t*5.,t*5.-.2,p.x*.5+.5); float f=head*(1.-smoothstep(.55,1.,t))*smoothstep(1.,.5,abs(p.y))*smoothstep(0.,.35,x)*smoothstep(0.,.35,E.x-x); // sem corte nas pontas
  g=min(g,2.6)*f; vec3 c=C*g*.75+vec3(1)*smoothstep(1.,2.4,g); float a=clamp(g*.5,0.,1.); o=vec4(c,a); }`;

// ---------------------------------------------------------------- LOTES E PÓS
export const BATCH_VS = HEAD + `
in vec2 a; in vec4 i0; in vec4 i1; in vec4 i2; in vec2 i3; uniform vec4 P; // P: escala, deslocamento
out vec2 uv; out vec4 c; out float fl;
void main(){ vec2 q=(a-.5)*i0.zw; float s=sin(i3.x),k=cos(i3.x); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k)+i0.xy; gl_Position=vec4(q*P.xy+P.zw,0,1);
  uv=mix(i1.xy,i1.zw,a); c=i2; fl=i3.y; }`;
export const BATCH_FS = HEAD + `in vec2 uv; in vec4 c; in float fl; out vec4 o; uniform sampler2D X; void main(){ vec4 t=texture(X,uv); t.rgb=mix(t.rgb,vec3(t.a),fl); o=t*c; }`;

export const COPY_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; void main(){ o=vec4(texture(X,p*.5+.5).rgb,0.); }`;
export const BRIGHT_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; uniform vec2 px; void main(){ vec2 u=p*.5+.5; vec4 s=vec4(0); for(int i=0;i<4;i++){ vec4 t=texture(X,u+px*vec2(i%2==0?-1.:1.,i<2?-1.:1.)); vec3 k=t.rgb*clamp(t.a,0.,1.); s+=vec4(k/max(1.,max(k.r,max(k.g,k.b))),1.); } o=s*.25; }`;
export const BLUR_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; uniform vec2 px; void main(){ vec2 u=p*.5+.5; vec3 s=texture(X,u).rgb*.227; s+=(texture(X,u+px*1.385).rgb+texture(X,u-px*1.385).rgb)*.316; s+=(texture(X,u+px*3.231).rgb+texture(X,u-px*3.231).rgb)*.0703; o=vec4(s,1); }`;
export const POST_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X,B1,B2; uniform vec2 res; uniform vec4 W[8]; uniform vec4 F; uniform vec4 G; uniform float dim,chroma,zoom;
void main(){ vec2 u=.5+p*.5*zoom, px=u*res, off=vec2(0); for(int i=0;i<8;i++){ if(W[i].w<=0.) continue; vec2 d=px-W[i].xy; float l=length(d)+.01; float k=(l-W[i].z)/(W[i].z*.18+14.); off-=d/l*exp(-k*k)*W[i].w; }
  vec2 v=u+off/res; float ch=chroma+length(off)*.12; vec2 cd=(u-.5)*ch*2./res.y+off*.25/res; vec3 c=vec3(texture(X,v+cd).r,texture(X,v).g,texture(X,v-cd).b);
  vec3 b=texture(B1,v).rgb*.55+texture(B2,v).rgb*.55; c+=b*(1.-clamp(c,0.,1.)*.75); float m=max(c.r,max(c.g,c.b)); if(m>1.) c=mix(c/m,vec3(1),smoothstep(1.3,5.,m)*.8); // luz forte satura na cor do elemento, não em branco
  c=mix(c,F.rgb,F.a); vec2 q=p*.5; c*=1.-dot(q,q)*.42; float ed=smoothstep(.3,.5,max(abs(q.x)+.0,abs(q.y)+.02)); c+=G.rgb*G.a*ed*ed*.55*(1.-c*.7); c*=1.-dim; o=vec4(c,1); }`;
