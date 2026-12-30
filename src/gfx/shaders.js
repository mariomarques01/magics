// A arte do jogo é procedural: estes shaders desenham peças, obstáculos e efeitos.
// Só os cenários vêm prontos (src/assets), pintados por scripts/cenarios.

import { NOISE_FS as NOISE, PART_FS as PART, BURSTS, BEAMS, build } from './fx3d.js';
import { WORLD_FS } from './worlds.js';
import { PIECES } from './pieces.js';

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

// ---------------------------------------------------------------- PEÇAS (em pieces.js)
export const TILE_FS = PIECES(HEAD, LIB);

export const BG_FS = WORLD_FS(HEAD, LIB);

// ---------------------------------------------------------------- EFEITOS
// O grosso mora em fx3d.js; `soft` marca os volumes, desenhados em meia resolução.
const all = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, build(HEAD, LIB, v.src)]));
export const SOFT = { burst: new Set(Object.keys(BURSTS).filter((k) => BURSTS[k].soft).map(Number)), beam: new Set(Object.keys(BEAMS).filter((k) => BEAMS[k].soft).map(Number)) };
export const NOISE_FS = NOISE(HEAD), PART_FS = PART(HEAD, LIB);
export const BEAM_FS = all(BEAMS);
export const BURST_FS = { ...all(BURSTS),
  // feixes de luz atravessando o ar
  6: HEAD + LIB + `in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec3 C; void main(){ float r=length(p); vec2 u=p/max(r,.001); float R=.9*pow(min(t*1.9,1.),.42); float f=1.-smoothstep(.45,1.,t); float n=noise(u*3.1+seed+T*.15)*.6+noise(u*8.-T*.3+seed)*.5; float k=pow(clamp(n,0.,1.),3.)*smoothstep(1.,.05,r/max(R*1.15,.01))*f; o=vec4(mix(C,vec3(1.),k*.5)*k*1.1,k*.3)*smoothstep(1.,.9,r); }`,
};

// raio: canal fino e branco, ramos, clarão e novas descargas pelo mesmo caminho
export const BOLT_FS = HEAD + LIB + `
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec2 E; uniform vec3 C; // E.x: comprimento/altura
float path(float x,float s){ return (noise(vec2(x*1.1,s))-.5)*.95+(noise(vec2(x*3.1,s+4.))-.5)*.42+(noise(vec2(x*8.3,s+8.))-.5)*.18+(noise(vec2(x*21.,s+2.))-.5)*.07; }
void main(){ float v=p.x*.5+.5,x=v*E.x; float pin=smoothstep(0.,.14,v)*smoothstep(1.,.88,v); float s=seed+floor(t*3.)*3.7; float y=path(x,s)*pin; float d=abs(p.y-y); float g=.011/(d+.006)+exp(-d*9.)*.4;
  for(int i=0;i<4;i++){ float k=float(i); float x0=(.12+.22*k+.1*hash(vec2(k,s)))*E.x,L=.25+.5*hash(vec2(k,s+2.)); float u=(x-x0)/L; if(u>0.&&u<1.){ float sg=hash(vec2(k,s+5.))<.5?-1.:1.; float yb=path(x0,s)*pin+sg*u*L*.75+(noise(vec2(x*9.,k+s))-.5)*.14*u; float db=abs(p.y-yb); g+=(.005/(db+.006)+exp(-db*16.)*.16)*(1.-u); } }
  float q=fract(t*3.); float fl=exp(-q*3.4)*(1.-smoothstep(.75,1.,t)); float f=smoothstep(t*7.,t*7.-.2,v)*fl*smoothstep(1.,.6,abs(p.y))*smoothstep(0.,.3,x)*smoothstep(0.,.3,E.x-x);
  g=min(g,2.4)*f; o=vec4(C*g*.6+vec3(1.7)*smoothstep(.5,1.7,g),clamp(g*.55,0.,1.)); }`;

// ---------------------------------------------------------------- LOTES E PÓS
export const BATCH_VS = HEAD + `
in vec2 a; in vec4 i0; in vec4 i1; in vec4 i2; in vec2 i3; uniform vec4 P; // P: escala, deslocamento
out vec2 uv,q0; out vec4 c; out float fl;
void main(){ q0=a-.5; vec2 q=(a-.5)*i0.zw; float s=sin(i3.x),k=cos(i3.x); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k)+i0.xy; gl_Position=vec4(q*P.xy+P.zw,0,1);
  uv=mix(i1.xy,i1.zw,a); c=i2; fl=i3.y; }`;
