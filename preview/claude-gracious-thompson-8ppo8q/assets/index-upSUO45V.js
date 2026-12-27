(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var o=`#version 300 es
precision highp float;
precision highp int;
`,i=`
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
`,a=o+`
in vec4 a; out vec2 p; uniform vec4 R; // R: retângulo em clip space; R.x>1 = vértices prontos (xy posição 0..1, zw uv)
void main(){ if(R.x>1.){ p=a.zw*2.-1.; gl_Position=vec4(a.xy*2.-1.,0,1); } else { p=a.xy*2.-1.; gl_Position=vec4(mix(R.xy,R.zw,a.xy),0,1); } }`,e=e=>`
float H(vec2 p){ float k=clamp(-sd(p)/.5,0.,1.); return sqrt(1.-(1.-k)*(1.-k)); }
void main(){
  float s=${e.toFixed(2)}*(S==3?1.22:1.);
  vec2 q=p*s; float d=sd(q); float aa=2.6*s/128.;
  vec2 e=vec2(.025,0);
  vec3 n=normalize(vec3((H(q-e.xy)-H(q+e.xy))*8.,(H(q-e.yx)-H(q+e.yx))*8.,1.));
  vec4 body=pm(shade(q,n,d),smoothstep(aa,-aa,d));
  float sh=smoothstep(.2,-.12,sd(q+vec2(0,.11)))*.42;
  o=over(body,vec4(0,0,0,sh));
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
}`,t=e=>`const int EL=${e}; uniform float T,V; uniform int S; in vec2 p; out vec4 o;
float tear(vec2 p,float top,float bot,float w){ float u=(top-p.y)/(top-bot);
  if(u<=0.||u>=1.) return length(vec2(p.x,u<=0.?p.y-top:bot-p.y))*.8;
  return (abs(p.x)-w*2.7*pow(u,1.05)*sqrt(1.-u))*.72; }
`,n=t(0)+`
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
  return c; }`+e(1.06),r=t(1)+`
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
  return c+vec3(1)*smoothstep(.25,.75,sp)*.95; }`+e(1.06),s=t(2)+`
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
  return c+vec3(1.,1.,.85)*pow(max(dot(n,normalize(vec3(-.5,.6,.6))),0.),18.)*.35; }`+e(1),c=t(3)+`
float sd(vec2 p){ float r=length(p),a=atan(p.y,p.x); float w=.5+.5*sin(a*3.+r*5.+T*3.2+V*6.);
  return r-.64-.09*w*w; }
vec3 shade(vec2 p,vec3 n,float d){
  float r=length(p)+1e-3,a=atan(p.y,p.x);
  float s=sin(a*3.+r*5.-2.2*log(r)+T*3.2+V*6.)*.5+.5; float s2=sin(a*2.-4.*log(r)+T*5.+V*3.)*.5+.5;
  float f=fbm(vec2(a*1.2+T,r*4.-T));
  vec3 c=mix(vec3(.47,.36,.86),vec3(.98,.97,1.),smoothstep(.05,.75,s*.65+s2*.35+f*.25-.1));
  c=mix(vec3(.4,.3,.8),c,smoothstep(.02,.2,r));
  c=mix(c,vec3(1),smoothstep(.09,.03,r));
  c=mix(c,vec3(.36,.24,.72),smoothstep(-.085,-.015,d)*.75);
  return c+vec3(1)*pow(max(dot(n,normalize(vec3(-.5,.6,.6))),0.),16.)*.4; }`+e(1),l=`uniform float T,V; uniform int S; in vec2 p; out vec4 o;`,u=l+`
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
}`,d=l+`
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
  o=over(pm(c,smoothstep(.02,-.02,d)),vec4(0,0,0,smoothstep(.2,-.1,hex(p+vec2(0,.1),.68))*.45)); }`,f=l+`
void main(){ float d=box(p,vec2(.76),.2); vec4 v=voro(p*(1.2+V*.35)+V*3.,2.); vec2 h=hash2(v.zw)-.5;
  float l=.55+.7*h.x+.35*p.y; vec3 c=mix(vec3(.3,.66,.95),vec3(.86,.97,1.),clamp(l,0.,1.));
  c=mix(c,mix(vec3(.2,.45,.85),c,.45),step(2.5,V)*.7);
  float cr=smoothstep(.07,.0,v.x); c=mix(c,vec3(1),cr*(V<1.5?.95:.4));
  if(V<1.5){ vec4 w=voro(p*3.1,5.); c=mix(c,vec3(.25,.5,.8),smoothstep(.06,.0,w.x)*.45); }
  float b=smoothstep(-.2,-.02,d); c=mix(c,mix(vec3(.18,.42,.8),vec3(1),smoothstep(-.35,.35,p.y-p.x*.4)),b*.7);
  if(V>1.5){ float s=abs(box(p,vec2(.48),.12)); c=mix(c,vec3(1),smoothstep(.035,.01,s)*.7); }
  if(V>2.5){ vec2 q=abs(p); float s=min(q.x,q.y); float sn=max(smoothstep(.045,.02,s)*step(max(q.x,q.y),.36),smoothstep(.04,.02,abs(q.x-q.y))*step(length(p),.36)); c=mix(c,vec3(1),sn); }
  c+=smoothstep(.1,.0,length(p-vec2(-.42,.46)))*.7;
  o=over(pm(c,smoothstep(.02,-.02,d)*.94),vec4(0,0,0,smoothstep(.15,-.1,box(p+vec2(0,.08),vec2(.76),.2))*.35)); }`,p=l+`
void main(){ float d=box(p,vec2(.78),.16)+.03*(noise(p*4.+V)-.5); vec4 v=voro(p*1.5+V*2.7,1.); vec2 h=hash2(v.zw)-.5;
  float l=clamp(.5+h.x*.6+p.y*.3-p.x*.1,0.,1.); vec3 c=mix(vec3(.27,.25,.33),vec3(.66,.62,.66),l)*(.75+.5*fbm(p*6.));
  c=mix(c,vec3(.13,.11,.17),smoothstep(.09,.02,v.x)*(V<1.5?.95:.55));
  if(V<1.5) c+=vec3(.35,.9,.2)*smoothstep(.035,.0,v.x)*.6;
  float b=smoothstep(-.17,-.02,d); c=mix(c,mix(vec3(.12,.1,.16),vec3(.85,.82,.82),smoothstep(-.35,.35,p.y-p.x*.5)),b*.65);
  if(V>1.5){ float s=box(p,vec2(.5),.1); c=mix(c,c*1.35+.05,smoothstep(.02,-.02,s)); c=mix(c,vec3(.13,.11,.17),smoothstep(.04,.01,abs(s))*.8); }
  if(V>2.5){ float m=min(abs(p.x+p.y),abs(p.x-p.y)); float bar=smoothstep(.11,.08,m)*step(d,-.03); vec3 g=mix(vec3(.6,.36,.08),vec3(1.,.8,.35),.5+.5*p.y); c=mix(c,vec3(.2,.1,.05),smoothstep(.15,.1,m)*step(d,-.03)*.7); c=mix(c,g,bar); c=mix(c,vec3(1.,.9,.55),smoothstep(.17,.14,length(p))); }
  o=over(pm(c,smoothstep(.025,-.02,d)),vec4(0,0,0,smoothstep(.16,-.1,box(p+vec2(0,.09),vec2(.78),.16))*.45)); }`,ee=l+`
void main(){ float d=box(p,vec2(.86),.2)+.07*(noise(p*3.+T*.5)-.5); vec2 q=p*1.7+vec2(T*.13,-T*.1);
  float f=fbm(q+fbm(q*1.3-T*.25)*1.4); vec4 v=voro(p*1.5+f*.5,T*.35);
  float crust=smoothstep(.07,.3,v.x+f*.12); if(V<1.5) crust=max(crust,.55);
  vec3 c=mix(fireRamp(.45+f*.75),vec3(.2,.05,.06)+.14*f,crust*.9);
  if(V<1.5) c=mix(c,vec3(.32,.3,.36)*(.6+f),.55);
  c=mix(c,vec3(1.,.55,.1),smoothstep(-.14,-.02,d)*.7);
  o=over(pm(c,smoothstep(.03,-.02,d)),vec4(vec3(.9,.25,.02)*smoothstep(.2,-.1,d)*.55,smoothstep(.2,-.1,d)*.25)); }`,te=l+`
void main(){ float d=length(p*vec2(1.,1.06))-.76; float a=atan(p.y,p.x); d+=.07*sin(a*6.+T*1.2);
  float f=fbm(p*2.1+vec2(T*.35,T*.12)); float g=fbm(p*3.6-vec2(T*.3,0.)+f);
  float al=smoothstep(.08,-.16,d)*(.42+.62*smoothstep(.3,.75,f*.6+g*.5)); al*=mix(.62,1.,smoothstep(.1,.65,length(p)));
  vec3 c=mix(vec3(.42,.36,.58),vec3(.96,.94,1.),smoothstep(.25,.7,g)); c=mix(c,vec3(.3,.22,.48),smoothstep(-.1,.02,d)*.5);
  vec4 r=pm(c,clamp(al,0.,.95)); float m=min(abs(p.x+p.y),abs(p.x-p.y)); float ch=smoothstep(.08,.05,m)*step(length(p),.86)*(.55+.45*step(.35,fract(length(p)*6.)));
  o=over(pm(mix(vec3(.45,.36,.7),vec3(.95,.92,1.),.5+.5*p.y),ch*.85),r); }`,m=l+`
void main(){ float d=box(p,vec2(.93),.12); float r=length(p),a=atan(p.y,p.x); float pu=.75+.25*sin(T*2.2);
  vec3 b=V>1.5?vec3(.86,.5,.1):vec3(.62,.42,.2); vec3 c=b*(.78+.3*fbm(p*5.+V));
  c=mix(c,b*1.6,smoothstep(-.12,-.02,d)*.8);
  float g=smoothstep(.04,.01,abs(r-.7)); g=max(g,smoothstep(.04,.01,abs(max(abs(p.x)*.866-p.y*.5,p.y)-.32)));
  g=max(g,smoothstep(.05,.02,abs(r-.58))*step(.5,fract(a/6.2832*12.))); if(V>1.5) g=max(g,smoothstep(.04,.01,abs(max(abs(p.x)*.866+p.y*.5,-p.y)-.32)));
  c+=vec3(1.,.8,.3)*g*pu*.8; o=pm(c,smoothstep(.02,-.02,d)*.92); }`,ne=Object.fromEntries(Object.entries({fire:n,water:r,earth:s,air:c,prism:u,relic:d,ice:f,stone:p,lava:ee,fog:te,rune:m}).map(([e,t])=>[e,o+i+t])),re=o+i+`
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
void main(){ vec2 u=(p*.5+.5)*vec2(asp,1.); vec3 c=W(A,u); if(M>.001) c=mix(c,W(B,u),M); o=vec4(c,0.); }`,h=e=>o+i+`
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec2 E; const float HH=1.5;
void main(){ vec2 q=vec2(mix(-E.x-1.,E.y+1.,p.x*.5+.5),p.y*HH); float ax=abs(q.x); float mx=max(E.x,E.y)+1.;
  float head=pow(min(t*2.1,1.),.8)*(mx+1.5); float reach=smoothstep(head,head-1.2,ax);
  float env=reach*(1.-smoothstep(.5,1.,t+ax*.02)); env*=smoothstep(q.x<0.?E.x+1.:E.y+1.,(q.x<0.?E.x:E.y)+.35,ax);
  float tip=exp(-pow((ax-head+.7)*1.6,2.))*step(t,.55);
  ${e} }`,ie={0:h(`float n=fbm(vec2(ax*1.3-T*11.,q.y*2.2+seed)); float n2=fbm(vec2(ax*3.-T*17.,q.y*4.-seed));
    float w=(.34+.5*n+.35*tip)*(1.-.45*smoothstep(.4,1.,t)); float y=abs(q.y+.25*(n2-.5))/w; float h=(1.25-y)*(.75+.7*n2)+tip*.5;
    float a=smoothstep(.0,.35,h)*env; vec3 c=fireRamp(h*1.05); o=vec4(c*a*1.15,a*.9);`),1:h(`float w=.46+.32*tip+.1*sin(ax*3.-T*9.); float up=q.y+.16*sin(ax*2.4-T*10.+seed)+.1*sin(ax*5.-T*15.); float y=abs(up)/w;
    float f=fbm(vec2(ax*2.-T*10.,q.y*5.+seed)); vec4 v=voro(vec2(ax*2.2-T*7.,q.y*3.),T*3.); float a=smoothstep(1.08,.86,y+.25*(f-.5))*env;
    vec3 c=mix(vec3(.55,.95,1.),vec3(.02,.35,.95),smoothstep(.0,.9,y)); c+=vec3(.8,1.,1.)*smoothstep(.18,.0,v.x)*.6; float foam=smoothstep(.7,1.,y+.4*(f-.4)); c=mix(c,vec3(1),max(foam,tip*.7)); o=vec4(c*a,a*.92);`),2:h(`o=vec4(0); float cr=abs(q.y-.16*sin(q.x*3.+seed)-.12*(noise(vec2(q.x*5.,seed))-.5)*2.); float cw=.16*env*(1.-.4*t);
    vec4 g=pm(vec3(.1,.04,.02),smoothstep(cw+.1,cw+.04,cr)*env); g=over(vec4(vec3(.55,1.,.25)*1.3,.6)*smoothstep(cw,cw*.3,cr)*env,g);
    for(int L=0;L<3;L++){ float k=float(L); float fx=q.x*1.7+k*.33+seed; float id=floor(fx); vec2 h=hash2(vec2(id,k+seed)); float cx=fract(fx)-.5-(h.x-.5)*.25;
      float ix=abs((id+.5-k*.33-seed)/1.7); float a0=smoothstep(ix/(mx+1.5)*.45,ix/(mx+1.5)*.45+.1,t)*(1.-smoothstep(.62,.95,t)); float H=(.55+.75*h.y)*a0; float base=-.42+.12*k; float yy=(q.y-base)/max(H,.01);
      cx+=(h.x-.5)*.35*yy; float m=smoothstep(.02,-.02,abs(cx)-.36*(1.-yy))*step(0.,yy)*step(yy,1.)*step(.02,H)*step(ix,mx-.6);
      vec3 c=cx<0.02?vec3(.8,.6,.36):vec3(.38,.23,.14); c*=.75+.45*noise(q*9.); c=mix(c,vec3(.45,.95,.25),smoothstep(.55,1.,yy)*.9); c=mix(c,vec3(.12,.06,.03),smoothstep(.1,.0,.36*(1.-yy)-abs(cx))*.5); g=over(pm(c,m),g); }
    o=g+vec4(vec3(.75,.55,.3)*.5,.3)*tip*env*fbm(q*3.-T);`),3:h(`float g=0.; for(int i=0;i<6;i++){ float k=float(i); float amp=.2+.13*k; float y=amp*sin(ax*(2.6-.2*k)-T*(15.+k)+k*1.9+seed); float d=abs(q.y-y); float seg=smoothstep(.2,.7,noise(vec2(ax*.8-T*7.,k*7.))); g+=.034/(d+.018)*seg; }
    float m=fbm(vec2(ax*1.4-T*9.,q.y*2.+seed)); float body=smoothstep(1.,.1,abs(q.y)/.95)*m; vec3 c=mix(vec3(.62,.5,1.),vec3(1),clamp(g*.4,0.,1.)); float a=clamp(g*.5+body*.55+tip*.5,0.,1.)*env; a*=smoothstep(1.4,.9,abs(q.y)); o=vec4(c*a*1.05,a*.75);`)},ae=e=>o+i+`
in vec2 p; out vec4 o; uniform float T,t,seed; void main(){ float r=length(p),a=atan(p.y,p.x); float R=.86*pow(min(t*1.9,1.),.42); float fade=1.-smoothstep(.45,1.,t); o=vec4(0);
  ${e} o*=smoothstep(1.,.92,r); }`,oe={0:ae(`float n=fbm(vec2(a*2.+seed,r*3.-T*3.))*.6+fbm(p*4.+seed-vec2(0,T*2.))*.6; float d=r/max(R,.01)+ (n-.6)*.75; float h=(1.15-d)*(1.6-t*1.1); float al=smoothstep(.0,.25,1.05-d)*fade;
    vec3 c=fireRamp(h*1.25); c=mix(c,vec3(.16,.07,.09),smoothstep(.35,.9,t)*smoothstep(.3,.8,d)); o=vec4(c*al*1.15,al); float ring=smoothstep(.07,.0,abs(r-R*1.08))*fade; o+=vec4(1.,.7,.3,.5)*ring*.8;`),1:ae(`float f=noise(vec2(a*5.+seed,seed))*.55+noise(vec2(a*12.,seed+3.))*.3; float out1=R*(.68+f*.42); float in1=R*(.15+.72*t); float m=smoothstep(.03,-.02,r-out1)*smoothstep(-.03,.03,r-in1); float k=(r-in1)/max(out1-in1,.01);
    vec4 v=voro(p*6.+seed,T*4.); vec3 c=mix(vec3(.02,.4,1.),vec3(.45,.92,1.),k); c+=smoothstep(.16,.0,v.x)*.5; c=mix(c,vec3(1),smoothstep(.72,.95,k)); o=vec4(c,.93)*m*fade; float r2=abs(r-R*.97*min(1.,t*1.4)); o+=vec4(.6,.95,1.,.5)*smoothstep(.035,.0,r2)*fade*.7; o+=vec4(.6,.9,1.,1.)*exp(-r*7.)*(1.-smoothstep(.0,.35,t));`),2:ae(`for(int L=0;L<2;L++){ float k=float(L); float nn=12.-k*3.; float sa=a/6.2832*nn+seed+k*.5; float id=mod(floor(sa),nn); float h=hash(vec2(id,seed+k)); float cx=(fract(sa)-.5)*6.2832/nn*r; float len=R*(.68+.38*h)*(1.-k*.28)*(1.-smoothstep(.7,1.,t)); float yy=r/max(len,.01);
      float w=.13*(1.-yy)*(.5+yy*1.6); float m=smoothstep(.012,-.012,abs(cx)-w)*step(yy,1.); vec3 c=cx<0.?vec3(.68,.47,.3):vec3(.34,.2,.13); c*=.75+.45*noise(p*14.); c=mix(c,vec3(.45,.9,.25),smoothstep(.86,1.,yy)); c=mix(c,vec3(.1,.05,.02),smoothstep(.025,.0,w-abs(cx))*.6); o=over(pm(c,m),o); }
    vec4 v=voro(p*3.+seed,1.); o+=vec4(.5,1.,.2,.7)*smoothstep(.08,.0,v.x)*smoothstep(R,R-.3,r)*fade*(1.-o.a); float du=fbm(p*4.+seed)*smoothstep(.22,.0,abs(r-R))*fade; o=over(o,pm(vec3(.7,.55,.36),du*.8));`),3:ae(`float s=a*3.-6.*log(r+.04)-T*14.; float arm=pow(.5+.5*sin(s),2.); float arm2=pow(.5+.5*sin(a*2.-9.*log(r+.05)-T*20.+1.),5.); float m=smoothstep(R,R*.75,r)*smoothstep(.02,.18,r)*fade; float f=fbm(p*5.+T);
    vec3 c=mix(vec3(.55,.42,1.),vec3(1),arm*.7+arm2); float al=clamp(arm*.75*(.5+f)+arm2*.8,0.,1.)*m; o=vec4(c*al,al*.8); o+=vec4(.85,.8,1.,.6)*smoothstep(.05,.0,abs(r-R*1.02))*fade*.8;`),4:ae(`float s=a+5.*r-T*5.; float k=fract(s/6.2832)*4.; int i=int(k); int j=(i+1)%4; int e0=i==0?0:i==1?2:i==2?1:3, e1=j==0?0:j==1?2:j==2?1:3; vec3 c=mix(elCol(e0),elCol(e1),smoothstep(.6,1.,fract(k)));
    float f=fbm(vec2(a*3.,r*6.-T*6.)); float m=smoothstep(R,R*.7,r+(f-.5)*.3)*fade; c=mix(c,vec3(1.,.97,.85),smoothstep(.5,.0,r/max(R,.01))+.35*step(.7,f)); o=vec4(c*m*1.1,m*.9); o+=vec4(1.,.95,.8,.8)*smoothstep(.05,.0,abs(r-R*1.02))*fade;`)},se=o+i+`
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec2 E; uniform vec3 C; // E.x: comprimento/altura
void main(){ float x=(p.x*.5+.5)*E.x; float pin=smoothstep(0.,.12,p.x*.5+.5)*smoothstep(1.,.9,p.x*.5+.5); float k=floor(T*24.);
  float g=0.; for(int i=0;i<2;i++){ float s=seed+float(i)*7.+k; float y=((noise(vec2(x*1.4,s))-.5)*1.1+(noise(vec2(x*4.,s))-.5)*.45)*pin; g+=(i==0?.055:.022)/(abs(p.y-y)+.02); }
  float head=smoothstep(t*5.,t*5.-.2,p.x*.5+.5); float f=head*(1.-smoothstep(.55,1.,t))*smoothstep(1.,.5,abs(p.y)); g=min(g,2.6)*f; vec3 c=C*g*.75+vec3(1)*smoothstep(1.,2.4,g); float a=clamp(g*.5,0.,1.); o=vec4(c,a); }`,ce=o+`
in vec2 a; in vec4 i0; in vec4 i1; in vec4 i2; in vec2 i3; uniform vec4 P; // P: escala, deslocamento
out vec2 uv; out vec4 c; out float fl;
void main(){ vec2 q=(a-.5)*i0.zw; float s=sin(i3.x),k=cos(i3.x); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k)+i0.xy; gl_Position=vec4(q*P.xy+P.zw,0,1);
  uv=mix(i1.xy,i1.zw,a); c=i2; fl=i3.y; }`,le=o+`in vec2 uv; in vec4 c; in float fl; out vec4 o; uniform sampler2D X; void main(){ vec4 t=texture(X,uv); t.rgb=mix(t.rgb,vec3(t.a),fl); o=t*c; }`,ue=o+`in vec2 p; out vec4 o; uniform sampler2D X; void main(){ o=vec4(texture(X,p*.5+.5).rgb,0.); }`,de=o+`in vec2 p; out vec4 o; uniform sampler2D X; uniform vec2 px; void main(){ vec2 u=p*.5+.5; vec4 s=vec4(0); for(int i=0;i<4;i++){ vec4 t=texture(X,u+px*vec2(i%2==0?-1.:1.,i<2?-1.:1.)); s+=vec4(t.rgb*clamp(t.a,0.,1.),1.); } o=s*.25; }`,et=o+`in vec2 p; out vec4 o; uniform sampler2D X; uniform vec2 px; void main(){ vec2 u=p*.5+.5; vec3 s=texture(X,u).rgb*.227; s+=(texture(X,u+px*1.385).rgb+texture(X,u-px*1.385).rgb)*.316; s+=(texture(X,u+px*3.231).rgb+texture(X,u-px*3.231).rgb)*.0703; o=vec4(s,1); }`,tt=o+`in vec2 p; out vec4 o; uniform sampler2D X,B1,B2; uniform vec2 res; uniform vec4 W[8]; uniform vec4 F; uniform float dim,chroma;
void main(){ vec2 u=p*.5+.5, px=u*res, off=vec2(0); for(int i=0;i<8;i++){ if(W[i].w<=0.) continue; vec2 d=px-W[i].xy; float l=length(d)+.01; float k=(l-W[i].z)/(W[i].z*.18+14.); off-=d/l*exp(-k*k)*W[i].w; }
  vec2 v=u+off/res; float ch=chroma+length(off)*.12; vec2 cd=(u-.5)*ch*2./res.y+off*.25/res; vec3 c=vec3(texture(X,v+cd).r,texture(X,v).g,texture(X,v-cd).b);
  vec3 b=texture(B1,v).rgb*.55+texture(B2,v).rgb*.55; c+=b*(1.-clamp(c,0.,1.)*.75); c=mix(c,F.rgb,F.a); vec2 q=u-.5; c*=1.-dot(q,q)*.42; c*=1.-dim; o=vec4(c,1); }`,g=160,_=8,v=128,nt=14,y={};[`fire`,`water`,`earth`,`air`].forEach((e,t)=>{for(let n=0;n<3;n++)y[`${t}_${n}`]=[e,0,n*.37,!0];y[`${t}h`]=[e,1,.2,!0],y[`${t}v`]=[e,2,.5,!0],y[`${t}b`]=[e,3,.7,!0]}),Object.assign(y,{prism:[`prism`,0,0,!0],relic:[`relic`,0,0,!0],fog:[`fog`,0,0,!0],lava1:[`lava`,0,1,!0],lava2:[`lava`,0,2,!0],rune1:[`rune`,0,1,!0],rune2:[`rune`,0,2,!0],ice1:[`ice`,0,1,!1],ice2:[`ice`,0,2,!1],ice3:[`ice`,0,3,!1],stone1:[`stone`,0,1,!1],stone2:[`stone`,0,2,!1],stone3:[`stone`,0,3,!1]});var rt=Object.keys(y),it=Math.ceil(rt.length/_),at=class{constructor(e,t){let n=this.gl=e.gl;this.max=t,this.n=0,this.data=new Float32Array(t*nt),this.vao=n.createVertexArray(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,e.quad),n.enableVertexAttribArray(0),n.vertexAttribPointer(0,2,n.FLOAT,!1,0,0),this.buf=n.createBuffer(),n.bindBuffer(n.ARRAY_BUFFER,this.buf),n.bufferData(n.ARRAY_BUFFER,this.data.byteLength,n.DYNAMIC_DRAW);let r=0;[4,4,4,2].forEach((e,t)=>{n.enableVertexAttribArray(t+1),n.vertexAttribPointer(t+1,e,n.FLOAT,!1,56,r*4),n.vertexAttribDivisor(t+1,1),r+=e}),n.bindVertexArray(null)}add(e,t,n,r,i,a,o,s,c,l=0,u=0){if(this.n>=this.max)return;let d=this.data,f=this.n++*nt;d[f++]=e,d[f++]=t,d[f++]=n,d[f++]=r,d[f++]=i[0],d[f++]=i[1],d[f++]=i[2],d[f++]=i[3],d[f++]=a,d[f++]=o,d[f++]=s,d[f++]=c,d[f++]=l,d[f++]=u}flush(){if(!this.n)return;let e=this.gl;e.bindVertexArray(this.vao),e.bindBuffer(e.ARRAY_BUFFER,this.buf),e.bufferSubData(e.ARRAY_BUFFER,0,this.data,0,this.n*nt),e.drawArraysInstanced(e.TRIANGLE_STRIP,0,4,this.n),this.n=0}},ot=class{constructor(e){if(this.canvas=e,!(this.gl=e.getContext(`webgl2`,{alpha:!1,antialias:!1,powerPreference:`high-performance`})))throw Error(`WebGL2 indisponível`);this.quality=1,this.time=0,this.frame=0,this.shakeX=0,this.shakeY=0,this.waves=[],this.fx=[],this.flash=[1,1,1,0],this.dim=0,this.chroma=0,this.bg={a:0,b:0,m:0,scroll:0},this.init()}init(){let e=this.gl;this.quad=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,this.quad),e.bufferData(e.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),e.STATIC_DRAW),this.qvao=e.createVertexArray(),e.bindVertexArray(this.qvao),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.bindVertexArray(null);let t=[],n=(e,n=a)=>{let r=this.compile(n,e);return t.push(r),r},r=e=>Object.fromEntries(Object.entries(e).map(([e,t])=>[e,n(t)]));this.tileP=r(ne),this.beamP=r(ie),this.burstP=r(oe),this.boltP=n(se),this.bgP=n(re),this.copyP=n(ue),this.brightP=n(de),this.blurP=n(et),this.postP=n(tt),this.batchP=n(le,ce),t.forEach(e=>this.link(e)),this.sprites=new at(this,900),this.partA=new at(this,2600),this.partG=new at(this,2600),this.atlas=this.target(1280,g*it),this.uv={};let i=1/g;rt.forEach((e,t)=>{let n=t%_,r=Math.floor(t/_);this.uv[e]=[(n+i)/_,(r+1-i)/it,(n+1-i)/_,(r+i)/it]}),this.partTex=this.texFromCanvas(function(){let e=document.createElement(`canvas`);e.width=e.height=512;let t=e.getContext(`2d`),n=(e,n)=>{t.save(),t.beginPath(),t.rect(e%4*v,(e>>2)*v,v,v),t.clip(),t.translate((e%4+.5)*v,((e>>2)+.5)*v),t.scale(v/2,v/2),n(),t.restore()},r=(e,n)=>{let r=t.createRadialGradient(0,0,0,0,0,e);return n.forEach(([e,t])=>r.addColorStop(e,`rgba(255,255,255,${t})`)),r},i=(e,n)=>{t.beginPath(),e.forEach(([e,n],r)=>r?t.lineTo(e,n):t.moveTo(e,n)),t.closePath(),t.fillStyle=n,t.fill()},a=(e,n)=>{t.fillStyle=r(e,n),t.fillRect(-1,-1,2,2)};return n(0,()=>a(1,[[0,1],[.25,.55],[.6,.12],[1,0]])),n(1,()=>{t.scale(.16,.95),a(1,[[0,1],[.4,.8],[1,0]])}),n(2,()=>{for(let e=0;e<9;e++){let n=e*2.4,r=.32*Math.sqrt(e/9);t.save(),t.translate(Math.cos(n)*r,Math.sin(n)*r),t.scale(.55,.55),a(1,[[0,.5],[.5,.25],[1,0]]),t.restore()}}),n(3,()=>{t.beginPath(),t.moveTo(0,-.85),t.bezierCurveTo(.12,-.3,.5,0,.5,.35),t.arc(0,.35,.5,0,Math.PI),t.bezierCurveTo(-.5,0,-.12,-.3,0,-.85),t.fillStyle=`rgba(255,255,255,.8)`,t.fill(),t.beginPath(),t.ellipse(-.18,.3,.1,.2,.3,0,7),t.fillStyle=`#fff`,t.fill()}),n(4,()=>{t.lineWidth=.07,t.strokeStyle=`rgba(255,255,255,.9)`,t.beginPath(),t.arc(0,0,.75,0,7),t.stroke(),t.fillStyle=`rgba(255,255,255,.16)`,t.fill(),t.beginPath(),t.ellipse(-.35,-.35,.2,.11,-.8,0,7),t.fillStyle=`#fff`,t.fill()}),n(5,()=>{i([[-.6,-.3],[.1,-.75],[.7,-.1],[.3,.7],[-.5,.45]],`#999`),i([[-.6,-.3],[.1,-.75],[.7,-.1],[0,0]],`#fff`),i([[0,0],[.7,-.1],[.3,.7]],`#666`)}),n(6,()=>{i([[0,-.85],[.4,.2],[0,.8],[-.4,.1]],`#fff`),i([[0,-.85],[.4,.2],[0,.8]],`#888`)}),n(7,()=>{t.beginPath(),t.moveTo(0,-.85),t.quadraticCurveTo(.65,-.1,0,.85),t.quadraticCurveTo(-.65,-.1,0,-.85),t.fillStyle=`#fff`,t.fill(),t.strokeStyle=`rgba(0,0,0,.3)`,t.lineWidth=.05,t.beginPath(),t.moveTo(0,-.8),t.lineTo(0,.8),t.stroke()}),n(8,()=>{for(let e=0;e<26;e++){let n=-2.4+e*.13;t.save(),t.translate(Math.cos(n)*.62,Math.sin(n)*.62),t.scale(.02+.15*Math.sin(e/25*Math.PI),.02+.15*Math.sin(e/25*Math.PI)),a(1,[[0,.8],[1,0]]),t.restore()}}),n(9,()=>{t.fillStyle=r(1,[[0,0],[.7,0],[.86,.9],[.9,1],[1,0]]),t.fillRect(-1,-1,2,2)}),n(10,()=>{for(let e=0;e<14;e++){let n=e*2.4,r=.45*Math.sqrt(e/14);t.save(),t.translate(Math.cos(n)*r,Math.sin(n)*r),t.scale(.5,.5),a(1,[[0,.28],[.6,.14],[1,0]]),t.restore()}}),n(11,()=>{t.save(),t.scale(.09,.95),a(1,[[0,1],[1,0]]),t.restore(),t.save(),t.scale(.95,.09),a(1,[[0,1],[1,0]]),t.restore(),t.scale(.4,.4),a(1,[[0,.9],[1,0]])}),n(12,()=>{t.rotate(.5),t.beginPath(),t.moveTo(0,-.85),t.quadraticCurveTo(.42,-.3,.12,.6),t.lineTo(0,.9),t.quadraticCurveTo(-.38,0,0,-.85),t.fillStyle=`rgba(255,255,255,.9)`,t.fill()}),n(13,()=>{t.fillStyle=`#fff`,t.fillRect(-.5,-.32,1,.64)}),n(14,()=>{t.beginPath(),t.arc(0,0,.5,0,7),t.fillStyle=`#fff`,t.fill()}),n(15,()=>{i([[-.3,-.75],[.35,-.5],[.5,.4],[-.1,.8],[-.5,.1]],`rgba(255,255,255,.75)`),i([[-.3,-.75],[.35,-.5],[0,.1]],`#fff`)}),e}()),this.puv=Array.from({length:16},(e,t)=>{let n=t%4,r=t>>2;return[n/4,r/4,(n+1)/4,(r+1)/4]}),this.trayTex=null,this.drawTiles(0,!0)}compile(e,t){let n=this.gl,r=n.createProgram();return r.sh=[[n.VERTEX_SHADER,e],[n.FRAGMENT_SHADER,t]].map(([e,t])=>{let i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),n.attachShader(r,i),i}),[`a`,`i0`,`i1`,`i2`,`i3`].forEach((e,t)=>n.bindAttribLocation(r,t,e)),n.linkProgram(r),r}link(e){let t=this.gl;if(!t.getProgramParameter(e,t.LINK_STATUS))throw Error(e.sh.map(e=>t.getShaderInfoLog(e)).join(`
`)+t.getProgramInfoLog(e));e.u={};for(let n=0;n<t.getProgramParameter(e,t.ACTIVE_UNIFORMS);n++){let r=t.getActiveUniform(e,n).name;e.u[r]=t.getUniformLocation(e,r)}}tex(e,t){let n=this.gl,r=n.createTexture();n.bindTexture(n.TEXTURE_2D,r),e&&n.texImage2D(n.TEXTURE_2D,0,n.RGBA8,e,t,0,n.RGBA,n.UNSIGNED_BYTE,null);for(let[e,t]of[[n.TEXTURE_MIN_FILTER,n.LINEAR],[n.TEXTURE_MAG_FILTER,n.LINEAR],[n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE],[n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE]])n.texParameteri(n.TEXTURE_2D,e,t);return r}target(e,t){let n=this.gl;e=Math.max(1,Math.round(e)),t=Math.max(1,Math.round(t));let r=this.tex(e,t),i=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,i),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,r,0),{tex:r,fb:i,w:e,h:t}}free(e){e&&(this.gl.deleteTexture(e.tex),this.gl.deleteFramebuffer(e.fb))}texFromCanvas(e){let t=this.gl,n=this.tex();return t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,t.RGBA,t.UNSIGNED_BYTE,e),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n}setTray(e,t,n,r,i){this.trayTex&&this.gl.deleteTexture(this.trayTex),this.trayTex=e?this.texFromCanvas(e):null,this.tray=[t,n,r,i]}resize(){let e=innerWidth,t=innerHeight,n=Math.min(devicePixelRatio||1,2)*this.quality;this.W=e,this.H=t,this.dpr=n;let r=Math.max(1,Math.round(e*n)),i=Math.max(1,Math.round(t*n));if(this.scene?.w===r&&this.scene?.h===i)return;this.canvas.width=r,this.canvas.height=i,[this.scene,this.bgT,this.b1,this.b1t,this.b2,this.b2t].forEach(e=>this.free(e)),this.scene=this.target(r,i);let a=Math.min(.75,640/Math.max(e,t));this.bgT=this.target(e*a,t*a),this.bgFresh=!1,this.b1=this.target(r/4,i/4),this.b1t=this.target(r/4,i/4),this.b2=this.target(r/12,i/12),this.b2t=this.target(r/12,i/12)}use(e){return this.gl.useProgram(e),e.u}bind(e,t=0){let n=this.gl;n.activeTexture(n.TEXTURE0+t),n.bindTexture(n.TEXTURE_2D,e)}to(e){let t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,e?e.fb:null),t.viewport(0,0,e?e.w:this.canvas.width,e?e.h:this.canvas.height)}full(e){let t=this.gl;t.uniform4f(e.R,-1,-1,1,1),t.bindVertexArray(this.qvao),t.drawArrays(t.TRIANGLE_STRIP,0,4)}drawTiles(e,t=!1){let n=this.gl;n.disable(n.BLEND),n.bindFramebuffer(n.FRAMEBUFFER,this.atlas.fb),n.bindVertexArray(this.qvao),rt.forEach((r,i)=>{let[a,o,s,c]=y[r];if(!t&&(!c||i%2!==e))return;let l=this.use(this.tileP[a]);n.viewport(i%_*g,Math.floor(i/_)*g,g,g),n.uniform4f(l.R,-1,-1,1,1),n.uniform1f(l.T,this.time%600),n.uniform1f(l.V,s),n.uniform1i(l.S,o),n.drawArrays(n.TRIANGLE_STRIP,0,4)})}icon(e){let t=this.gl,n=rt.indexOf(e),r=new Uint8ClampedArray(102400);t.bindFramebuffer(t.FRAMEBUFFER,this.atlas.fb),t.readPixels(n%_*g,Math.floor(n/_)*g,g,g,t.RGBA,t.UNSIGNED_BYTE,r);let i=document.createElement(`canvas`);i.width=i.height=g;let a=i.getContext(`2d`),o=a.createImageData(g,g);for(let e=0;e<g;e++)for(let t=0;t<g;t++){let n=((159-e)*g+t)*4,i=(e*g+t)*4,a=r[n+3];if(a)for(let e=0;e<3;e++)o.data[i+e]=r[n+e]*255/a;o.data[i+3]=a}return a.putImageData(o,0,0),i.toDataURL()}wave(e,t,n=26,r=620,i=.7){this.waves.length<8&&this.waves.push({x:e,y:t,s:n,v:r,t:0,dur:i})}addFx(e){this.fx.length<60&&this.fx.push({t:0,seed:Math.random()*50,...e})}drawFx(e){let t=this.gl,n=e.t/e.dur;if(n<0)return;let r=e.kind===`beam`?this.beamP[e.el]:e.kind===`burst`?this.burstP[e.el]:this.boltP,i=this.use(r);t.uniform1f(i.T,this.time%600),t.uniform1f(i.t,n),t.uniform1f(i.seed,e.seed),i.E&&t.uniform2f(i.E,e.e0,e.e1??0),i.C&&t.uniform3fv(i.C,e.color);let a=Math.cos(e.rot||0),o=Math.sin(e.rot||0),s=e.w/2,c=e.h/2,l=this.fxData??=new Float32Array(16),u=0;for(let[t,n]of[[0,0],[1,0],[0,1],[1,1]]){let r=(t*2-1)*s,i=(1-n*2)*c;l[u++]=(e.x+this.shakeX+r*a-i*o)/this.W,l[u++]=1-(e.y+this.shakeY+r*o+i*a)/this.H,l[u++]=t,l[u++]=n}this.fxVao||(this.fxVao=t.createVertexArray(),t.bindVertexArray(this.fxVao),this.fxBuf=t.createBuffer(),t.bindBuffer(t.ARRAY_BUFFER,this.fxBuf),t.bufferData(t.ARRAY_BUFFER,64,t.DYNAMIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,4,t.FLOAT,!1,0,0)),t.bindVertexArray(this.fxVao),t.bindBuffer(t.ARRAY_BUFFER,this.fxBuf),t.bufferSubData(t.ARRAY_BUFFER,0,l),t.uniform4f(i.R,9,0,0,0),t.drawArrays(t.TRIANGLE_STRIP,0,4)}render(e,t){let n=this.gl;if(this.time+=e,this.frame++,this.drawTiles(this.frame%2),this.frame%2||!this.bgFresh){this.to(this.bgT);let e=this.use(this.bgP),t=this.bg;n.uniform1f(e.T,this.time),n.uniform1i(e.A,t.a),n.uniform1i(e.B,t.b),n.uniform1f(e.M,t.m),n.uniform1f(e.asp,this.W/this.H),n.uniform1f(e.scroll,t.scroll),this.full(e),this.bgFresh=!0}this.to(this.scene),this.bind(this.bgT.tex),this.full(this.use(this.copyP)),n.enable(n.BLEND);let r=[2/this.W,-2/this.H,-1+2*this.shakeX/this.W,1-2*this.shakeY/this.H],i=(e,t,i)=>{if(!e.n)return;let a=this.use(this.batchP);n.uniform4f(a.P,...r),this.bind(t),i===`glow`?n.blendFuncSeparate(n.ONE,n.ONE,n.ONE,n.ONE):(n.blendColor(0,0,0,i===`sprite`?.1:0),n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.CONSTANT_ALPHA,n.ONE_MINUS_SRC_ALPHA)),e.flush()};if(this.trayTex){let[e,t,n,r]=this.tray;this.sprites.add(e+n/2,t+r/2,n,r,[0,0,1,1],1,1,1,1),i(this.sprites,this.trayTex,`flat`)}if(t(this.sprites,this.partA,this.partG,e=>i(this.sprites,this.atlas.tex,e||`sprite`)),i(this.sprites,this.atlas.tex,`sprite`),i(this.partA,this.partTex,`flat`),this.fx.length){n.blendColor(0,0,0,.3),n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.CONSTANT_ALPHA,n.ONE);for(let e of this.fx)this.drawFx(e)}i(this.partG,this.partTex,`glow`),n.disable(n.BLEND);let a=(e,t,r)=>{let i=this.use(this.blurP);this.to(t),this.bind(e.tex),n.uniform2f(i.px,1/e.w,0),this.full(i),this.to(r),this.bind(t.tex),n.uniform2f(i.px,0,1/t.h),this.full(i)},o=this.use(this.brightP);this.to(this.b1),this.bind(this.scene.tex),n.uniform2f(o.px,1/this.scene.w,1/this.scene.h),this.full(o),a(this.b1,this.b1t,this.b1),a(this.b1,this.b2t,this.b2),a(this.b2,this.b2t,this.b2),o=this.use(this.postP),this.to(null),this.bind(this.scene.tex,0),this.bind(this.b1.tex,1),this.bind(this.b2.tex,2),n.uniform1i(o.X,0),n.uniform1i(o.B1,1),n.uniform1i(o.B2,2);let s=this.waveData??=new Float32Array(32);s.fill(0),this.waves.forEach((e,t)=>{let n=1-e.t/e.dur;s.set([e.x*this.dpr,(this.H-e.y)*this.dpr,e.t*e.v*this.dpr,e.s*n*n*this.dpr],t*4)}),n.uniform4fv(o[`W[0]`],s),n.uniform2f(o.res,this.canvas.width,this.canvas.height),n.uniform4fv(o.F,this.flash),n.uniform1f(o.dim,this.dim),n.uniform1f(o.chroma,this.chroma*this.dpr),this.full(o),n.activeTexture(n.TEXTURE0);for(let t of this.fx)t.t+=e;this.fx=this.fx.filter(e=>e.t<e.dur);for(let t of this.waves)t.t+=e;this.waves=this.waves.filter(e=>e.t<e.dur),this.flash[3]*=Math.exp(-e*7),this.chroma*=Math.exp(-e*4)}},b={glow:0,spark:1,flame:2,drop:3,bubble:4,shard:5,shard2:6,leaf:7,wisp:8,ring:9,smoke:10,star:11,feather:12,paper:13,dot:14,ice:15},x=(e,t)=>e+Math.random()*(t-e),S=e=>e[Math.floor(Math.random()*e.length)],C=[[1,.42,.1],[.2,.65,1],[.45,.88,.28],[.84,.78,1],[1,.9,.6],[1,.8,.3]],w=[[[1,.9,.5],[1,.55,.1],[1,.25,.05]],[[.75,.96,1],[.25,.7,1],[.05,.4,1]],[[.6,.42,.26],[.45,.3,.2],[.4,.85,.25]],[[1,1,1],[.85,.8,1],[.66,.58,1]],[[1,.42,.1],[.2,.65,1],[.45,.88,.28],[.84,.78,1]]],st=2400,ct=class{constructor(e){this.r=e,this.p=[],this.density=1,this.shakeAmt=0,this.amb=0,this.calm=matchMedia(`(prefers-reduced-motion: reduce)`).matches}emit(e){this.p.length>=st||this.p.push({x:0,y:0,vx:0,vy:0,g:0,drag:1.5,t:0,life:.6,s0:10,s1:0,rot:0,vr:0,k:b.glow,c:[1,1,1],c1:null,a:1,glow:!1,swirl:0,align:!1,delay:0,fadeIn:0,...e})}many(e,t){e=Math.max(1,Math.round(e*this.density));for(let n=0;n<e;n++)this.emit(t(n,e))}shake(e){this.calm||(this.shakeAmt=Math.min(22,Math.max(this.shakeAmt,e)))}flash(e,t){this.r.flash=[...e,this.calm?t*.3:t]}ring(e,t,n,r,i,a=.45,o=.9){this.emit({x:e,y:t,k:b.ring,c:n,s0:r,s1:i,life:a,a:o,glow:!0,drag:0})}glow(e,t,n,r,i=.35,a=.9){this.emit({x:e,y:t,c:n,s0:r,s1:r*1.3,life:i,a,glow:!0,drag:0})}pop(e,t,n,r,i=1){let a=w[Math.min(e,4)];this.glow(t,n,C[Math.min(e,5)],r*1.5,.28,.32),e===0?(this.many(6*i,()=>({x:t+x(-.25,.25)*r,y:n+x(-.1,.3)*r,vx:x(-.8,.8)*r,vy:x(-3.4,-1)*r,drag:1.8,k:b.flame,c:[1,.75,.25],c1:[.9,.12,.02],s0:x(.5,.85)*r,s1:.08*r,life:x(.3,.6),glow:!0,a:.45})),this.many(7*i,()=>({x:t,y:n,vx:x(-3.5,3.5)*r,vy:x(-6,.5)*r,g:-1.5*r,drag:2,k:b.dot,c:S(a),c1:[1,.2,0],s0:x(.06,.13)*r,s1:0,life:x(.5,1.1),glow:!0,swirl:x(-3,3)})),this.many(+i,()=>({x:t,y:n,vy:-1.4*r,k:b.smoke,c:[.2,.12,.15],s0:.4*r,s1:1.1*r,life:.8,a:.35,delay:.12,vr:1}))):e===1?(this.many(10*i,()=>{let e=x(0,6.28),i=x(1.5,5)*r;return{x:t,y:n,vx:Math.cos(e)*i,vy:Math.sin(e)*i-2.5*r,g:15*r,drag:.7,k:b.drop,c:S(a),s0:x(.12,.28)*r,s1:.05*r,life:x(.45,.8),align:!0,a:.95}}),this.many(3*i,()=>({x:t+x(-.3,.3)*r,y:n,vx:x(-.6,.6)*r,vy:x(-2.4,-.8)*r,k:b.bubble,c:[.8,.97,1],s0:x(.12,.3)*r,s1:.34*r,life:x(.5,1.1),a:.8,drag:.8})),this.ring(t,n,[.45,.85,1],.4*r,1.7*r,.4,.7)):e===2?(this.many(8*i,e=>{let i=x(0,6.28),o=x(1.5,5)*r;return{x:t,y:n,vx:Math.cos(i)*o,vy:Math.sin(i)*o-3*r,g:19*r,drag:.4,k:e%2?b.shard:b.shard2,c:e%3==0?[.45,.85,.28]:S([a[0],a[1]]),s0:x(.16,.36)*r,s1:.1*r,life:x(.5,.85),rot:x(0,6),vr:x(-12,12)}}),this.many(3*i,()=>({x:t,y:n,vx:x(-2.4,2.4)*r,vy:x(-3,-1)*r,g:2.4*r,drag:2,k:b.leaf,c:S([[.45,.85,.2],[.7,.95,.3],[.25,.65,.2]]),s0:x(.18,.3)*r,s1:.12*r,life:x(.8,1.4),rot:x(0,6),vr:x(-5,5),swirl:x(-2,2)})),this.many(2*i,()=>({x:t+x(-.2,.2)*r,y:n+.2*r,vx:x(-1.2,1.2)*r,vy:-.4*r,k:b.smoke,c:[.62,.48,.32],s0:.5*r,s1:1.2*r,life:.6,a:.45}))):e===3?(this.many(7*i,(e,i)=>{let o=e/i*6.28,s=x(2,4.4)*r;return{x:t+Math.cos(o)*.2*r,y:n+Math.sin(o)*.2*r,vx:Math.cos(o)*s,vy:Math.sin(o)*s,drag:2,k:b.wisp,c:S(a),s0:x(.3,.6)*r,s1:.9*r,life:x(.35,.6),glow:!0,a:.6,rot:o,vr:9,swirl:7}}),this.many(2*i,()=>({x:t,y:n,vx:x(-2,2)*r,vy:x(-2.6,-.6)*r,g:1.2*r,drag:1.8,k:b.feather,c:[1,1,1],s0:x(.2,.32)*r,s1:.2*r,life:x(.8,1.4),rot:x(0,6),vr:x(-4,4),swirl:x(-3,3)})),this.many(4*i,()=>({x:t+x(-.4,.4)*r,y:n+x(-.4,.4)*r,vx:x(-1,1)*r,vy:x(-1,1)*r,k:b.star,c:[.95,.92,1],s0:x(.2,.45)*r,life:x(.3,.6),glow:!0}))):this.many(12,()=>{let e=x(0,6.28),i=x(2,7)*r;return{x:t,y:n,vx:Math.cos(e)*i,vy:Math.sin(e)*i,k:b.star,c:S(w[4]),s0:x(.3,.6)*r,life:x(.4,.9),glow:!0,drag:2.5}})}created(e,t,n,r){let i=C[e];this.ring(t,n,i,2.6*r,.5*r,.3),this.ring(t,n,i,.5*r,2.4*r,.5,.8),this.glow(t,n,i,2.2*r,.4,.5),this.many(10,(e,a)=>{let o=e/a*6.28;return{x:t,y:n,vx:Math.cos(o)*4.5*r,vy:Math.sin(o)*4.5*r,drag:4,k:b.star,c:i,s0:.45*r,life:.55,glow:!0}})}beam(e,t,n,r,i,a,o){let s=i===`v`?Math.PI/2:0,c=(a+o+2)*r,l=(o-a)/2*r,u=e===2?.95:.8;this.r.addFx({kind:`beam`,el:e,x:i===`h`?t+l:t,y:i===`v`?n+l:n,w:c,h:r*(e===2?2.7:3),rot:s,e0:a,e1:o,dur:u}),this.glow(t,n,C[e],3*r,.3,.45),this.shake(e===2?9:5),this.r.wave(t,n,7,900,.5);for(let s=-a;s<=o;s++)this.many(4,()=>{let a=t+(i===`h`?(s+x(-.5,.5))*r:x(-.25,.25)*r),o=n+(i===`v`?(s+x(-.5,.5))*r:x(-.25,.25)*r),c=Math.abs(s)*.035,l=Math.sign(s||x(-1,1))*x(1,5)*r,u=x(-2.2,2.2)*r,d=i===`h`?l:u,f=i===`v`?l:u;return e===0?{x:a,y:o,vx:d,vy:f-2*r,delay:c,k:Math.random()<.4?b.flame:b.spark,align:!0,c:[1,.8,.3],c1:[1,.15,0],s0:x(.2,.55)*r,life:x(.35,.9),glow:!0,a:.6,g:-3*r}:e===1?{x:a,y:o,vx:d,vy:f-2*r,delay:c,k:Math.random()<.7?b.drop:b.bubble,align:!0,c:S(w[1]),s0:x(.12,.34)*r,s1:.1*r,life:x(.4,.8),g:12*r}:e===2?{x:a,y:o,vx:d*.5,vy:f*.6-3*r,delay:c,k:S([b.shard,b.shard2,b.smoke]),c:S(w[2]),s0:x(.14,.4)*r,s1:.2*r,life:x(.4,.9),g:13*r,rot:x(0,6),vr:x(-9,9),a:.9}:{x:a,y:o,vx:d*1.6,vy:f,delay:c,k:S([b.wisp,b.spark,b.feather]),align:!0,c:S(w[3]),s0:x(.25,.6)*r,life:x(.35,.8),glow:!0,a:.4,swirl:x(-7,7)}})}bomb(e,t,n,r,i){this.r.addFx({kind:`burst`,el:e,x:t,y:n,w:(i*2+2.4)*r,h:(i*2+2.4)*r,dur:e===2?.95:.8,rot:0,e0:0}),this.r.wave(t,n,9+i*4,520+i*120,.6+i*.12),this.shake(7+i*4),this.glow(t,n,C[Math.min(e,5)],(i*2+2)*r,.3,.45),this.ring(t,n,C[Math.min(e,5)],r,(i*2+3.5)*r,.5);for(let a=0;a<2+i;a++)this.pop(e,t+x(-i,i)*.6*r,n+x(-i,i)*.6*r,r,1.2);this.r.chroma=Math.max(this.r.chroma,1+i)}bolt(e,t,n,r,i,a){let o=n-e,s=r-t,c=Math.hypot(o,s);if(c<1)return;let l=i*1.5;this.r.addFx({kind:`bolt`,x:(e+n)/2,y:(t+r)/2,w:c,h:l,rot:Math.atan2(s,o),e0:c/l*2,color:a,dur:.42}),this.glow(n,r,a,1.6*i,.35,.4)}nova(e,t,n,r){this.r.addFx({kind:`burst`,el:4,x:e,y:t,w:r*n*2.4,h:r*n*2.4,dur:1.5,rot:0,e0:0}),this.flash([1,1,1],.6),this.shake(18),this.r.chroma=5,[0,.15,.3].forEach(n=>setTimeout(()=>this.r.wave(e,t,24,620,1.1),n*1e3)),this.many(110,r=>{let i=x(0,6.28),a=x(4,17)*n;return{x:e,y:t,vx:Math.cos(i)*a,vy:Math.sin(i)*a,drag:1.7,k:r%2?b.spark:b.star,align:!0,c:w[4][r%4],s0:x(.4,1)*n,life:x(.8,1.6),glow:!0,swirl:2.5,delay:x(0,.3)}})}fusion(e,t,n,r,i){let a=[e,t].sort().join(``),o=3.2*i,s=(e,t,a=b.smoke,o={})=>this.many(t,()=>{let t=x(0,6.28),s=x(1,6)*i;return{x:n+x(-.5,.5)*i,y:r+x(-.5,.5)*i,vx:Math.cos(t)*s,vy:Math.sin(t)*s-i,drag:1.6,k:a,c:e,s0:.8*i,s1:2.6*i,life:x(.8,1.5),a:.4,vr:x(-1.5,1.5),rot:x(0,6),...o}});a===`01`?s([.94,.97,1],40):a===`02`?(s([.2,.1,.1],12),this.many(40,()=>({x:n,y:r,vx:x(-7,7)*i,vy:x(-13,-3)*i,g:19*i,drag:.3,k:b.shard,c:[1,.6,.1],c1:[.5,.05,0],s0:x(.2,.5)*i,s1:.1*i,life:x(.7,1.2),glow:!0,vr:8}))):a===`03`?this.many(70,e=>{let t=e*.4;return{x:n+Math.cos(t)*e*.03*i,y:r+Math.sin(t)*e*.03*i,vx:Math.cos(t)*6*i,vy:Math.sin(t)*6*i,drag:1,k:b.flame,c:[1,.7,.2],c1:[1,.1,0],s0:x(.5,1.1)*i,life:x(.6,1.1),glow:!0,swirl:7,delay:e*.004}}):a===`12`?this.many(60,()=>({x:n+x(-1,1)*o,y:r+x(-1,1)*o,vx:x(-2,2)*i,vy:x(-5,-1)*i,g:3*i,k:b.leaf,c:S([[.4,.9,.2],[.75,1,.35],[1,.6,.8]]),s0:.05*i,s1:x(.3,.55)*i,life:x(.8,1.6),rot:x(0,6),vr:x(-5,5),swirl:x(-3,3),delay:x(0,.2)})):a===`13`?(s([.85,.94,1],16),this.many(60,()=>({x:n,y:r,vx:x(-9,9)*i,vy:x(-9,9)*i,drag:1.6,k:S([b.ice,b.star]),c:[.8,.95,1],s0:x(.2,.5)*i,s1:.1*i,life:x(.7,1.4),rot:x(0,6),vr:5,swirl:4,glow:Math.random()<.5}))):a===`23`&&s([.86,.68,.4],46,b.smoke,{swirl:5,a:.5}),this.flash(C[e].map((e,n)=>(e+C[t][n])/2),.25)}blockerHit(e,t,n,r,i){let a=i?1.6:.8;e===`ice`?this.many(12*a,()=>({x:t+x(-.3,.3)*r,y:n+x(-.3,.3)*r,vx:x(-4,4)*r,vy:x(-5,1)*r,g:16*r,drag:.5,k:b.ice,c:S([[.7,.92,1],[1,1,1],[.45,.75,1]]),s0:x(.15,.42)*r,s1:.1*r,life:x(.45,.8),rot:x(0,6),vr:x(-10,10),a:.95})):e===`stone`?(this.many(12*a,()=>({x:t+x(-.3,.3)*r,y:n+x(-.3,.3)*r,vx:x(-4,4)*r,vy:x(-5,1)*r,g:20*r,drag:.4,k:b.shard,c:S([[.6,.57,.62],[.4,.37,.45]]),s0:x(.15,.45)*r,s1:.1*r,life:x(.45,.8),rot:x(0,6),vr:x(-10,10)})),this.many(3,()=>({x:t,y:n,vx:x(-1,1)*r,k:b.smoke,c:[.5,.47,.5],s0:.6*r,s1:1.5*r,life:.6,a:.4}))):e===`lava`?(this.many(8*a,()=>({x:t,y:n,vx:x(-3,3)*r,vy:x(-6,-1)*r,g:13*r,k:b.dot,c:[1,.7,.2],c1:[.7,.05,0],s0:x(.12,.3)*r,life:x(.5,.9),glow:!0})),this.many(6*a,()=>({x:t+x(-.3,.3)*r,y:n,vy:x(-2.4,-1)*r,vx:x(-.6,.6)*r,k:b.smoke,c:[.92,.93,.96],s0:.4*r,s1:1.3*r,life:x(.6,1.1),a:.45,vr:1}))):e===`fog`&&this.many(9*a,e=>{let i=e*.7;return{x:t,y:n,vx:Math.cos(i)*3*r,vy:Math.sin(i)*3*r,drag:2,k:b.smoke,c:[.85,.8,.96],s0:.7*r,s1:1.4*r,life:.7,a:.5,swirl:4}})}rune(e,t,n){this.many(8,()=>({x:e+x(-.45,.45)*n,y:t+x(-.45,.45)*n,vy:x(-2.6,-.8)*n,k:b.star,c:[1,.82,.35],s0:x(.2,.5)*n,life:x(.5,1),glow:!0,drag:.5})),this.glow(e,t,[1,.75,.3],1.8*n,.4,.7)}confetti(e,t){this.many(90,n=>({x:x(0,e),y:x(-.35,0)*t,vx:x(-40,40),vy:x(80,240),g:90,drag:.4,k:n%4?b.paper:b.leaf,c:w[4][n%4],s0:x(9,17),s1:9,life:x(2.4,4),rot:x(0,6),vr:x(-7,7),swirl:x(-1.5,1.5)}))}firework(e,t){let n=S(w[4]);this.glow(e,t,n,180,.4),this.many(34,(r,i)=>{let a=r/i*6.28,o=x(150,340);return{x:e,y:t,vx:Math.cos(a)*o,vy:Math.sin(a)*o,g:130,drag:1.6,k:b.spark,align:!0,c:n,c1:[1,1,1],s0:x(14,26),life:x(.7,1.3),glow:!0}})}ambient(e,t,n,r){for(this.amb+=t*7*this.density;this.amb>1;){this.amb--;let t=x(0,n),i={life:x(4,7),fadeIn:1,drag:0,swirl:0};e===0?this.emit(Math.random()<.4?{...i,x:t,y:-20,vx:x(-20,20),vy:x(25,50),k:b.leaf,c:S([[.6,.85,.3],[.9,.8,.3]]),s0:14,s1:12,rot:x(0,6),vr:x(-2,2),swirl:x(-.8,.8),a:.8}:{...i,x:t,y:x(.3,1)*r,vx:x(-15,15),vy:x(-22,-5),c:[1,.95,.5],s0:5,s1:13,glow:!0,a:.8,swirl:x(-1,1)}):e===1?this.emit({...i,x:t,y:r+20,vx:x(-8,8),vy:x(-90,-35),k:b.bubble,c:[.75,.95,1],s0:x(6,20),s1:x(10,24),a:.55,swirl:x(-.5,.5)}):e===2?this.emit(Math.random()<.5?{...i,x:-30,y:x(0,r),vx:x(70,170),vy:x(-14,14),k:b.feather,c:[1,1,1],s0:15,s1:13,rot:x(0,6),vr:x(-1.5,1.5),a:.7,swirl:x(-.4,.4)}:{...i,x:t,y:x(0,r),vx:30,k:b.star,c:[1,1,1],s0:12,s1:2,glow:!0,a:.7,life:2}):this.emit({...i,x:t,y:r+10,vx:x(-20,20),vy:x(-130,-45),k:b.dot,c:[1,.7,.25],c1:[1,.15,0],s0:x(2.5,6),s1:1,glow:!0,swirl:x(-1.6,1.6)})}}update(e){let t=[];for(let n of this.p){if(n.delay>0){n.delay-=e,t.push(n);continue}if(n.t+=e,n.t>=n.life)continue;let r=Math.exp(-n.drag*e);if(n.vx*=r,n.vy=n.vy*r+n.g*e,n.swirl){let t=n.swirl*e,r=Math.cos(t),i=Math.sin(t),a=n.vx*r-n.vy*i;n.vy=n.vx*i+n.vy*r,n.vx=a}n.x+=n.vx*e,n.y+=n.vy*e,n.rot+=n.vr*e,t.push(n)}this.p=t,this.shakeAmt*=Math.exp(-e*7),this.shakeAmt<.2&&(this.shakeAmt=0),this.r.shakeX=x(-1,1)*this.shakeAmt,this.r.shakeY=x(-1,1)*this.shakeAmt}draw(e,t){let n=this.r.puv;for(let r of this.p){if(r.delay>0)continue;let i=r.t/r.life,a=r.s0+(r.s1-r.s0)*i;if(a<=0)continue;let o=r.a*(r.k===b.ring?1-i:Math.min(1,(1-i)*2.2));r.fadeIn&&(o*=Math.min(1,r.t/r.fadeIn));let s=r.c,c=r.c1||s,l=(s[0]+(c[0]-s[0])*i)*o,u=(s[1]+(c[1]-s[1])*i)*o,d=(s[2]+(c[2]-s[2])*i)*o,f=r.align?Math.atan2(r.vy,r.vx)+(r.k===b.drop?-Math.PI/2:Math.PI/2):r.rot;(r.glow?t:e).add(r.x,r.y,a,a,n[r.k],l,u,d,o,f)}}},lt=[`fire`,`water`,`earth`,`air`],ut={ice:0,lava:1,stone:2,fog:3},dt=.035,en=1,T=e=>!!e&&e.type<=3,tn=class{constructor(e,t=Math.random){this.rng=t,this.h=e.map.length,this.w=e.map[0].length,this.moves=e.moves,this.score=0,this.chain=0,this.count={fire:0,water:0,earth:0,air:0,ice:0,stone:0,lava:0,fog:0,rune:0,relic:0},this.cells=[];let n={...this.count};for(let t of e.map)for(let e of t){let t={void:!1,piece:null,blocker:null,hp:0,fog:!1,rune:0};e===`#`?t.void=!0:`123`.includes(e)?(t.blocker=`ice`,t.hp=+e,n.ice++):`abc`.includes(e)?(t.blocker=`stone`,t.hp=`abc`.indexOf(e)+1,n.stone++):e===`l`?(t.blocker=`lava`,t.hp=2,n.lava++):((e===`f`||e===`F`)&&(t.fog=!0,n.fog++),(e===`r`||e===`F`)&&(t.rune=1),e===`R`&&(t.rune=2),t.rune&&n.rune++,e===`o`&&(t.piece=this.make(5),n.relic++)),this.cells.push(t)}this.goals=e.goals.map(([e,t])=>({k:e,n:t??n[e]})),this.fill()}make(e,t=null){return{id:en++,type:e,special:t}}randType(){return Math.floor(this.rng()*4)}idx(e,t){return e<0||t<0||e>=this.w||t>=this.h?-1:t*this.w+e}xy(e){return[e%this.w,Math.floor(e/this.w)]}neighbors(e){let[t,n]=this.xy(e);return[this.idx(t-1,n),this.idx(t+1,n),this.idx(t,n-1),this.idx(t,n+1)].filter(e=>e>=0)}typeAt(e,t){let n=this.idx(e,t),r=n<0?null:this.cells[n].piece;return T(r)?r.type:-1}movable(e){let t=this.cells[e];return!!t&&!!t.piece&&!t.fog}adjacent(e,t){return this.neighbors(e).includes(t)}goalLeft(e){return Math.max(0,e.k===`score`?e.n-this.score:e.n-this.count[e.k])}won(){return this.goals.every(e=>this.goalLeft(e)===0)}fill(){for(let e=0;e<200;e++){if(this.cells.forEach((e,t)=>{if(e.void||e.blocker||e.piece?.type===5)return;let[n,r]=this.xy(t),i=new Set,a;this.typeAt(n-1,r)===this.typeAt(n-2,r)&&i.add(this.typeAt(n-1,r)),this.typeAt(n,r-1)===this.typeAt(n,r-2)&&i.add(this.typeAt(n,r-1));do a=this.randType();while(i.has(a));e.piece=this.make(a)}),!this.findMatches().length&&this.possibleMoves(1).length)return;for(let e of this.cells)T(e.piece)&&(e.piece=null)}}findMatches(){let e=[],t=(t,n,r,i)=>{for(let a=0;a<t;a++){let t=0;for(let o=1;o<=n;o++){let s=r(a,t);if(!(o<n&&s>=0&&r(a,o)===s)){if(s>=0&&o-t>=3){let n=[];for(let e=t;e<o;e++)n.push(i===`h`?a*this.w+e:e*this.w+a);e.push({type:s,cells:n,dir:i})}t=o}}}};t(this.h,this.w,(e,t)=>this.typeAt(t,e),`h`),t(this.w,this.h,(e,t)=>this.typeAt(e,t),`v`);let n=[];for(let t of e){let e=n.filter(e=>t.cells.some(t=>e.cells.has(t))),r={type:t.type,cells:new Set(t.cells),h:0,v:0};r[t.dir]=t.cells.length;for(let t of e)t.cells.forEach(e=>r.cells.add(e)),r.h=Math.max(r.h,t.h),r.v=Math.max(r.v,t.v),n.splice(n.indexOf(t),1);n.push(r)}return n}swapRaw(e,t){let n=this.cells[e],r=this.cells[t];[n.piece,r.piece]=[r.piece,n.piece]}isCombo(e,t){let n=this.cells[e].piece,r=this.cells[t].piece;return n.type===5||r.type===5?!1:n.type===4||r.type===4||!!(n.special&&r.special)}validSwap(e,t){if(!this.movable(e)||!this.movable(t)||!this.adjacent(e,t))return!1;if(this.isCombo(e,t))return!0;if(this.cells[e].piece.type===this.cells[t].piece.type)return!1;this.swapRaw(e,t);let n=this.lineThrough(e)||this.lineThrough(t);return this.swapRaw(e,t),n}lineThrough(e){let[t,n]=this.xy(e),r=this.typeAt(t,n);if(r<0)return!1;let i=(e,i)=>{let a=0;for(;this.typeAt(t+e*(a+1),n+i*(a+1))===r;)a++;return a};return i(-1,0)+i(1,0)>=2||i(0,-1)+i(0,1)>=2}possibleMoves(e=1/0){let t=[];for(let n=0;n<this.cells.length&&t.length<e;n++){let[e,r]=this.xy(n);for(let i of[this.idx(e+1,r),this.idx(e,r+1)])i>=0&&this.validSwap(n,i)&&t.push([n,i])}return t}blast({groups:e=[],seeds:t=null,swap:n=null}){let r={k:`blast`,chain:this.chain,clears:[],fx:[],damage:[],runes:[],converts:[],created:[],popups:[]},i=[],a=new Set,o=new Set,s=Math.min(this.chain,8),c=(e,t,n,r)=>{e>=0&&i.push({i:e,t,el:n,src:r})},l=()=>{let e=0;for(let t=1;t<i.length;t++)i[t].t<i[e].t&&(e=t);return i.splice(e,1)[0]},u=(e,t,n)=>{this.cells[e].fog=!1,o.add(e),this.count.fog++,this.score+=100,r.damage.push({i:e,kind:`fog`,hp:0,t,el:n})},d=(e,t,n,i)=>{let s=e+`:`+i;if(a.has(s))return;a.add(s);let c=this.cells[e],l=c.blocker;c.hp=Math.max(0,c.hp-(ut[l]===n?2:1)),l===`lava`&&(this.lavaHit=!0),c.hp||(c.blocker=null,this.count[l]++,o.add(e)),this.score+=100,r.damage.push({i:e,kind:l,hp:c.hp,t,el:n,weak:ut[l]===n})},f=(e,t,n)=>{let i=this.cells[e],a=i.piece;i.piece=null,T(a)&&this.count[lt[a.type]]++;let o=20*(s+1);return this.score+=o,r.clears.push({i:e,piece:a,t,el:n}),i.rune&&(i.rune--,this.score+=100,i.rune||this.count.rune++,r.runes.push({i:e,left:i.rune,t})),a},p=(e,t,n,i)=>{let[a,o]=this.xy(e);r.fx.push({kind:`line`,dir:t,x:a,y:o,t:n,el:i});let s=t===`h`?this.w:this.h,l=t===`h`?a:o;for(let r=0;r<s;r++)c(t===`h`?this.idx(r,o):this.idx(a,r),n+Math.abs(r-l)*dt,i,`l${t}${e}@${n}`)},ee=(e,t,n,i,a)=>{let[o,s]=this.xy(e);r.fx.push({kind:`bomb`,x:o,y:s,r:t,t:n,el:i,el2:a});for(let r=-t;r<=t;r++)for(let a=-t;a<=t;a++)c(this.idx(o+a,s+r),n+.06+.04*Math.hypot(a,r),i,`b${e}@${n}`)},te=e=>this.cells.flatMap((t,n)=>t.piece?.type===e?[n]:[]),m=(e,t,n,i)=>{let[a,o]=this.xy(e),s=te(t).filter(t=>t!==e);s.sort((e,t)=>e-t),r.fx.push({kind:`prism`,x:a,y:o,t:n,el:t,targets:s,step:.035}),s.forEach((e,t)=>i(e,n+.15+t*.035))},ne=()=>{let e=[0,0,0,0];for(let t of this.cells)T(t.piece)&&e[t.piece.type]++;return e.indexOf(Math.max(...e))},re=(e,t,n)=>{if(t.special===`h`||t.special===`v`)p(e,t.special,n,t.type);else if(t.special===`b`)ee(e,1,n,t.type);else if(t.type===4){let t=ne();m(e,t,n,(n,r)=>c(n,r,t,`p`+e))}};if(t&&t.forEach(([e,t,n,r])=>c(e,t,n,r??`seed`)),n){let[e,t]=n,i=this.cells[e].piece,a=this.cells[t].piece,[o,s]=this.xy(t);if(r.combo=i.type<=3&&a.type<=3?[i.type,a.type]:[4,i.type===4?a.type:i.type],f(e,0,i.type),f(t,0,a.type),i.type===4&&a.type===4)r.fx.push({kind:`nova`,x:o,y:s,t:0}),this.cells.forEach((e,t)=>{let[n,r]=this.xy(t);c(t,.45+.07*Math.hypot(n-o,r-s),4,`nova`)});else if(i.type===4||a.type===4){let e=i.type===4?a:i;e.special?m(t,e.type,0,(t,n)=>{let i=this.cells[t].piece;if(!i.special){let a=e.special===`b`?`b`:this.rng()<.5?`h`:`v`;i.special=a,r.converts.push({i:t,id:i.id,special:a,t:n})}c(t,n+.7,e.type,`p`)}):m(t,e.type,0,(t,n)=>c(t,n,e.type,`p`))}else{let e=(i.special===`b`)+(a.special===`b`);if(e===2)ee(t,2,0,a.type,i.type);else if(e===1){r.fx.push({kind:`charge`,x:o,y:s,t:0,el:a.type,el2:i.type});for(let e=-1;e<=1;e++){let t=this.idx(o,s+e),n=this.idx(o+e,s);t>=0&&p(t,`h`,.2,e?i.type:a.type),n>=0&&p(n,`v`,.35,e?a.type:i.type)}}else p(t,`h`,.05,a.type),p(t,`v`,.05,i.type)}}let h=[];for(e.forEach((e,t)=>{let n=[...e.cells];for(let r of n)c(r,0,e.type,`g`+t);let i=null;if(Math.max(e.h,e.v)>=5?i=`p`:e.h&&e.v?i=`b`:Math.max(e.h,e.v)===4&&(i=this.lastDir??(this.rng()<.5?`h`:`v`)),i){let t=n.filter(e=>!this.cells[e].fog),r=t.find(e=>this.lastSwap?.includes(e))??t[Math.floor(t.length/2)];r!==void 0&&h.push({i:r,special:i,type:e.type,from:n})}let a=n.length*20*(s+1)+(i?200:0);i&&(this.score+=200);let o=n.reduce((e,t)=>{let[r,i]=this.xy(t);return[e[0]+r/n.length,e[1]+i/n.length]},[0,0]);r.popups.push({x:o[0],y:o[1],pts:a,el:e.type});let l=new Set(n.flatMap(e=>this.neighbors(e)).filter(t=>!e.cells.has(t)));for(let n of l)this.cells[n].blocker?d(n,.05,e.type,`g`+t):this.cells[n].fog&&e.type===3&&u(n,.05,e.type)});i.length;){let{i:e,t,el:n,src:r}=l(),i=this.cells[e];if(i.void)continue;if(i.blocker){d(e,t,n,r);continue}if(i.fog){u(e,t,n);continue}if(o.has(e)||!i.piece||i.piece.type===5)continue;let a=f(e,t,n);(a.special||a.type===4)&&re(e,a,t)}for(let{i:e,special:t,type:n,from:i}of h){if(this.cells[e].piece||this.cells[e].blocker)continue;let a=t===`p`?this.make(4):this.make(n,t);this.cells[e].piece=a,r.created.push({i:e,piece:a,from:i,el:n})}return this.lastDir=null,this.lastSwap=null,r}settle(){let e=new Map,t=[],n=(t,n,r,i,a)=>{e.has(t.id)||e.set(t.id,{piece:t,path:[[a[0],a[1],i]]});let o=e.get(t.id).path,s=o[o.length-1];s[2]<i&&o.push([s[0],s[1],i]),o.push([n,r,i+1])},r=(e,t)=>{let n=!1;for(let r=t-1;r>=0;r--){let t=this.cells[r*this.w+e];if(!t.void){if(t.blocker||t.fog)return`dry`;if(t.piece)return n?`wait`:r*this.w+e;n=!0}}return n?`wait`:`spawn`},i=0;for(;i<200;i++){let e=!1,a=new Set;for(let o=this.h-1;o>=0;o--)for(let s=0;s<this.w;s++){let c=o*this.w+s,l=this.cells[c];if(l.void||l.blocker||l.piece)continue;let u=r(s,o);if(u===`wait`){e=!0;continue}if(u===`spawn`){l.piece=this.make(this.randType()),t.push(l.piece),n(l.piece,s,o,i,[s,o-1]),a.add(l.piece.id),e=!0;continue}if(u===`dry`){let e=[this.idx(s-1,o-1),this.idx(s+1,o-1)].filter(e=>e>=0&&this.movable(e)&&!a.has(this.cells[e].piece.id));if(!e.length)continue;u=e[Math.floor(this.rng()*e.length)]}let d=this.cells[u].piece;a.has(d.id)||(this.cells[u].piece=null,l.piece=d,n(d,s,o,i,this.xy(u)),a.add(d.id)),e=!0}if(!e)break}let a=new Map;this.cells.forEach((e,n)=>{e.piece&&t.includes(e.piece)&&a.set(n,e.piece)});for(let[e,t]of a)if(this.lineThrough(e)&&this.rng()<.8){let n=this.randType();for(let r=0;r<4&&this.lineThrough(e);r++)t.type=(n+r)%4}return{k:`fall`,paths:[...e.values()],ticks:i}}takeRelics(){let e=[];return this.cells.forEach((t,n)=>{if(t.piece?.type!==5)return;let[r,i]=this.xy(n);for(let e=i+1;e<this.h;e++)if(!this.cells[e*this.w+r].void)return;e.push({i:n,piece:t.piece}),t.piece=null,this.count.relic++,this.score+=1e3}),e}*fall(){for(;;){let e=this.settle();e.paths.length&&(yield e);let t=this.takeRelics();if(!t.length)return;yield{k:`relics`,relics:t}}}*cascade(){for(;;){let e=this.findMatches();if(!e.length)return;yield this.blast({groups:e}),this.chain++,yield*this.fall()}}*play(e,t,n=!1){if(!this.movable(e)||!this.movable(t)||!this.adjacent(e,t))return!1;if(!this.validSwap(e,t)&&!n)return yield{k:`swap`,a:e,b:t,ok:!1},!1;let r=this.isCombo(e,t);return this.swapRaw(e,t),n||this.moves--,this.chain=0,this.lavaHit=!1,yield{k:`swap`,a:e,b:t,ok:!0},this.lastSwap=[t,e],this.lastDir=Math.abs(e-t)===1?`h`:`v`,r&&(yield this.blast({swap:[e,t]}),this.chain++),yield*this.fall(),yield*this.cascade(),yield*this.endTurn(n),!0}*smash(e){let t=this.cells[e];return t.void||t.piece?.type===5?!1:(this.chain=0,t.blocker&&(t.hp=1),yield this.blast({seeds:[[e,.05,t.piece?Math.min(t.piece.type,4):2,`hammer`]]}),this.chain++,yield*this.fall(),yield*this.cascade(),yield*this.endTurn(!0),!0)}*endTurn(e){if(!this.won()){if(!e&&!this.lavaHit){let e=[];if(this.cells.forEach((t,n)=>{if(t.blocker===`lava`)for(let t of this.neighbors(n))this.movable(t)&&T(this.cells[t].piece)&&!this.cells[t].piece.special&&e.push([n,t])}),e.length){let[t,n]=e[Math.floor(this.rng()*e.length)],r=this.cells[n],i=r.piece;r.piece=null,r.blocker=`lava`,r.hp=2,yield{k:`lava`,from:t,to:n,piece:i}}}this.possibleMoves(1).length||(yield*this.shuffle())}}*shuffle(){let e=[];this.cells.forEach((t,n)=>{this.movable(n)&&t.piece.type!==5&&e.push(n)});let t=e.map(e=>this.cells[e].piece);for(let n=0;n<300;n++){for(let e=t.length-1;e>0;e--){let n=Math.floor(this.rng()*(e+1));[t[e],t[n]]=[t[n],t[e]]}if(n>150)for(let e of t)T(e)&&!e.special&&(e.type=this.randType());if(e.forEach((e,n)=>{this.cells[e].piece=t[n]}),!this.findMatches().length&&this.possibleMoves(1).length)break}yield{k:`shuffle`,at:e.map(e=>({i:e,piece:this.cells[e].piece}))},this.chain=0,yield*this.cascade()}*finale(){if(this.chain=1,this.moves>0){let e=this.cells.flatMap((e,t)=>this.movable(t)&&T(e.piece)&&!e.piece.special?[t]:[]),t=[];for(;this.moves>0&&e.length&&t.length<14;){let n=e.splice(Math.floor(this.rng()*e.length),1)[0],r=this.rng(),i=this.cells[n].piece;i.special=r<.4?`h`:r<.8?`v`:`b`,t.push({i:n,id:i.id,special:i.special,t:t.length*.09}),this.moves--,this.score+=500}this.score+=this.moves*500,this.moves=0,yield{k:`finale`,picks:t}}for(let e=0;e<12;e++){let e=this.cells.flatMap((e,t)=>e.piece&&!e.fog&&(e.piece.special||e.piece.type===4)?[t]:[]);if(!e.length)break;yield this.blast({seeds:e.map((e,t)=>[e,t*.12,this.cells[e].piece.type,`end`+t])}),yield*this.fall(),yield*this.cascade()}}},nn=`magics.v1`,rn={stars:[],best:[],boosters:{hammer:3,wind:3,tide:3},sound:!0,music:!0},an=rn;try{let e=JSON.parse(localStorage.getItem(nn));e&&(an={...rn,...e,boosters:{...rn.boosters,...e.boosters}})}catch{}var E=an;function on(){try{localStorage.setItem(nn,JSON.stringify(an))}catch{}}var sn=()=>an.stars.filter(e=>e>0).length,D,O,cn,k,ln,A=0,un=0,dn=0,er={};function tr(){if(D){D.state!==`running`&&D.resume();return}let e=window.AudioContext||window.webkitAudioContext;if(!e)return;D=new e;let t=D.createDynamicsCompressor();t.connect(D.destination),O=D.createGain(),O.gain.value=.8,O.connect(t),cn=D.createGain(),k=D.createGain(),cn.connect(O),k.connect(O);let n=D.createDelay(1),r=D.createGain();n.delayTime.value=.33,r.gain.value=.35,k.connect(n),n.connect(r),r.connect(n),r.connect(O),ln=D.createBuffer(1,D.sampleRate*2,D.sampleRate);let i=ln.getChannelData(0);for(let e=0;e<i.length;e++)i[e]=Math.random()*2-1;nr(),A=D.currentTime+.1,setInterval(cr,60),document.addEventListener(`visibilitychange`,()=>document.hidden?D.suspend():D.resume())}function nr(){D&&(cn.gain.value=+!!E.sound,k.gain.value=E.music?.5:0)}function rr(e,t,n,r,i){e.gain.setValueAtTime(1e-4,t),e.gain.linearRampToValueAtTime(r,t+n),e.gain.exponentialRampToValueAtTime(1e-4,t+i)}function j({f:e,f2:t,type:n=`sine`,dur:r=.2,vol:i=.2,at:a=0,a:o=.005,out:s=cn}){let c=Math.max(D.currentTime+a,D.currentTime),l=D.createOscillator(),u=D.createGain();l.type=n,l.frequency.setValueAtTime(e,c),t&&l.frequency.exponentialRampToValueAtTime(t,c+r),rr(u,c,o,i,r),l.connect(u),u.connect(s),l.start(c),l.stop(c+r+.05)}function M({f:e,f2:t,q:n=1,type:r=`bandpass`,dur:i=.3,vol:a=.3,at:o=0,a:s=.01}){let c=D.currentTime+o,l=D.createBufferSource(),u=D.createBiquadFilter(),d=D.createGain();l.buffer=ln,l.loop=!0,u.type=r,u.Q.value=n,u.frequency.setValueAtTime(e,c),t&&u.frequency.exponentialRampToValueAtTime(t,c+i),rr(d,c,s,a,i),l.connect(u),u.connect(d),d.connect(cn),l.start(c,Math.random()),l.stop(c+i+.05)}var ir=[0,2,4,7,9,12,14,16,19,21,24],N=e=>440*2**(e/12),ar={swap:()=>M({f:700,f2:1800,dur:.13,vol:.12,q:2}),bad:()=>{j({f:190,f2:130,type:`triangle`,dur:.18,vol:.2})},match:(e,t)=>{let n=ir[Math.min(e,10)];j({f:N(n),type:`triangle`,dur:.28,vol:.2}),j({f:N(n+7),dur:.34,vol:.12,at:.04}),ar[`el`+t]?.()},el0:()=>{M({f:500,f2:1500,dur:.32,vol:.26,q:.8,a:.04}),M({f:3e3,dur:.06,vol:.12,at:.05,q:3})},el1:()=>{for(let e=0;e<3;e++){let t=500+Math.random()*500;j({f:t,f2:t*2.1,dur:.09,vol:.13,at:e*.05})}},el2:()=>{j({f:120,f2:55,dur:.22,vol:.36}),M({f:420,f2:160,type:`lowpass`,dur:.2,vol:.4})},el3:()=>M({f:900,f2:3200,dur:.38,vol:.18,q:3,a:.09}),beam0:()=>{M({f:250,f2:2600,dur:.65,vol:.6,q:.6,a:.05}),j({f:90,f2:45,type:`sawtooth`,dur:.4,vol:.13})},beam1:()=>{M({f:1800,f2:260,dur:.75,vol:.55,q:.7,a:.08}),ar.el1()},beam2:()=>{for(let e=0;e<5;e++)j({f:105-e*9,f2:38,dur:.2,vol:.3,at:e*.06}),M({f:700,f2:150,type:`lowpass`,dur:.14,vol:.4,at:e*.06})},beam3:()=>{M({f:500,f2:4200,dur:.7,vol:.32,q:4,a:.2}),M({f:1400,f2:700,dur:.6,vol:.2,q:5,a:.1})},boom:e=>{j({f:130,f2:28,dur:.6,vol:.6}),M({f:1400,f2:90,type:`lowpass`,dur:.55,vol:.6}),ar[`beam`+e]?.()},prism:()=>{for(let e=0;e<9;e++)j({f:N(ir[e]),type:`triangle`,dur:.4,vol:.13,at:e*.055});M({f:3e3,f2:7e3,dur:.8,vol:.08,q:6})},zap:()=>M({f:4200,f2:1100,dur:.1,vol:.13,q:3}),create:()=>{[0,4,7,12].forEach((e,t)=>j({f:N(e+12),dur:.28,vol:.09,at:t*.045,type:`triangle`}))},crack:()=>{M({f:2600,f2:700,dur:.12,vol:.32,q:1.5}),j({f:900,f2:300,dur:.07,vol:.1,type:`square`})},sizzle:()=>M({f:5200,f2:2600,dur:.6,vol:.18,q:.7,a:.03}),land:()=>j({f:210,f2:120,dur:.07,vol:.09}),relic:()=>{[0,7,12,16,19].forEach((e,t)=>j({f:N(e),dur:.7,vol:.13,at:t*.08,type:`triangle`}))},star:e=>{j({f:N(ir[3+e*2]),dur:.6,vol:.2,type:`triangle`}),j({f:N(ir[3+e*2]+12),dur:.7,vol:.12})},win:()=>{[0,4,7,12,7,12,16].forEach((e,t)=>j({f:N(e),dur:.5,vol:.17,at:t*.11,type:`triangle`}))},lose:()=>{[7,4,0,-5].forEach((e,t)=>j({f:N(e-12),dur:.6,vol:.19,at:t*.2,type:`triangle`}))},click:()=>j({f:560,f2:840,dur:.08,vol:.15,type:`triangle`})};function P(e,...t){if(!D||!E.sound||D.state!==`running`)return;let n=D.currentTime,r=e+(t[1]??t[0]??``);n-(er[r]??-1)<.045||(er[r]=n,ar[e](...t))}var or=[{root:-9,bpm:96,ch:[[0,4,7,11],[9,12,16,19],[5,9,12,16],[7,11,14,17]],wave:`triangle`},{root:-12,bpm:80,ch:[[0,3,7,10],[8,12,15,19],[3,7,10,14],[10,14,17,20]],wave:`sine`},{root:-5,bpm:104,ch:[[0,4,7,14],[5,9,12,16],[9,12,16,19],[7,11,14,19]],wave:`triangle`},{root:-14,bpm:118,ch:[[0,3,7,12],[0,3,8,12],[-2,2,5,10],[-4,0,3,8]],wave:`triangle`}],sr=[0,2,1,3,2,1,3,2];function cr(){if(D.state===`running`)for(A<D.currentTime&&(A=D.currentTime+.05);A<D.currentTime+.2;){let e=or[dn],t=Math.floor(un/8)%4,n=un%8,r=e.ch[t],i=A-D.currentTime;E.music&&(n===0&&r.slice(0,3).forEach(t=>j({f:N(e.root+t-12),dur:2.6,vol:.045,a:.5,at:i,out:k,type:`triangle`})),n%4==0&&j({f:N(e.root+r[0]-24),dur:.7,vol:.2,at:i,out:k}),Math.random()<.85&&j({f:N(e.root+r[sr[n]]+(Math.random()<.2?24:12)),dur:.5,vol:.075,at:i,out:k,type:e.wave})),A+=30/e.bpm,un++}}var lr=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),F={lin:e=>e,out:e=>1-(1-e)**3,inOut:e=>e<.5?2*e*e:1-(-2*e+2)**2/2,back:e=>1+2.7*(e-1)**3+1.7*(e-1)**2},ur=e=>e*11+e*e*13,dr=e=>(-11+Math.sqrt(121+52*e))/26,ei=class{constructor(e,t){this.r=e,this.fx=t,this.tasks=[],this.sprites=new Map,this.cells=[],this.board=null,this.clock=0,this.pop=1}attach(e,t){this.board=e,this.tint=t,this.tasks=[],this.sprites.clear(),this.selected=-1,this.hint=null,this.clock=0,this.cells=e.cells.map(e=>({blocker:e.blocker,hp:e.hp,fog:e.fog,rune:e.rune,void:e.void,hit:0,grow:1})),e.cells.forEach((t,n)=>{if(!t.piece)return;let r=this.sprite(t.piece,n);r.scale=0;let[i,a]=e.xy(n);this.tween(.35,e=>{r.scale=F.back(e)},.15+(i+a)*.03)}),this.tray=0,this.tween(.4,e=>{this.tray=e})}detach(){this.board=null,this.sprites.clear(),this.tasks=[],this.r.setTray(null)}sprite(e,t){let[n,r]=this.board.xy(t),i={id:e.id,type:e.type,special:e.special,x:n,y:r,scale:1,sx:1,sy:1,rot:0,a:1,flash:0,z:0};return this.sprites.set(e.id,i),i}px(e){return this.ox+(e+.5)*this.cs}py(e){return this.oy+(e+.5)*this.cs}cellAt(e,t){let n=Math.floor((e-this.ox)/this.cs),r=Math.floor((t-this.oy)/this.cs);return this.board?this.board.idx(n,r):-1}at(e,t){this.tasks.push({t:this.clock+e,fn:t})}tween(e,t,n=0){this.tasks.push({t:this.clock+n,dur:e,tick:t})}wait(e){return new Promise(t=>this.at(e,t))}update(e){this.clock+=e;let t=this.tasks;this.tasks=[];let n=[];for(let e of t){if(this.clock<e.t){n.push(e);continue}if(e.fn){e.fn();continue}let t=lr((this.clock-e.t)/e.dur);e.tick(t),t<1&&n.push(e)}this.tasks=n.concat(this.tasks);for(let t of this.cells)t.hit*=Math.exp(-e*9)}layout(e){if(!this.board)return;let{w:t,h:n}=this.board;this.cs=Math.floor(Math.min((e.width-14)/t,(e.height-14)/n,92)),this.ox=Math.round(e.left+(e.width-this.cs*t)/2),this.oy=Math.round(e.top+(e.height-this.cs*n)/2),this.drawTray()}drawTray(){let{w:e,h:t}=this.board,n=this.cs,r=Math.min(devicePixelRatio||1,2),i=document.createElement(`canvas`);i.width=(e*n+28)*r,i.height=(t*n+28)*r;let a=i.getContext(`2d`);a.scale(r,r),a.translate(14,14);let o=(e,t)=>{let n=this.board.idx(e,t);return n>=0&&!this.cells[n].void},s=(r,i)=>{let a=new Path2D;for(let s=0;s<t;s++)for(let t=0;t<e;t++){if(!o(t,s))continue;let e=o(t-1,s),c=o(t+1,s),l=o(t,s-1),u=o(t,s+1);a.roundRect(t*n-r,s*n-r,n+r*2,n+r*2,[e||l?0:i,c||l?0:i,c||u?0:i,e||u?0:i])}return a},[c,l]=this.tint,u=a.createLinearGradient(0,0,0,t*n);u.addColorStop(0,`#fff3c4`),u.addColorStop(.5,`#e9a93a`),u.addColorStop(1,`#9a5a1c`),a.save(),a.shadowColor=`rgba(0,0,0,.55)`,a.shadowBlur=12*r,a.shadowOffsetY=3*r,a.fillStyle=u,a.fill(s(6,15)),a.restore(),a.globalCompositeOperation=`destination-out`,a.fill(s(2.5,12)),a.globalCompositeOperation=`source-over`,a.fillStyle=c,a.fill(s(2.5,12));for(let r=0;r<t;r++)for(let t=0;t<e;t++)o(t,r)&&(a.fillStyle=(t+r)%2?l:`rgba(255,255,255,.035)`,a.beginPath(),a.roundRect(t*n+1,r*n+1,n-2,n-2,n*.16),a.fill());this.r.setTray(i,this.ox-14,this.oy-14,e*n+28,t*n+28)}async run(e){return this.hint=null,this[`do_`+e.k](e)}async do_swap({a:e,b:t,ok:n}){let[r,i]=this.board.xy(e),[a,o]=this.board.xy(t),s=this.sprites.get(this.board.cells[n?t:e].piece.id),c=this.sprites.get(this.board.cells[n?e:t].piece.id),l=e=>{s.x=r+(a-r)*e,s.y=i+(o-i)*e,c.x=a+(r-a)*e,c.y=o+(i-o)*e,s.scale=1+.16*Math.sin(e*Math.PI),c.scale=1-.12*Math.sin(e*Math.PI)};s.z=1,P(`swap`),n?this.tween(.17,e=>l(F.inOut(e))):(this.tween(.3,e=>l(Math.sin(e*Math.PI)*.75)),this.at(.15,()=>P(`bad`))),await this.wait(n?.18:.31),s.z=0}async do_blast(e){let t=this.cs,n=this.fx,r=e=>this.px(this.board.xy(e)[0]),i=e=>this.py(this.board.xy(e)[1]),a=0,o=e=>{a=Math.max(a,e)};if(this.onBlast?.(e),e.combo){let[r,i]=e.combo,a=e.fx[0],s=this.px(a.x),c=this.py(a.y);r!==4&&(n.fusion(r,i,s,c,t),o(.35))}let s=new Map;for(let t of e.created)for(let e of t.from)s.set(e,t.i);for(let a of e.fx)this.at(a.t,()=>{let e=this.px(a.x),o=this.py(a.y);if(a.kind===`line`){let r=a.dir===`h`?this.board.w:this.board.h,i=a.dir===`h`?a.x:a.y;n.beam(Math.min(a.el,3),e,o,t,a.dir,i,r-1-i),P(`beam`+Math.min(a.el,3))}else a.kind===`bomb`?(n.bomb(a.el,e,o,t,a.r),a.el2!==void 0&&a.el2!==a.el&&n.bomb(a.el2,e,o,t*.8,a.r),P(`boom`,a.el)):a.kind===`charge`?(n.bomb(a.el,e,o,t,1),P(`boom`,a.el)):a.kind===`nova`?(n.nova(e,o,t,Math.max(this.board.w,this.board.h)),P(`prism`),P(`boom`,0)):a.kind===`prism`&&(P(`prism`),n.created(4,e,o,t),n.shake(6),this.r.wave(e,o,10,500,.8),a.targets.forEach((s,c)=>this.at(.05+c*a.step,()=>{n.bolt(e,o,r(s),i(s),t,C[a.el]),P(`zap`,c);let l=this.board.cells[s],u=l.piece&&this.sprites.get(l.piece.id);u&&(u.flash=.5)})))});for(let t of e.fx)o(t.t+(t.kind===`nova`?1.1:t.kind===`prism`?.35:.42));for(let a of e.converts)o(a.t+.2),this.at(a.t,()=>{let e=this.sprites.get(a.id);e&&(e.special=a.special,n.created(Math.min(e.type,3),r(a.i),i(a.i),t*.8),this.tween(.3,t=>{e.scale=.6+.4*F.back(t)}))});e.clears.forEach(({i:a,piece:c,t:l,el:u})=>{let d=this.sprites.get(c.id);if(!d)return;let f=s.get(a);if(f!==void 0&&l===0&&!c.special){let[e,s]=this.board.xy(f),l=d.x,u=d.y;o(.24),this.tween(.17,o=>{let f=o*o;d.x=l+(e-l)*f,d.y=u+(s-u)*f,d.flash=o*.7,d.scale=1-.3*o,o===1&&(this.sprites.delete(d.id),n.pop(c.type,r(a),i(a),t,.35))})}else o(l+.2),this.tween(.1,o=>{d.scale=1+.22*o,d.flash=o*.85,o===1&&(this.sprites.delete(d.id),n.pop(Math.min(c.type,4),r(a),i(a),t,e.clears.length>24?.55:1),u<=3&&u!==c.type&&n.pop(u,r(a),i(a),t,.35))},l)}),!e.fx.length&&e.popups.length&&(P(`match`,e.chain,e.popups[0].el),e.chain>1&&n.shake(Math.min(2+e.chain,8)));for(let t of e.popups)this.at(.08,()=>this.onPopup?.(this.px(t.x),this.py(t.y),t.pts,t.el));for(let a of e.damage)o(a.t+.25),this.at(a.t,()=>{let e=this.cells[a.i];a.kind===`fog`?e.fog=!1:(e.hp=a.hp,a.hp||(e.blocker=null)),e.hit=1,n.blockerHit(a.kind,r(a.i),i(a.i),t,!a.hp),P(a.kind===`lava`||a.kind===`fog`?`sizzle`:`crack`),a.weak&&!a.hp&&n.ring(r(a.i),i(a.i),C[a.el],t*.5,t*2.2,.4)});for(let a of e.runes)this.at(a.t+.08,()=>{this.cells[a.i].rune=a.left,n.rune(r(a.i),i(a.i),t)});for(let a of e.created)this.at(.17,()=>{let e=this.sprite(a.piece,a.i);o(0),this.tween(.32,t=>{e.scale=.3+.7*F.back(t),e.flash=1-t}),n.created(Math.min(a.piece.type,4),r(a.i),i(a.i),t),P(`create`)});e.created.length&&o(.42),await this.wait(a+.03)}async do_fall({paths:e,ticks:t}){let n=dr(t),r=0;for(let{piece:t,path:n}of e){let e=this.sprites.get(t.id),i=!e;e||(e=this.sprite(t,0),e.x=n[0][0],e.y=n[0][1],e.a=0),e.type=t.type;let a=n[n.length-1],o=n[0],s=0,c=dr(a[2]);this.tween(c,t=>{let l=Math.min(ur(t*c),a[2]);for(;s<n.length-2&&l>n[s+1][2];)s++;for(;s>0&&l<n[s][2];)s--;let u=n[s],d=n[s+1],f=lr((l-u[2])/(d[2]-u[2]||1));e.x=u[0]+(d[0]-u[0])*f,e.y=u[1]+(d[1]-u[1])*f,i&&(e.a=lr((l-o[2])*1.4)),e.sy=1.06,e.sx=.95,t===1&&(e.x=a[0],e.y=a[1],e.a=1,r++%4==0&&P(`land`),this.tween(.24,t=>{let n=Math.sin(t*Math.PI*2)*(1-t)*.17;e.sy=1-n,e.sx=1+n}))})}await this.wait(n+.09)}async do_relics({relics:e}){for(let{i:t,piece:n}of e){let e=this.sprites.get(n.id),r=e.y;e.z=2;let i=this.px(this.board.xy(t)[0]),a=this.py(this.board.xy(t)[1]);P(`relic`),this.fx.created(5,i,a,this.cs*1.3),this.onPopup?.(i,a,1e3,5),this.tween(.6,t=>{e.y=r+.9*t*t-.4*Math.sin(t*Math.PI),e.rot=t*4,e.scale=1+.4*Math.sin(t*Math.PI),e.a=1-t*t,t===1&&this.sprites.delete(e.id)})}this.onGoal?.(),await this.wait(.62)}async do_lava({from:e,to:t,piece:n}){let r=this.sprites.get(n.id),i=this.cells[t],a=this.px(this.board.xy(t)[0]),o=this.py(this.board.xy(t)[1]);P(`sizzle`),P(`beam0`),this.fx.blockerHit(`lava`,this.px(this.board.xy(e)[0]),this.py(this.board.xy(e)[1]),this.cs,!1),i.blocker=`lava`,i.hp=2,i.grow=0,this.tween(.4,e=>{i.grow=F.back(e),r&&(r.scale=1-e),e===1&&this.sprites.delete(n.id)}),this.fx.glow(a,o,[1,.4,.1],this.cs*2.4,.5),await this.wait(.42)}async do_shuffle({at:e}){this.onBanner?.(`Redemoinho!`),P(`beam3`);let t=(this.board.w-1)/2,n=(this.board.h-1)/2;this.fx.bomb(3,this.px(t),this.py(n),this.cs,3);for(let{i:r,piece:i}of e){let e=this.sprites.get(i.id),[a,o]=this.board.xy(r),s=e.x,c=e.y;this.tween(.75,r=>{let l=F.inOut(r),u=Math.sin(r*Math.PI),d=s+(a-s)*l,f=c+(o-c)*l,p=u*1.9,ee=1-.45*u,te=(d-t)*ee,m=(f-n)*ee;e.x=t+te*Math.cos(p)-m*Math.sin(p),e.y=n+te*Math.sin(p)+m*Math.cos(p),e.rot=u*1.5,e.scale=1-.25*u,r>=.5&&(e.type=i.type),r===1&&(e.x=a,e.y=o,e.rot=0)})}await this.wait(.8)}async do_finale({picks:e}){this.onBanner?.(`Fúria Elemental!`),P(`prism`),await this.wait(.5),e.forEach(({i:e,id:t,special:n,t:r})=>this.at(r,()=>{let i=this.sprites.get(t),[a,o]=this.board.xy(e);i&&(i.special=n,this.fx.bolt(this.r.W/2,this.oy-90,this.px(a),this.py(o),this.cs,C[i.type]),this.fx.created(i.type,this.px(a),this.py(o),this.cs*.8),P(`star`,Math.floor(r*11)%4),this.onSpendMove?.(),this.tween(.3,e=>{i.scale=.6+.4*F.back(e)}))})),await this.wait(e.length*.09+.45)}draw(e){if(!this.board)return;let{uv:t}=this.r,n=this.cs,r=this.r.time,i=this.board,a=lr(this.tray);if(this.cells.forEach((r,o)=>{if(r.rune){let[s,c]=i.xy(o);e.add(this.px(s),this.py(c),n*1.05,n*1.05,t[`rune`+r.rune],a,a,a,a)}}),this.selected>=0){let[e,t]=i.xy(this.selected),a=1.5+.08*Math.sin(r*8);this.fx.emit({x:this.px(e),y:this.py(t),k:9,c:[1,.95,.6],s0:n*a,s1:n*a,life:.03,glow:!0,a:.8})}let o=[...this.sprites.values()].sort((e,t)=>e.z-t.z);for(let i of o){let a=i.type===4?`prism`:i.type===5?`relic`:i.type+(i.special??`_`+i.id%3),{scale:o,x:s,y:c,rot:l}=i;if(this.hint?.includes(i.id)){let e=Math.sin(r*7);o*=1+.07*Math.abs(e),l+=e*.09}(i.special||i.type===4)&&(o*=1.03+.04*Math.sin(r*5+i.id));let u=n*1.33*o;u<=0||(e.add(this.px(s),this.py(c),u*i.sx,u*i.sy,t[a],i.a,i.a,i.a,i.a,l,i.flash),i.flash&&!this.tasks.length&&(i.flash=0))}this.cells.forEach((o,s)=>{if(!o.blocker&&!o.fog)return;let[c,l]=i.xy(s),u=o.hit*.08*Math.sin(r*60),d=o.grow*(1+o.hit*.1)*a,f=n*(o.blocker?1.26:1.36)*d;e.add(this.px(c+u),this.py(l),f,f,t[o.blocker?o.blocker+o.hp:`fog`],a,a,a,a,0,o.hit*.5)})}},ti=[{name:`Bosque de Gaia`,el:2},{name:`Abismo Azul`,el:1},{name:`Picos do Vento`,el:3},{name:`Coração do Vulcão`,el:0}],I=(e,t,n,r,i)=>({moves:e,goals:t,stars:n,map:r.trim().split(/\s+/),tip:i}),L=[I(15,[[`earth`,18]],[3e3,8e3,1e4],`
    ........
    ........
    ........
    ........
    ........
    ........
    ........
    ........`,`Arraste uma peça para trocar de lugar com a vizinha e junte 3 elementos iguais.`),I(15,[[`fire`,20],[`water`,20]],[1500,8e3,10500],`
    ##....##
    #......#
    ........
    ........
    ........
    ........
    #......#
    ##....##`,`Junte 4 em linha para criar um elemento que varre a linha ou a coluna inteira.`),I(15,[[`rune`]],[3500,1e4,12e3],`
    ........
    ........
    ........
    ..rrrr..
    ..rrrr..
    ..rrrr..
    ........
    ........`,`Combine em cima das runas douradas para ativá-las.`),I(17,[[`earth`,25],[`air`,25]],[2e3,7e3,11500],`
    ...##...
    ........
    ........
    #......#
    #......#
    ........
    ........
    ...##...`,`Forme um L ou T para criar uma bomba elemental.`),I(15,[[`stone`]],[3e3,9e3,10500],`
    ........
    ........
    ........
    ..aaaa..
    ..aaaa..
    ........
    ........
    ........`,`Combine ao lado da pedra para quebrá-la. A Terra causa dano dobrado!`),I(21,[[`rune`]],[4e3,12500,15500],`
    r......r
    .r....r.
    ..r..r..
    ...rr...
    ...rr...
    ..r..r..
    .r....r.
    r......r`,`Junte 5 em linha para invocar o Prisma: ele elimina um elemento inteiro.`),I(20,[[`stone`],[`earth`,30]],[4e3,11e3,15e3],`
    ........
    ........
    bb....bb
    ........
    ...bb...
    ........
    bb....bb
    ........`),I(16,[[`rune`],[`stone`]],[5e3,1e4,12e3],`
    ##....##
    #......#
    ..rrrr..
    b.rRRr.b
    b.rRRr.b
    ..rrrr..
    #......#
    ##....##`,`Troque dois elementos especiais entre si para uma fusão devastadora!`),I(15,[[`ice`]],[2500,8e3,11e3],`
    ........
    ........
    ........
    .111111.
    .111111.
    ........
    ........
    ........`,`O gelo quebra com combinações ao lado. O Fogo derrete duas camadas de uma vez.`),I(17,[[`relic`]],[5e3,11500,14e3],`
    ..o..o..
    ........
    ........
    ........
    ........
    ........
    ........
    ........`,`Leve as relíquias até a base do tabuleiro.`),I(21,[[`ice`],[`water`,30]],[4500,11500,15e3],`
    ........
    ........
    2......2
    22....22
    22....22
    2......2
    ........
    ........`),I(20,[[`rune`]],[4e3,12e3,15e3],`
    .r....r.
    rRr..rRr
    .r....r.
    ........
    ........
    .r....r.
    rRr..rRr
    .r....r.`),I(23,[[`relic`],[`ice`]],[6e3,15e3,18e3],`
    .o....o.
    ........
    ........
    ........
    11.22.11
    ........
    ........
    ........`),I(19,[[`fire`,35],[`water`,35]],[3500,9e3,11500],`
    ##....##
    ##....##
    ........
    ........
    ........
    ........
    ##....##
    ##....##`),I(16,[[`ice`]],[4500,10500,12500],`
    ........
    .3....3.
    ........
    ...33...
    ...33...
    ........
    .3....3.
    ........`),I(24,[[`rune`],[`ice`],[`relic`]],[7e3,16500,19500],`
    ...oo...
    ........
    rr....rr
    rr....rr
    ..2..2..
    ..2..2..
    ........
    rr....rr`),I(15,[[`fog`]],[3e3,9500,11e3],`
    ........
    ........
    ..ffff..
    ..ffff..
    ........
    ..ffff..
    ........
    ........`,`A névoa prende os elementos. Combine a peça presa, ou use o Ar ao lado para soprá-la.`),I(26,[[`air`,40]],[2500,8500,11e3],`
    .......
    .......
    ...#...
    ..###..
    ...#...
    .......
    .......
    .......`),I(15,[[`rune`],[`fog`]],[3500,11500,14500],`
    ........
    ........
    .FF..FF.
    .FF..FF.
    ........
    ..FFFF..
    ........
    ........`),I(26,[[`relic`],[`fog`]],[8500,19e3,22500],`
    .o.oo.o.
    ........
    ........
    ff....ff
    ..ffff..
    ........
    ........
    ........`),I(16,[[`air`,30],[`stone`]],[3500,9500,13e3],`
    ........
    ..b..b..
    ..b..b..
    ........
    ........
    b..bb..b
    ........
    ........`),I(23,[[`rune`]],[5e3,11500,15e3],`
    ###..###
    ##RRRR##
    #RRRRRR#
    ........
    ........
    #rrrrrr#
    ##rrrr##
    ###..###`),I(22,[[`fog`],[`ice`]],[4500,14e3,19500],`
    ........
    ff.22.ff
    ff.22.ff
    ........
    ........
    22.ff.22
    22.ff.22
    ........`),I(31,[[`rune`],[`relic`],[`stone`]],[8500,22e3,25500],`
    o..oo..o
    ........
    ........
    b.rRRr.b
    b.rRRr.b
    ........
    ..rrrr..
    ........`),I(15,[[`lava`]],[3500,9500,12e3],`
    ........
    ........
    ........
    ...ll...
    ..llll..
    ...ll...
    ........
    ........`,`A lava se espalha se você não a atacar a cada jogada. A Água a apaga na hora!`),I(20,[[`fire`,45],[`lava`]],[4500,13500,14500],`
    ........
    ........
    l......l
    ........
    ........
    l......l
    ll....ll
    ........`),I(15,[[`rune`],[`lava`]],[4500,11500,15e3],`
    ........
    .rr..rr.
    .rr..rr.
    ........
    ...ll...
    .rr..rr.
    .rr..rr.
    l......l`),I(22,[[`relic`],[`lava`]],[7e3,14500,19500],`
    .o....o.
    ........
    ........
    ........
    ..l..l..
    ........
    ........
    l......l`),I(28,[[`ice`],[`lava`]],[7500,16e3,20500],`
    ........
    22....22
    22....22
    ........
    ...ll...
    ........
    22....22
    22....22`),I(19,[[`stone`],[`fog`],[`fire`,40]],[4500,12500,17e3],`
    ........
    .cc..cc.
    ........
    ff....ff
    ff....ff
    ........
    .cc..cc.
    ........`),I(18,[[`rune`],[`ice`],[`lava`]],[6e3,12500,16e3],`
    ##....##
    #......#
    ..RRRR..
    2.R..R.2
    2.R..R.2
    ..RRRR..
    #......#
    ##.ll.##`),I(40,[[`rune`],[`stone`],[`relic`],[`lava`]],[13e3,26e3,31e3],`
    .o.oo.o.
    ........
    .rRRRRr.
    b.rRRr.b
    b..rr..b
    ........
    ........
    l..ll..l`,`O desafio final: domine os quatro elementos!`)],ni=e=>e.goals.reduce((t,n)=>t+e.goalLeft(n)/(n.n||1),0);function ri(e,[t,n]){var r=Object.create(tn.prototype);let i=(Object.assign(r,e,{count:{...e.count},cells:e.cells.map(e=>({...e,piece:e.piece&&{...e.piece}}))}),r.rng=function(e){let t=1;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return(((e=e+Math.imul(e^e>>>7,61|e)^e)^e>>>14)>>>0)/4294967296}}(1),r),a=ni(e),o=i.play(t,n),s=0;for(let e of o)if(e.k===`blast`){s+=e.clears.length*.01+e.damage.length*.12+e.runes.length*.15+e.created.length*.15;for(let t of e.clears){let[e,n]=i.xy(t.i);for(let t=0;t<n;t++)i.cells[t*i.w+e].piece?.type===5&&(s+=.15)}break}return s+(a-ni(i))*6}var R=e=>document.querySelector(e),ii=R(`#ui`),z;try{z=new ot(R(`#gl`))}catch(e){throw console.error(e),ii.innerHTML=`<div id="veil"><div id="dialog"><h2>Ops!</h2><p>Este jogo precisa de WebGL2. Atualize o navegador ou ative a aceleração gráfica.</p></div></div>`,e}var B=new ct(z),V=new ei(z,B),ai={};for(let[e,t]of Object.entries({fire:`0_0`,water:`1_0`,earth:`2_0`,air:`3_0`,ice:`ice1`,stone:`stone1`,lava:`lava2`,fog:`fog`,rune:`rune1`,relic:`relic`,line:`0h`,bomb:`1b`,prism:`prism`}))ai[e]=z.icon(t);var oi={fire:`Fogo`,water:`Água`,earth:`Terra`,air:`Ar`,ice:`Gelo`,stone:`Pedra`,lava:`Lava`,fog:`Névoa`,rune:`Runa`,relic:`Relíquia`},si=[[`#8be04a`,`#2f8f2a`],[`#5cc8ff`,`#1560d0`],[`#cdbcff`,`#7a5fd6`],[`#ffa24a`,`#d8320c`]],ci=[[`rgba(18,52,44,.8)`,`rgba(150,230,150,.09)`],[`rgba(6,28,84,.8)`,`rgba(120,200,255,.09)`],[`rgba(58,44,112,.78)`,`rgba(225,215,255,.09)`],[`rgba(46,10,30,.84)`,`rgba(255,150,90,.08)`]],li=[`#c22f00`,`#0b4fc0`,`#2c7a12`,`#6a4bc4`,`#8a2bc0`,`#a86200`],ui=e=>`<svg class="${e?`on`:`off`}"><use href="#i-star"/></svg>`,H=`title`,U=0,W=null,G=!1,K=null,di=0,ea=0;function q(e){H=e;for(let t of[`title`,`map`,`game`])R(`#`+t).hidden=t!==e;e!==`game`&&(V.detach(),W=null),e===`map`&&aa()}function ta(e,t){if(function(e){dn=e}(e),e===ea&&!t)return;ea=e;let n=z.bg;t?(n.a=n.b=e,n.m=0):(n.m>.5&&(n.a=n.b),n.b=e,n.m=.001)}function na(e,t={}){R(`#dialog`).innerHTML=e,R(`#veil`).hidden=!1;let n=R(`#dialog`);n.style.animation=`none`,n.offsetWidth,n.style.animation=``,n.onclick=e=>{let n=e.target.closest(`[data-do]`);n&&(P(`click`),t[n.dataset.do]?.(n))},n.querySelector(`.btn:not(.alt)`)?.focus({preventScroll:!0})}var J=()=>{R(`#veil`).hidden=!0},ra=[[[`line`],`Junte 4: varre a linha ou a coluna.`],[[`bomb`],`Junte em L ou T: explode ao redor.`],[[`prism`],`Junte 5 em linha: elimina um elemento inteiro.`],[[`fire`,`ice`],`O Fogo derrete duas camadas de gelo.`],[[`earth`,`stone`],`A Terra quebra duas camadas de pedra.`],[[`water`,`lava`],`A Água apaga a lava na hora.`],[[`air`,`fog`],`O Ar ao lado sopra a névoa.`]];function ia(){let e=H===`game`,t=(e,t)=>`<button class="tog" data-do="${e}" aria-pressed="${E[e]}">${t}<i></i></button>`,n=e=>t=>{E[e]=!E[e],t.setAttribute(`aria-pressed`,E[e]),nr(),on()};na(`<h2>${e?`Pausa`:`Opções`}</h2>${t(`sound`,`Efeitos sonoros`)}${t(`music`,`Música`)}<button class="tog" data-do="help">Como jogar</button>
    <div class="row">${e?`<button class="btn alt" data-do="quit">Sair</button>`:``}<button class="btn" data-do="ok">${e?`Continuar`:`Fechar`}</button></div>`,{sound:n(`sound`),music:n(`music`),help:()=>function(e){na(`<h2>Como jogar</h2><div class="help">${ra.map(([e,t])=>`<div><span style="width:${e.length*42}px">${e.map(e=>`<img src="${ai[e]}" alt="">`).join(``)}</span>${t}</div>`).join(``)}</div><p>Troque dois especiais entre si para uma fusão!</p><div class="row"><button class="btn" data-do="ok">Entendi</button></div>`,{ok:e})}(ia),ok:J,quit:()=>{J(),q(`map`)}})}function aa(){let e=L.length,t=Math.min(sn(),e-1),n=R(`#map-in`),r=Math.min(innerWidth,520),i=190+e*104+440+110,a=L.map((e,t)=>[r/2+Math.sin(t*.95)*r*.29,i-130-t*104-(Math.floor(t/8)+1)*110]),o=`M${a[0]}`;for(let t=1;t<e;t++){let[e,n]=a[t-1],[r,i]=a[t],s=(n+i)/2;o+=`C${e},${s} ${r},${s} ${r},${i}`}n.style.height=i+`px`,n.innerHTML=`<svg width="${r}" height="${i}" fill="none" stroke-linecap="round"><path d="${o}" stroke="#0004" stroke-width="30" transform="translate(0 9)"/><path d="${o}" stroke="#a8702e" stroke-width="28" transform="translate(0 4)"/><path d="${o}" stroke="#fff4d8" stroke-width="26"/><path d="${o}" stroke="#f2b14a" stroke-width="9" stroke-dasharray="2 20"/></svg>`+ti.map((e,t)=>`<div class="sign" style="top:${a[t*8][1]+98}px;--c1:${si[t][0]};--c2:${si[t][1]}"><h2><img src="${ai[lt[e.el]]}" alt="">${e.name}</h2></div>`).join(``)+a.map(([e,t],n)=>{let r=E.stars[n]||0,i=Math.floor(n/8),a=n>sn();return`<button class="node ${n===sn()?`now`:``}" data-level="${n}" ${a?`disabled`:``} aria-label="Fase ${n+1}${a?` bloqueada`:`, ${r} estrelas`}" style="left:${e}px;top:${t}px;--c1:${si[i][0]};--c2:${si[i][1]}">${n+1}${r?`<span class="st">${[1,2,3].map(e=>ui(e<=r)).join(``)}</span>`:``}</button>`}).join(``),R(`#star-total`).textContent=E.stars.reduce((e,t)=>e+(t||0),0);let s=R(`#map-scroll`);s.scrollTop=a[t][1]-innerHeight*.55,s.onscroll=()=>{if(H!==`map`)return;let e=s.scrollTop+innerHeight*.55,t=0;ti.forEach((n,r)=>{e<a[r*8][1]+130&&(t=r)}),z.bg.scroll=s.scrollTop/1400,ta(t),R(`#world-name`).textContent=ti[t].name},s.onscroll()}var oa=e=>`<img src="${ai[e.k]}" alt="${oi[e.k]}">`;function sa(e){let t=L[e],n=new tn(t);na(`<h2>Fase ${e+1}</h2><p>Objetivo em ${t.moves} jogadas</p><div class="dgoals">${n.goals.map(e=>`<div>${oa(e)}<b>${e.n}</b><br>${oi[e.k]}</div>`).join(``)}</div>${t.tip?`<p>${t.tip}</p>`:``}
    <div class="row"><button class="btn alt" data-do="back">Voltar</button><button class="btn" data-do="go">Jogar!</button></div>`,{go:()=>{J(),ca(e,n)},back:()=>{J(),H!==`map`&&q(`map`)}})}function ca(e,t){U=e,W=t,G=!0,ro=!1,K=null,di=0,q(`game`),ta(Math.floor(e/8)),R(`#lvl`).textContent=`Fase `+(e+1),R(`#goals`).innerHTML=W.goals.map(e=>`<div class="goal" data-k="${e.k}">${oa(e)}<b></b></div>`).join(``),document.querySelectorAll(`.score em`).forEach((e,t)=>{e.style.left=la[t]+`%`,e.className=``}),Y={score:0,goals:W.goals.map(e=>e.n),moves:W.moves},R(`#score`).textContent=0,R(`#bar`).style.width=0,V.attach(W,ci[Math.floor(e/8)]),uo(),X(),Z();let n=W;V.wait(.9).then(()=>{W===n&&(G=!1)})}var Y={},la=[32,63,94];function X(){if(!W)return;R(`#moves`).textContent=Y.moves,R(`.moves`).classList.toggle(`low`,Y.moves<=5&&!W.won()),W.goals.forEach((e,t)=>{let n=R(`#goals`).children[t],r=W.goalLeft(e);r!==Y.goals[t]&&(n.classList.remove(`hit`),n.offsetWidth,n.classList.add(`hit`),Y.goals[t]=r),n.lastElementChild.textContent=r||`✓`,n.classList.toggle(`ok`,!r)});let e=L[U].stars;R(`#bar`).style.width=function(e,t){let n=0,r=0;for(let i=0;i<3;i++){if(e<t[i])return r+(la[i]-r)*(e-n)/(t[i]-n);n=t[i],r=la[i]}return 100}(W.score,e)+`%`,document.querySelectorAll(`.score em`).forEach((t,n)=>{W.score>=e[n]&&!t.className&&(t.className=`on`,P(`star`,n))})}function Z(){document.querySelectorAll(`.boost`).forEach(e=>{let t=E.boosters[e.dataset.boost];e.lastElementChild.textContent=t,e.classList.toggle(`empty`,!t),e.classList.toggle(`on`,K===e.dataset.boost)})}var ua;function da(e){let t=R(`#toast`);t.textContent=e,t.classList.add(`on`),clearTimeout(ua),ua=setTimeout(()=>t.classList.remove(`on`),2600)}function Q(e,t){let n=document.createElement(`span`);n.textContent=e,t&&n.style.setProperty(`--c`,t),R(`#banner`).replaceChildren(n),setTimeout(()=>n.remove(),1250)}var eo={"00":`Inferno!`,11:`Tsunami!`,22:`Terremoto!`,33:`Furacão!`,"01":`Vapor!`,"02":`Magma!`,"03":`Tornado de Fogo!`,12:`Selva Viva!`,13:`Nevasca!`,23:`Tempestade de Areia!`},to=[`Fúria do Fogo!`,`Fúria da Água!`,`Fúria da Terra!`,`Fúria do Ar!`],no={2:`Boa!`,3:`Incrível!`,4:`Elemental!`,6:`Lendário!`};V.onBlast=e=>{if(e.combo){let[t,n]=e.combo;t===4&&n===4?Q(`Harmonia Total!`,`#8a2bc0`):t===4?Q(to[n],li[n]):Q(eo[[t,n].sort().join(``)],li[t])}else no[e.chain]&&!ro&&Q(no[e.chain],li[e.popups[0]?.el??4])},V.onBanner=e=>Q(e),V.onGoal=X,V.onSpendMove=()=>{Y.moves=Math.max(0,Y.moves-1),X()},V.onPopup=(e,t,n,r)=>{let i=document.createElement(`div`);i.className=`pop`,i.textContent=n,i.style.cssText=`left:${e}px;top:${t}px;--c:${li[r]}`,R(`#pops`).append(i),setTimeout(()=>i.remove(),850)};var ro=!1;async function io(e){let t=W;G=!0;let n=!1;for(;;){let{value:r,done:i}=e.next();if(i){n=r;break}if(r.k===`swap`&&r.ok&&!K&&(Y.moves=W.moves),r.k===`blast`&&X(),await V.run(r),W!==t)return!1;X()}return di=0,n}async function ao(e){let t=W,n=await io(e);return W===t&&(W.won()?await oo():W.moves<=0?(P(`lose`),await V.wait(.5),W===t&&na(`<h2>Quase lá!</h2><p>As jogadas acabaram. Ainda faltava:</p><div class="dgoals">${W.goals.filter(e=>W.goalLeft(e)).map(e=>`<div>${oa(e)}<b>${W.goalLeft(e)}</b></div>`).join(``)}</div>
    <div class="row"><button class="btn alt" data-do="map">Mapa</button><button class="btn" data-do="again">De novo</button></div>`,{map:()=>{J(),q(`map`)},again:()=>{J(),ca(U,new tn(L[U]))}})):G=!1,n)}async function oo(){let e=W;ro=!0;for(let e=0;e<7;e++)V.at(e*.28,()=>B.firework(z.W*(.15+Math.random()*.7),z.H*(.12+Math.random()*.4)));let t=V.wait(2).then(()=>(Q(`Fase vencida!`,`#2c7a12`),P(`win`),B.confetti(z.W,z.H),V.wait(1.3)));if(await Promise.all([io(W.finale()),t]),ro=!1,W!==e)return;let n=L[U].stars,r=Math.max(1,n.filter(e=>W.score>=e).length),i=!E.stars[U];E.stars[U]=Math.max(E.stars[U]||0,r),E.best[U]=Math.max(E.best[U]||0,W.score);let a=``;if(i){let e=[`hammer`,`wind`,`tide`][U%3];E.boosters[e]++,a=`<p>Você ganhou 1 ${{hammer:`Martelo de Pedra`,wind:`Mão do Vento`,tide:`Maré`}[e]}!</p>`}on(),B.confetti(z.W,z.H);for(let e=0;e<6;e++)setTimeout(()=>B.firework(z.W*(.15+Math.random()*.7),z.H*(.1+Math.random()*.4)),e*260);let o=U===L.length-1;na(`<h2>Fase ${U+1} vencida!</h2><div class="dstars">${ui(0).repeat(3)}</div><div class="total">${W.score.toLocaleString(`pt-BR`)}</div><p>${o?`Você dominou os quatro elementos!`:`Recorde: ${E.best[U].toLocaleString(`pt-BR`)}`}</p>${a}
    <div class="row"><button class="btn alt" data-do="map">Mapa</button>${o?``:`<button class="btn" data-do="next">Próxima</button>`}</div>`,{map:()=>{J(),q(`map`)},next:()=>{q(`map`),sa(U+1)}});let s=document.querySelectorAll(`.dstars svg`);for(let e=0;e<r;e++)setTimeout(()=>{s[e].setAttribute(`class`,`on`),P(`star`,e)},350+e*380)}var $=null,so=R(`#stage`);async function co(e,t){if(V.selected=-1,di=0,K===`wind`){if(!W.movable(e)||!W.movable(t))return;lo(`wind`),await ao(W.play(e,t,!0)),K=null,Z()}else ao(W.play(e,t))}function lo(e){E.boosters[e]--,on(),document.querySelectorAll(`.boost`).forEach(e=>e.classList.remove(`on`)),R(`#toast`).classList.remove(`on`)}so.addEventListener(`pointerdown`,e=>{if(G||!W)return;let t=V.cellAt(e.clientX,e.clientY);if(di=0,V.hint=null,t<0||W.cells[t].void)V.selected=-1;else if(K===`hammer`){if(W.cells[t].piece?.type===5){da(`A relíquia não pode ser quebrada.`);return}K=null,lo(`hammer`),Z(),P(`boom`,2),B.bomb(2,V.px(W.xy(t)[0]),V.py(W.xy(t)[1]),V.cs,.5),ao(W.smash(t))}else if(!W.movable(t))(W.cells[t].fog||W.cells[t].blocker)&&(V.cells[t].hit=.7,P(`bad`));else if(V.selected>=0&&W.adjacent(V.selected,t))co(V.selected,t);else{$={i:t,x:e.clientX,y:e.clientY},V.selected=t;try{so.setPointerCapture(e.pointerId)}catch{}}}),so.addEventListener(`pointermove`,e=>{if(!$||G)return;let t=e.clientX-$.x,n=e.clientY-$.y;if(Math.max(Math.abs(t),Math.abs(n))<V.cs*.36)return;let[r,i]=W.xy($.i),a=Math.abs(t)>Math.abs(n),o=W.idx(r+(a?Math.sign(t):0),i+(a?0:Math.sign(n))),s=$.i;$=null,o>=0&&W.movable(o)?co(s,o):(V.selected=-1,P(`bad`))});for(let e of[`pointerup`,`pointercancel`])so.addEventListener(e,()=>{$=null});document.addEventListener(`pointerdown`,tr,!0),document.addEventListener(`click`,tr,!0),ii.addEventListener(`click`,e=>{let t=e.target.closest(`button`);if(t&&!t.closest(`#dialog`)){if(P(`click`),t.id===`btn-play`)q(`map`);else if(t.dataset.level)sa(+t.dataset.level);else if(t.dataset.act===`title`)q(`title`);else if(t.dataset.act===`settings`||t.dataset.act===`pause`)ia();else if(t.dataset.boost){let e=t.dataset.boost;if(G)return;if(V.selected=-1,K===e){K=null,R(`#toast`).classList.remove(`on`),Z();return}if(!E.boosters[e]){da(`Acabou! Vença fases novas para ganhar mais.`);return}if(e===`tide`){K=null,lo(`tide`),Z(),ao(W.shuffle());return}K=e,Z(),da(e===`hammer`?`Martelo de Pedra: toque na casa que quer quebrar.`:`Mão do Vento: troque duas peças vizinhas sem gastar jogada.`)}}}),addEventListener(`keydown`,e=>{e.key===`Escape`&&H===`game`&&R(`#veil`).hidden&&ia()});function uo(){z.resize(),H===`game`&&W&&V.layout(so.getBoundingClientRect())}var es;addEventListener(`resize`,()=>{clearTimeout(es),es=setTimeout(()=>{uo(),H===`map`&&aa()},80)}),document.addEventListener(`contextmenu`,e=>e.preventDefault());var ts=performance.now(),ns=0,rs=0,is=0;function as(e){requestAnimationFrame(as);let t=(e-ts)/1e3;ts=e;let n=Math.min(t,.05);t<.25&&(ns+=t,++rs===80&&(ns/rs*1e3>23&&z.quality>.5&&(z.quality=Math.max(.5,z.quality-.18),B.density=Math.max(.45,B.density-.18),uo()),ns=rs=0)),(H!==`game`||R(`#veil`).hidden||ro||!G)&&V.update(n);let r=z.bg;if(r.m>0&&(r.m+=n*1.4,r.m>=1&&(r.a=r.b,r.m=0)),H===`title`&&(r.scroll+=n*.03,(is+=n)>9&&(is=0,ta((ea+1)%4))),B.ambient(ea,n,z.W,z.H),B.update(n),W&&!G&&R(`#veil`).hidden&&(di+=n)>6&&!V.hint&&!K){let e=W.possibleMoves().map(e=>[ri(W,e),e]).sort((e,t)=>t[0]-e[0])[0];e&&(V.hint=e[1].map(e=>W.cells[e].piece.id))}if(W){let e=R(`#score`),t=Y.score+Math.ceil((W.score-Y.score)*.18);t!==Y.score&&(Y.score=t,e.textContent=t.toLocaleString(`pt-BR`))}z.render(n,(e,t,n)=>{H===`title`&&function(e,t){let n=z.W/2,r=z.H*.53,i=Math.min(z.W*.33,z.H*.2,230),a=Math.min(z.W*.34,z.H*.2,190),o=[0,1,2,3].map(e=>{let a=t*.5+e*Math.PI/2;return{e,x:n+Math.cos(a)*i*1.12,y:r+Math.sin(a)*i*.42,z:Math.sin(a)}}).sort((e,t)=>e.z-t.z),s=i=>e.add(n,r+Math.sin(t*1.4)*6,a*1.15*i,a*1.15*i,z.uv.prism,1,1,1,1),c=!1;for(let t of o){!c&&t.z>0&&(s(1),c=!0);let n=a*(.82+.2*t.z);e.add(t.x,t.y,n,n,z.uv[t.e+`_0`],1,1,1,1),Math.random()<.09&&B.pop(t.e,t.x,t.y,a*.32,.12)}}(e,z.time),V.draw(e),B.draw(t,n)})}uo(),ta(0,!0),requestAnimationFrame(as);