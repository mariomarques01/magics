// Animação própria de cada forma dos elementos: índice 10 + elemento*3 + forma.
// Disponível em cada corpo: p, r, a, T, t (0..1), seed, e (crescimento), q (saída).
const S = (body) => `float e=1.-pow(1.-min(t*1.9,1.),3.), q=1.-smoothstep(.62,1.,t); ${body} o*=q;`;
export const SIGNATURES = {
  // Chama: pilar de fogo
  10: S(`float y=(p.y+.9)/(1.75*e+.01); float n=fbm(vec2(p.x*3.5+seed,p.y*2.6-T*4.5)); float w=.4*(1.-y*.7)*(1.+.22*sin(y*8.-T*10.)); float d=1.-abs(p.x+(n-.5)*.5*y)/max(w,.01);
    float h=d+(n-.5)*1.1-y*.3; float al=smoothstep(.0,.3,h)*smoothstep(0.,.16,y+(1.-abs(p.x)*4.)*.08)*smoothstep(1.,.7,y); o=vec4(fireRamp(clamp(h*.95+.12,0.,1.1))*al,al*.92);`),
  // Sol: coroa solar com labaredas em arco
  11: S(`float k=.5+.5*cos(a*9.+T*1.5+2.2*sin(r*7.-T*3.)); float rr=(.36+.56*pow(k,2.)*(.7+.5*noise(vec2(a*3.,T*2.+seed))))*e; float m=smoothstep(rr,rr-.09,r); float core=smoothstep(.36*e,.33*e,r);
    vec3 c=mix(vec3(.95,.14,.02),vec3(1.,.72,.12),smoothstep(0.,.45,rr-r)); c=mix(c,mix(vec3(1.,.5,.05),vec3(1.,.96,.6),fbm(p*7.+T)),core); c=mix(c,vec3(.6,.1,.0),smoothstep(.035,.0,abs(r-.35*e))*.6); o=vec4(c*m,m*.95);`),
  // Rubi: joia lapidada gigante que se estilhaça
  12: S(`float br=smoothstep(.42,1.,t); vec2 v=rot(T*.55)*p; float an=atan(v.y,v.x); float id=floor(an/.7854+.5); float f=an-id*.7854; float d=length(v)*cos(f)-br*.35*(.5+hash(vec2(id,seed))); float L=.72*e; float ly=d<L*.42?0.:1.;
    float l=.35+.5*hash(vec2(id+ly*9.,3.))+.25*cos(id*.7854+.9); vec3 c=mix(vec3(.4,.0,.05),vec3(1.,.25,.2),l); c=ly<.5?mix(c,vec3(1.,.55,.3),.45):c; float ed=smoothstep(.022,.0,abs(d-L*.42))+smoothstep(.022,.0,(.3927-abs(f))*length(v))*step(L*.42,d)+smoothstep(.03,.0,abs(d-L+.02)); c+=vec3(1.,.75,.6)*clamp(ed,0.,1.)*.7;
    c+=vec3(1.)*smoothstep(.09,.0,abs(v.x+v.y*.4-1.6+t*3.4))*.6; float m=smoothstep(L,L-.02,d)*step(0.,d)*smoothstep(0.,.05+br*.12,(.3927-abs(f))*length(v)+.05*(1.-br)); o=vec4(c*m,m*.92);`),
  // Gota: coroa de água sobre ondulações
  13: S(`vec2 v=vec2(p.x,(p.y+.5)*2.8); float l=length(v); float rp=pow(.5+.5*sin(l*22.-T*13.),3.)*smoothstep(.95*e,.5*e,l)*smoothstep(0.,.1,l); o=vec4(vec3(.35,.8,1.)*rp,rp*.7);
    float up=sin(min(t*1.25,1.)*3.1416); float x=p.x/(.34+.32*e); if(abs(x)<1.){ float an=asin(x); for(int i=0;i<2;i++){ float s=i==0?1.:-1.; float base=-.5+s*.16*cos(an)*e; float tp=base+up*(.35+.62*pow(.5+.5*cos(an*7.+float(i)*3.+seed),1.5)); float m=smoothstep(.02,-.02,p.y-tp)*smoothstep(-.02,.02,p.y-base); float g=(p.y-base)/max(tp-base,.01);
      vec3 c=mix(vec3(.03,.3,.95),vec3(.5,.93,1.),g*g); c+=vec3(1)*smoothstep(.75,1.,g)*.55; o=over(o*(1.-m*0.),pm(c,m*(i==0?.6:.9))); } }
    for(int i=0;i<5;i++){ float k=float(i); vec2 g=p-vec2((k-2.)*.27,-.25+up*(1.0-.12*abs(k-2.))); float dr=smoothstep(.075,.055,length(g*vec2(1.,.8))); o=over(o,pm(mix(vec3(.1,.5,1.),vec3(.9,1.,1.),smoothstep(-.05,.06,g.y-g.x)),dr)); }`),
  // Cristal de neve: floco gigante que cresce ramo a ramo
  14: S(`float an=mod(a+.5236+T*.35,1.0472)-.5236; vec2 v=r*vec2(cos(an),abs(sin(an))); float d=max(v.y-.034,v.x-.93*e); for(int i=0;i<4;i++){ float x0=.24+.17*float(i); vec2 g=v-vec2(x0,0.); float al=dot(g,vec2(.5,.866)),pe=abs(dot(g,vec2(-.866,.5))); float ln=(.36-.05*float(i))*smoothstep(x0,x0+.25,e*1.15); if(ln>0.) d=min(d,max(pe-.026,max(-al,al-ln))); }
    d=min(d,abs(r*cos(an)-.2*e)-.022); float m=smoothstep(.012,-.008,d); float gl=exp(-max(d,0.)*13.)*.55*smoothstep(1.,.7,r); vec3 c=mix(vec3(.35,.72,1.),vec3(1.),smoothstep(.0,-.026,d)); o=vec4(vec3(.15,.5,1.)*gl,gl*.55); o=over(o,pm(c,m));`),
  // Orbe da maré: duas ondas quebrando em espiral
  15: S(`float s=(a*2.+5.5*log(r+.16)-T*5.)/6.2832; float ph=fract(s); float n=noise(vec2(a*6.,r*9.-T*5.)); float crest=.62+.1*(n-.5); float m=smoothstep(crest,crest-.05,ph)*smoothstep(.0,.12,ph)*smoothstep(.95*e,.8*e,r)*smoothstep(.03,.12,r); float g=ph/crest;
    vec3 c=mix(vec3(.01,.12,.6),vec3(.08,.66,1.),g); c+=vec3(.25,.45,.5)*smoothstep(.3,.0,abs(fract(g*3.5+n*.35)-.5)); c=mix(c,vec3(1.),smoothstep(.76+.12*n,.93,g)); o=vec4(c*m,m*.94);`),
  // Rocha: o chão racha e lajes se erguem
  16: S(`vec4 v=voro(p*2.7+seed,1.); float R1=.98*e; float h=hash(v.zw+1.7); float lift=h*.35+.65; float inr=smoothstep(R1,R1-.18,r+h*.22-.1); vec3 c=mix(vec3(.3,.17,.1),vec3(.8,.56,.34),lift*.6+.35*(p.y-p.x)*.5+.25*fbm(p*8.)); c=mix(c,vec3(.35,.72,.2),step(.62,h)*.7*smoothstep(.12,.3,v.x));
    float gap=.05+.1*smoothstep(.1,.7,t); float slab=smoothstep(gap,gap+.03,v.x); vec3 lv=mix(vec3(1.,.55,.1),vec3(1.,.95,.5),smoothstep(gap,.0,v.x)); c=mix(lv*(1.1-r*.6),c*mix(.55,1.,smoothstep(gap+.02,gap+.13,v.x)),slab); o=vec4(c*inr,inr*.95);`),
  // Esmeralda: cristais irrompem do chão em leque
  17: S(`for(int i=0;i<9;i++){ float k=float(i); float j=mod(k*5.,9.); float an=(j-4.)*.34; float g=clamp(e*1.7-hash(vec2(j,seed))*.6,0.,1.); float len=(1.55-.17*abs(j-4.)-.12*mod(j,2.))*g; vec2 v=rot(an)*(p-vec2(an*.12,-.82)); float w=.115+.03*mod(j,2.); float d=max(abs(v.x)-w,max(v.y-len+abs(v.x)*1.5,-v.y)); float m=smoothstep(.012,-.008,d)*step(.02,len);
      vec3 c=v.x<-.035?vec3(.35,1.,.55):v.x<.05?vec3(.08,.78,.36):vec3(.0,.4,.2); c+=.22*smoothstep(len-.3,len,v.y); c=mix(c,vec3(.85,1.,.9),smoothstep(.018,.0,abs(v.x+.035))*.7); c=mix(c,vec3(.0,.17,.09),smoothstep(-.03,.0,d)*.8); o=over(o,pm(c,m)); }`),
  // Folha: flor de folhas desabrochando
  18: S(`for(int L=0;L<3;L++){ float k=float(L); float g=clamp(e*1.5-k*.22,0.,1.); float n=8.-k*1.; float st=6.2832/n; float an=mod(a+k*.42+(1.-g)*1.8+T*.12,st)-st*.5; vec2 v=r*vec2(cos(an),sin(an)); float len=(.97-k*.25)*g; float u=v.x/max(len,.01); float w=.27*(1.-k*.16)*g*sin(3.1416*pow(clamp(u,0.,1.),.75)); float d=abs(v.y)-w; float m=smoothstep(.012,-.01,d)*step(u,1.);
      vec3 c=mix(vec3(.05,.36,.07),vec3(.62,.95,.2),u*.65+k*.17+(v.y>0.?.14:-.05)); c=mix(c,vec3(.93,1.,.6),smoothstep(.016,.0,abs(v.y))*.75); c=mix(c,vec3(.8,1.,.45),smoothstep(.12,.0,abs(fract(u*6.-abs(v.y)*5.)-.5))*.3); c=mix(c,vec3(.02,.17,.03),smoothstep(-.035,.0,d)*.75); o=over(o,pm(c,m)); }
    float co=smoothstep(.13*e,.1*e,r); o=over(o,pm(vec3(1.,.86,.3),co));`),
  // Redemoinho: tornado que atravessa a área
  19: S(`float k=clamp((p.y+.92)/1.75,0.,1.); float cx=.16*sin(p.y*3.-T*5.)*(1.-k*.6); float w=(.07+.62*pow(k,1.4))*e; float x=(p.x-cx)/max(w,.01); float in1=smoothstep(1.,.93,abs(x))*step(-.92,p.y)*step(p.y,.83-.12*x*x); float an=asin(clamp(x,-1.,1.)); float b=(p.y+.16*sqrt(max(1.-x*x,0.))*w*2.+x*.06)*5.5; float f=fract(b);
    vec3 c=mix(vec3(.42,.32,.85),vec3(1.),smoothstep(.02,.4,f)*(1.-smoothstep(.65,1.,f)*.8)); c*=.7+.35*cos(an+.5); float gu=noise(vec2(an*2.+T*11.+floor(b)*3.,b*2.)); c=mix(c,vec3(.55,.5,.95),smoothstep(.5,.85,gu)*.55); o=vec4(c*in1,in1*.94);
    for(int i=0;i<3;i++){ float y0=-.6+.45*float(i); vec2 v=vec2(p.x-cx,(p.y-y0)*3.6); float R2=.3+.22*float(i); float tr=pow(fract((atan(v.y,v.x)+T*8.+float(i)*2.)/-6.2832),2.); float g=smoothstep(.05,.0,abs(length(v)-R2*e))*tr*(v.y>0.?.25:1.); o=over(o,pm(vec3(.95,.93,1.),g)); }`),
  // Tempestade: nuvem que descarrega raios
  20: S(`float g=0.; float fl=step(.45,fract(T*7.+seed)); for(int i=0;i<3;i++){ float k=float(i); float s=floor(T*13.)+k*7.+seed; float y=(.35-p.y)/1.25; float jx=(noise(vec2(p.y*5.,s))-.5)*.5*y+(noise(vec2(p.y*13.,s))-.5)*.14; float x0=(k-1.)*(.24+.42*y); float on=step(0.,y)*step(y,e*1.05); g+=on*.026/(abs(p.x-x0-jx)+.012)*(k==1.?1.2:.8); }
    g=min(g,2.4); o=vec4(mix(vec3(.55,.4,1.),vec3(1.,.97,.8),smoothstep(.6,1.6,g))*g,clamp(g*.7,0.,1.))*(.75+.25*fl);
    float d=9.; for(int i=0;i<6;i++){ float k=float(i); vec2 c0=vec2((k-2.5)*.25,.42+.13*sin(k*2.3+1.)); d=min(d,length(p-c0*vec2(e,1.))-(.24+.05*sin(k*1.7))*e); } d=max(d,(.25+.05*sin(p.x*14.)-p.y)*.8); float n=fbm(p*4.+vec2(T*.7,0.)); float m=smoothstep(.03,-.03,d+(n-.5)*.1); vec3 c=mix(vec3(.3,.2,.62),vec3(1.,.98,1.),clamp((p.y-.2)*1.7+n*.45,0.,1.)); c+=vec3(.7,.6,1.)*fl*.35*smoothstep(.5,.2,p.y); o=over(o,pm(c,m));`),
  // Pluma: asas se abrindo
  21: S(`vec2 v=vec2(abs(p.x),p.y+.12-.07*sin(T*7.)*abs(p.x)); for(int L=0;L<2;L++) for(int i=0;i<7;i++){ float k=float(i); float an=mix(-.9,1.22-.33*k-.1*float(L),e); float len=(.98-.075*k)*(L==0?1.:.6)*(.4+.6*e); vec2 g=v-vec2(.05,.02-.03*k); g=vec2(g.x*cos(an)+g.y*sin(an),-g.x*sin(an)+g.y*cos(an)); g.y-=.16*g.x*g.x; float u=g.x/len; float w=.105*sqrt(clamp(u*3.,0.,1.))*sqrt(clamp((1.-u)*3.5,0.,1.)); float d=abs(g.y)-w; float m=smoothstep(.01,-.01,d)*step(0.,u)*step(u,1.);
      vec3 c=mix(vec3(.62,.5,.98),vec3(1.),clamp((L==0?.35:.75)+g.y*4.-(1.-u)*.15+.2*u,0.,1.)); c=mix(c,vec3(.42,.32,.8),smoothstep(-.022,.0,d)*.75); c=mix(c,vec3(1.,.93,.7),smoothstep(.009,.0,abs(g.y))*.6); o=over(o,pm(c,m)); }`),
};