export const BATCH_FS = HEAD + `in vec2 uv,q0; in vec4 c; in float fl; out vec4 o; uniform sampler2D X; float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ vec4 t=texture(X,uv); if(fl<0.){ // peça: contorno escuro que a separa do fundo e um pouco de nitidez
  vec2 e=2.2/vec2(textureSize(X,0)); vec4 s=(texture(X,uv+e)+texture(X,uv-e)+texture(X,uv+vec2(e.x,-e.y))+texture(X,uv+vec2(-e.x,e.y)))*.25; float k=smoothstep(.15,.75,s.a)*(1.-t.a); t.rgb=clamp(t.rgb+(t.rgb-s.rgb)*.25*t.a,0.,max(t.a,.001)); t.a+=k*.6; t.rgb=mix(t.rgb,vec3(t.a),-fl-1.); }
  else if(fl<2.) t.rgb=mix(t.rgb,vec3(t.a),fl); else { // caco: pedaço da própria peça recortado num polígono irregular, com quina iluminada
  float s=floor(fl),d=-1.,e=-1.,li=0.; for(int i=0;i<5;i++){ float k=float(i),a=(k+.7*h(s+k))*1.2566; vec2 n=vec2(cos(a),sin(a)); float v=dot(q0,n)-(.2+.2*h(s*1.7+k)); if(v>d){ e=d; d=v; li=dot(n,vec2(-.5,-.8)); } else e=max(e,v); }
  t*=smoothstep(.012,-.012,d); t.rgb+=t.a*(smoothstep(-.09,-.01,d)*(.12+.5*li)); t.rgb=max(t.rgb,0.); } o=t*c; }`;

export const LAYER_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; void main(){ vec2 e=.8/vec2(textureSize(X,0)),u=p*.5+.5; o=(texture(X,u+e)+texture(X,u-e)+texture(X,u+vec2(e.x,-e.y))+texture(X,u+vec2(-e.x,e.y)))*.25; }`;
export const COPY_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; void main(){ o=vec4(texture(X,p*.5+.5).rgb,0.); }`;
export const BRIGHT_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; uniform vec2 px; void main(){ vec2 u=p*.5+.5; vec4 s=vec4(0); for(int i=0;i<4;i++){ vec4 t=texture(X,u+px*vec2(i%2==0?-1.:1.,i<2?-1.:1.)); vec3 k=t.rgb*clamp(t.a,0.,1.); s+=vec4(k/max(1.,max(k.r,max(k.g,k.b))),1.); } o=s*.25; }`;
export const BLUR_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X; uniform vec2 px; void main(){ vec2 u=p*.5+.5; vec3 s=texture(X,u).rgb*.227; s+=(texture(X,u+px*1.385).rgb+texture(X,u-px*1.385).rgb)*.316; s+=(texture(X,u+px*3.231).rgb+texture(X,u-px*3.231).rgb)*.0703; o=vec4(s,1); }`;
export const POST_FS = HEAD + `in vec2 p; out vec4 o; uniform sampler2D X,B1,B2; uniform vec2 res; uniform vec4 W[8]; uniform vec4 F; uniform vec4 G; uniform float dim,chroma,zoom;
void main(){ vec2 u=.5+p*.5*zoom, px=u*res, off=vec2(0); for(int i=0;i<8;i++){ if(W[i].w<=0.) continue; vec2 d=px-W[i].xy; float l=length(d)+.01; float k=(l-W[i].z)/(W[i].z*.18+14.); off-=d/l*exp(-k*k)*W[i].w*smoothstep(0.,res.x*.2,W[i].z); }
  vec2 v=u+off/res; float ch=chroma+length(off)*.12; vec2 cd=(u-.5)*ch*2./res.y+off*.25/res; vec3 c=vec3(texture(X,v+cd).r,texture(X,v).g,texture(X,v-cd).b);
  vec3 b=texture(B1,v).rgb*.55+texture(B2,v).rgb*.55; c+=b*(1.-clamp(c,0.,1.)*.75); float m=max(c.r,max(c.g,c.b)); if(m>1.) c=mix(c/m,vec3(1),smoothstep(1.3,5.,m)*.8); // luz forte satura na cor do elemento, não em branco
  c=mix(c,F.rgb,F.a); vec2 q=p*.5; c*=1.-dot(q,q)*.42; float ed=smoothstep(.3,.5,max(abs(q.x)+.0,abs(q.y)+.02)); c+=G.rgb*G.a*ed*ed*.55*(1.-c*.7); c*=1.-dim; o=vec4(c,1); }`;
