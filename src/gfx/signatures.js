// Animação própria de cada forma dos elementos: índice 10 + elemento*3 + forma.
// g: funções globais do shader; b: corpo que escreve `o` (cor premultiplicada).
// No corpo: p (-1..1), r, a, T, t (0..1), seed, e (surgimento com ricochete), g0 (surgimento liso).
// E.x = 0: a energia é sugada para a peça criada; E.x = 1: explosão que se desfaz.

// ---- cena 3D por raymarching: câmera, normais, reflexos de estúdio e gema com refração
const RM = (map, zoom = 1) => `
float n3(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); float a=noise2z(i.xy,f.xy,i.z),b=noise2z(i.xy,f.xy,i.z+1.); return mix(a,b,f.z); }
${map}
vec3 nrm(vec3 q){ vec2 k=vec2(1.,-1.)*.004; return normalize(k.xyy*map(q+k.xyy)+k.yyx*map(q+k.yyx)+k.yxy*map(q+k.yxy)+k.xxx*map(q+k.xxx)); }
vec3 env(vec3 d){ float y=d.y*.5+.5; vec3 c=mix(vec3(.04,.05,.1),vec3(.5,.6,.78),y*y); c+=1.7*smoothstep(.8,.93,dot(d,vec3(-.5,.7,.51))); c+=vec3(.8,.9,1.)*smoothstep(.12,.04,abs(d.x-.62))*step(-.3,d.y)*.8; c+=vec3(1.,.8,.6)*smoothstep(.85,.97,dot(d,vec3(.7,-.5,.51)))*.7; return c; }
vec4 march(vec3 ro,vec3 rd,float K){ float z=2.1,best=9.,bz=z; for(int i=0;i<54;i++){ float d=map(ro+rd*z); if(d<best){best=d;bz=z;} if(d<.0025||z>4.6) break; z+=d*K; } return vec4(ro+rd*bz,1.-smoothstep(.002,.016,best)); }
void cam(vec2 p,float tilt,out vec3 ro,out vec3 rd){ p*=${(1 / zoom).toFixed(3)}; float c=cos(tilt),s=sin(tilt); ro=vec3(0.,3.3*s,3.3*c); vec3 f=vec3(0.,-s,-c),u=vec3(0.,c,-s); rd=normalize(f*3.3+vec3(1.,0.,0.)*p.x+u*p.y); }
vec3 gem(vec3 q,vec3 rd,vec3 n,vec3 hi,vec3 lo){ vec3 k=refract(rd,n,.64); float s=.05; for(int i=0;i<11;i++){ float d=-map(q+k*s); if(d<.004) break; s+=max(d,.025); } vec3 m=-nrm(q+k*s); vec3 k2=refract(k,m,1.45); if(dot(k2,k2)<.1) k2=reflect(k,m);
  float f=.07+.93*pow(1.-max(dot(n,-rd),0.),4.); vec3 body=mix(hi,lo,clamp(s*1.3,0.,1.)); return body*(.5+env(k2)*1.7)+env(reflect(rd,n))*f*.95+hi*pow(max(dot(reflect(rd,n),vec3(-.5,.7,.51)),0.),40.)*.9+vec3(1.)*pow(max(dot(reflect(rd,n),vec3(-.5,.7,.51)),0.),180.); }
`;

const SPARK = `float gli(vec2 v,float s){ v=abs(v)/s; return exp(-(v.x*9.+v.y*1.2))+exp(-(v.y*9.+v.x*1.2)); }`;

export const SIGNATURES = {
  // Chama: vórtice de fogo, com camada de trás e da frente
  10: { g: `
vec4 flame(vec2 p,float side,float e,float t){ float y=(p.y+.86)/(1.72*max(e,.05)); if(y<0.||y>1.15) return vec4(0); float sw=.13*sin(y*5.-T*7.)*y; float w=(.24+.34*sin(min(y*1.7+.2,1.)*3.1416*.7))*(1.-smoothstep(.4,1.12,y)*.8); vec2 q=vec2((p.x-sw)/w,y);
  float x=clamp(q.x,-1.4,1.4); float an=asin(clamp(x*.7,-1.,1.))*1.5; if(side<0.) an=3.6-an; vec2 c=vec2(an*1.5+y*2.6-T*3.4,y*1.7-T*2.6+side*3.); vec2 wp=vec2(fbm(c*1.3+seed),fbm(c*1.3+7.7))-.45; float n=fbm(c+wp*1.5); float rdg=1.-abs(n*2.-.95); float f=1.-pow(abs(x),2.2)*.62; float h=(pow(rdg,1.6)*1.05+n*.35)*f-.27-.42*smoothstep(.3,1.1,y)-.6*smoothstep(.12,.0,y-.1*x*x+.05*n); h-=smoothstep(.9,1.4,abs(x))*1.2; float dt=fbm(vec2(c.x*2.6,c.y*1.5)+wp*2.4+9.); h=min(h,.62)+(dt-.47)*1.15*smoothstep(.02,.3,h); float al=smoothstep(.06,.34,h);
  vec3 col=mix(vec3(.28,.015,.02),vec3(.95,.16,.01),smoothstep(.08,.34,h)); col=mix(col,vec3(1.,.55,.04),smoothstep(.32,.5,h)); col=mix(col,vec3(1.25,1.08,.5),smoothstep(.5,.74,h)); return vec4(col*al,al*.95)*(side<0.?.8:1.); }`,
  b: `o=flame(p,-1.,e,t); o=over(flame(p,1.,e,t),o); vec2 v=vec2(p.x,(p.y+.8)*3.4); float rg=length(v); float n=fbm(vec2(atan(v.y,v.x)*2.,rg*3.-T*5.)); float fl=smoothstep(.85*e,.2*e,rg+n*.6)*(.5+n); float hg=exp(-dot(p*vec2(1.5,.95),p*vec2(1.5,.95))*2.6)*g0; o=over(o,vec4(vec3(1.,.4,.05)*fl+vec3(1.,.22,.02)*hg*.6,min(fl*.7+hg*.35,1.)));` },

  // Sol: estrela com plasma, coroa filamentar e protuberâncias
  11: { g: `
float fil(vec2 u,float r,float k){ vec2 c=u*k+vec2(seed,0.); float n=fbm(c+u*r*1.2-T*.35)+.5*noise(u*k*3.+T*.8); return n; }`,
  b: `float R0=.36*e; float s=r/max(R0,.01); vec2 u=p/max(r,.01); 
    float f=fil(u,r,2.6); float co=exp(-max(s-1.,0.)*(2.9-1.9*f)); float ray=pow(clamp(fil(rot(T*.12)*u,r*.25,11.)-.22,0.,1.),3.)*2.*exp(-max(s-1.,0.)*1.5); float cr=(co*.72+ray)*smoothstep(1.,.72,r)*step(.98,s);
    vec3 cc=mix(vec3(.85,.09,.01),vec3(1.,.6,.1),smoothstep(.1,.75,cr)); cc=mix(cc,vec3(1.3,1.05,.6),smoothstep(.7,1.15,cr)); float ca=smoothstep(.02,.6,cr); o=vec4(cc*ca,ca*.9);
    for(int i=0;i<3;i++){ float an=float(i)*2.3+seed+T*.25; vec2 c=vec2(cos(an),sin(an))*R0*1.02; vec2 q=(p-c)*mat2(cos(an),sin(an),-sin(an),cos(an)); float ra=(.17+.05*sin(T*3.+float(i)*2.))*e; float d=abs(length(q*vec2(.8,1.))-ra)+.004-.014*noise(vec2(atan(q.y,q.x)*4.-T*6.,float(i))); float m=smoothstep(.03,-.005,d)*step(R0*.97,r); o=over(vec4(vec3(1.2,.55,.12)*m,m),o); }
    if(s<1.02){ float z=sqrt(max(1.-s*s,0.)); vec3 n=vec3(p/max(R0,.01),z); vec2 m=vec2(atan(n.x,n.z)*1.+T*.45,asin(clamp(n.y,-1.,1.))); vec2 w=vec2(fbm(m*4.+T*.5),fbm(m*4.-T*.4+5.)); float g=fbm(m*3.4+w*1.7); float cell=1.-voro(m*7.+w*2.,T*2.).x; vec3 c=mix(vec3(.9,.16,.01),vec3(1.,.62,.08),smoothstep(.25,.6,g)); c=mix(c,vec3(1.25,1.,.55),smoothstep(.52,.78,g+cell*.12)); c*=.62+.5*z; c+=vec3(1.,.45,.1)*pow(1.-z,2.5)*.9; float al=smoothstep(1.02,.98,s); o=over(vec4(c*al,al),o); }` },

  // Rubi: brilhante lapidado girando, com fogo aceso por dentro
  12: { g: RM(`
float SC; mat2 RY,RX;
float map(vec3 q){ q/=SC; q.yz=RX*q.yz; q.xz=RY*q.xz; float a=atan(q.z,q.x),l=length(q.xz); float a1=mod(a+.3927,.7854)-.3927,a2=mod(a,.7854)-.3927; vec2 v=vec2(l*cos(a1),q.y),w=vec2(l*cos(a2),q.y); float d=max(q.y-.34,v.x-.74); d=max(d,dot(v,vec2(.64,.768))-.61); d=max(d,dot(w,vec2(.48,.877))-.575); d=max(d,dot(v,vec2(.74,-.673))-.6); d=max(d,dot(w,vec2(.82,-.572))-.665); return d*SC; }`, 1.02),
  b: `SC=max(e,.05)*.98; RY=rot(T*2.6+seed); RX=rot(-.62+.12*sin(T*2.)); vec3 ro,rd; cam(p,.12,ro,rd); vec4 h=march(ro,rd,.92); float au=fbm(vec2(p.x*3.+seed,p.y*2.4-T*2.8)); float hl=smoothstep(.98,.3,r+(au-.5)*.55)*e; o=vec4(fireRamp(hl*.75)*hl,hl*.55);
    if(h.w>0.){ vec3 n=nrm(h.xyz); vec3 k=refract(rd,n,.64); vec3 iq=h.xyz+k*.35; float f=fbm(vec2(iq.x*4.+iq.z*3.,iq.y*4.-T*2.2)); vec3 c=gem(h.xyz,rd,n,vec3(1.,.13,.1),vec3(.75,.0,.06)); c+=fireRamp(smoothstep(.4,.8,f))*smoothstep(.5,.75,f)*.55; o=over(vec4(c*h.w,h.w),o); }` },

  // Gota: coroa de água em 3D
  13: { g: RM(`
float UP,RA; 
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float map(vec3 q){ q.y+=.46; float l=length(q.xz),a=atan(q.z,q.x); float lob=.5+.5*cos(a*9.+seed); float ht=UP*(.3+.42*lob*lob)+.015; float y=clamp(q.y/max(ht,.02),0.,1.); float rr=RA*(1.+.42*y*y); float d=abs(l-rr)-(.055-.028*y); d=smax(d,q.y-ht,.07); d=smax(d,-q.y-.05,.04);
  float rip=.022*sin(l*24.-T*14.)*smoothstep(.95,.3,l); float pool=smax(max(q.y-rip,-q.y-.07),l-min(.35+RA*1.1,.93),.05); d=smin(d,pool,.09); float ac=mod(a+seed/9.+.349,.698)-.349; vec3 b=vec3(l*cos(ac)-RA*1.62,q.y-UP*.98,l*sin(ac)); d=smin(d,length(b)-.062,.05); float c2=length(q-vec3(0.,UP*.62,0.))-.13*UP; float st=max(l-.045*(1.3-q.y),max(q.y-UP*.6,-q.y)); return smin(d,smin(c2,st,.1),.07); }`, 1.04),
  b: `UP=sin(min(t*1.45+.04,1.)*3.1416)*.98; RA=.2+.36*g0; vec3 ro,rd; cam(p,.42,ro,rd); vec4 h=march(ro,rd,.62); o=vec4(0);
    if(h.w>0.){ vec3 n=nrm(h.xyz); float fr=.05+.95*pow(1.-max(dot(n,-rd),0.),3.); vec3 k=refract(rd,n,.75); vec3 c=mix(vec3(.0,.14,.6),vec3(.08,.66,1.05),clamp(.35+h.y*.9+n.y*.35,0.,1.)); c+=vec3(.1,.55,.75)*pow(1.-max(dot(n,-rd),0.),1.5); c+=vec3(.25,.7,.9)*smoothstep(.5,1.,env(k).g)*.35; c=mix(c,env(reflect(rd,n))*vec3(.85,.97,1.1),fr*.75); c+=pow(max(dot(reflect(rd,n),vec3(-.5,.7,.51)),0.),70.)*1.3; o=vec4(c*h.w,h.w*.95); }` },

  // Cristal de neve: floco esculpido em gelo, com relevo e reflexos
  14: { g: `
float fl(vec2 p,float e){ float r=length(p),an=mod(atan(p.y,p.x)+.5236,1.0472)-.5236; vec2 v=r*vec2(cos(an),abs(sin(an))); float d=max(v.y-.045+.018*v.x,v.x-.9*e); for(int i=0;i<4;i++){ float x0=.27+.165*float(i); vec2 g=v-vec2(x0,0.); float al=dot(g,vec2(.55,.835)),pe=abs(dot(g,vec2(-.835,.55))); float ln=(i==1?.3:i==0?.17:.24-.05*float(i))*smoothstep(x0,x0+.22,e*1.12); d=min(d,ln>0.?max(pe-.033+.03*al,max(-al,al-ln)):9.); }
  float hx=r*cos(an); d=min(d,abs(hx-.2*e)-.03); d=min(d,hx-.095*e); return min(d,max(abs(hx-.47*e)-.012,v.y-.13)); }
vec3 ice(vec2 p,float e,float d){ vec2 k=vec2(.012,0.); float hh=.05; vec3 n=normalize(vec3((min(fl(p+k,e),0.)-min(fl(p-k,e),0.)),(min(fl(p+k.yx,e),0.)-min(fl(p-k.yx,e),0.)),.012)); vec3 rf=reflect(vec3(0.,0.,-1.),n); float sw=T*1.8; float l=max(dot(n,normalize(vec3(cos(sw)*.6,.7,.6))),0.); float s=pow(max(dot(rf,normalize(vec3(cos(sw)*.7,.6,.5))),0.),14.); vec3 c=mix(vec3(.12,.42,.95),vec3(.82,.97,1.05),l); c+=s*vec3(1.1); c+=vec3(.35,.6,.9)*smoothstep(.45,.75,noise(p*9.+n.xy*3.))*.45; return c+vec3(.6,.85,1.)*smoothstep(-.016,.0,d)*.6; }`,
  b: `vec2 q=rot(T*.5+(1.-g0)*2.5)*p; float ti=.93+.07*sin(T*2.4); q.x/=ti; vec2 q2=rot(-T*.35)*p*1.45; float d2=fl(q2,e*.9); float m2=smoothstep(.014,-.01,d2)*.55; float gl=exp(-max(fl(q,e),0.)*9.)*smoothstep(1.,.55,r); vec4 v=voro(p*6.+seed,0.); float fr=smoothstep(.09,.0,v.x)*smoothstep(e,.3*e,r)*.4; o=vec4(vec3(.06,.4,1.)*(gl*.6+fr),gl*.4+fr*.4); o=over(vec4(vec3(.12,.45,.95)*m2,m2),o); float d=fl(q,e); float m=smoothstep(.01,-.008,d); o=over(vec4(ice(q,e,d)*m,m),o);
    for(int i=0;i<6;i++){ float k=float(i); vec2 c=hash2(vec2(k,seed))*1.5-.75; float tw=pow(max(sin(T*4.+k*2.1),0.),6.); o+=vec4(.8,.95,1.,.4)*gli(p-c*e,.09)*tw; }` },

  // Orbe da maré: redemoinho de mar com relevo, cristas e espuma
  15: { g: `
float arm(vec2 q){ float l=length(q); float s=atan(q.y,q.x)*2.+6.5*log(l+.12)-T*6.; float ph=fract(s/6.2832); float cr=pow(ph,2.2)*smoothstep(1.,.93,ph); return cr*(.55+.45*l)+.16*fbm(q*5.+rot(T*1.2)*vec2(1.,0.))-.55*exp(-l*l*14.); }`,
  b: `vec2 q=vec2(p.x,p.y/.8); float l=length(q); float n0=noise(p/max(r,.01)*2.6+vec2(T*1.5+seed,0.)); float R1=.93*e-.1*n0; float m=smoothstep(R1,R1-.1,l); vec2 k=vec2(.018,0.); float h=arm(q); vec3 n=normalize(vec3(arm(q-k)-arm(q+k),arm(q-k.yx)-arm(q+k.yx),.085)); float df=max(dot(n,normalize(vec3(-.5,.65,.6))),0.); float sp=pow(max(dot(reflect(vec3(0.,0.,-1.),n),normalize(vec3(-.5,.65,.6))),0.),22.);
    vec3 c=mix(vec3(.0,.05,.32),vec3(.0,.42,.95),smoothstep(-.1,.55,h)); c=mix(c,vec3(.15,.85,1.),smoothstep(.4,.85,h)*.8); c*=.5+.75*df; c+=sp*vec3(.85,.97,1.)*.85; float fo=smoothstep(.5,.82,h+.35*(fbm(q*11.+T)-.5)); float bub=1.-smoothstep(.0,.35,voro(q*13.,T*2.).y); c=mix(c,vec3(.93,1.,1.)*(.8+.25*df),fo*(.65+.35*bub)); c=mix(c,vec3(.0,.02,.14),exp(-l*l*42.)*.8); c=mix(c,vec3(.9,1.,1.),smoothstep(R1-.2,R1-.04,l)*.6); o=vec4(c*m,m*.97);` },

  // Rocha: lajes explodem de uma fenda de lava
  16: { g: RM(`
vec3 BP[7]; mat3 BR[7]; float BS[7];
float map(vec3 q){ float d=9.; for(int i=0;i<7;i++){ vec3 v=q-BP[i]; float s=BS[i]; float b=length(v)-s*1.35; if(b>.25){ d=min(d,b); continue; } v=BR[i]*v; vec3 u=abs(v); float k=max(max(u.x,u.y*1.15),u.z)-s*.86; k=max(k,(u.x+u.y+u.z)*.577-s*(1.02)); k=max(k,dot(v,vec3(.7,.35,-.62))-s*.78); k=max(k,dot(v,vec3(-.42,.6,.68))-s*.8); d=min(d,k); } return d; }`, 1.02),
  b: `float u=min(t*1.25,1.); for(int i=0;i<7;i++){ float k=float(i); float an=k*.898+seed; float h=hash(vec2(k,seed)); float rd0=(i==0?0.:.36+.24*h)*g0; float up=(i==0?.62:.28+.4*h)*sin(min(u*1.05+.08*h,1.)*3.1416); BP[i]=vec3(cos(an)*rd0,-.34+up,sin(an)*rd0*.8); BS[i]=(i==0?.27:.13+.09*h)*min(e*1.2,1.05); float w=T*(1.2+2.*h)+k; float c=cos(w),s=sin(w); BR[i]=mat3(c,0.,s,0.,1.,0.,-s,0.,c)*mat3(1.,0.,0.,0.,cos(w*.7),-sin(w*.7),0.,sin(w*.7),cos(w*.7)); }
    vec2 v=vec2(p.x,(p.y+.42)*2.3); float l=length(v); vec4 vo=voro(v*3.1+seed,1.); float rg=l+.22*(hash(vo.zw)-.5); float in1=smoothstep(.95*g0,.95*g0-.14,rg); float hot=smoothstep(.95,.05,l); float gap=.05+.16*hot; float cr=smoothstep(gap,gap*.25,vo.x); vec3 so=mix(vec3(.2,.11,.07),vec3(.5,.32,.2),hash(vo.zw+3.))*(.7+.5*fbm(v*7.)); so*=mix(.45,1.1,smoothstep(gap,gap+.16,vo.x)); vec3 lv=mix(vec3(1.,.2,.02),vec3(1.4,.95,.35),hot*smoothstep(gap,.0,vo.x)); o=vec4(mix(so+vec3(1.,.3,.05)*hot*.28,lv,cr)*in1,in1*.95); float co=exp(-abs(p.x)*5.5/(1.2+p.y))*smoothstep(-.5,-.3,p.y)*smoothstep(.75,-.4,p.y)*(.6+.6*fbm(vec2(p.x*5.,p.y*3.-T*4.)))*(1.-smoothstep(.35,.8,t)); o+=vec4(1.,.42,.08,.35)*co*.9;
    vec3 ro,rd; cam(p,.4,ro,rd); vec4 h=march(ro,rd,.95); if(h.w>0.){ vec3 n=nrm(h.xyz); int id=0; float bd=9.; for(int i=0;i<7;i++){ float d=length(h.xyz-BP[i])-BS[i]; if(d<bd){bd=d;id=i;} } vec3 lq=BR[id]*(h.xyz-BP[id])/BS[id]; float g=n3(lq*3.5+float(id)*5.)*.6+n3(lq*9.)*.4; vec3 c=mix(vec3(.26,.15,.1),vec3(.7,.48,.31),g); c=mix(c,vec3(.3,.62,.14)*(.7+.6*g),smoothstep(.45,.6,(BR[id]*n).y+.35*g-.1)*step(.2,hash(vec2(float(id),2.)))); float df=max(dot(n,normalize(vec3(-.5,.75,.55))),0.); c*=.24+1.45*df; c+=vec3(1.,.36,.06)*pow(max(-n.y*.75+.3,0.),1.5)*.9*(1.-smoothstep(.5,.95,t)); float ve=abs(n3(lq*2.6+9.)-.5); c+=vec3(1.3,.5,.08)*smoothstep(.045,.0,ve)*.9; c+=vec3(1.,.9,.7)*pow(1.-max(dot(n,-rd),0.),4.)*.35; o=over(vec4(c*h.w,h.w),o); }` },

  // Esmeralda: drusa 3D rompe a terra, com refração
  17: { g: RM(`
vec3 U[7],EA[7],EB[7],PB[7]; float HT[7],WD[7];
float cry(vec3 q){ float d=9.; for(int i=0;i<7;i++){ if(HT[i]<.03) continue; vec3 v=q-PB[i]; float h=dot(v,U[i]); float x=abs(dot(v,EA[i])),y=abs(dot(v,EB[i])); float hx=max(x*.866+y*.5,y)-WD[i]; float k=max(hx,max((hx+(h-HT[i]+WD[i]*1.5)*.62)*.85,-h-.1)); d=min(d,k); } return d; }
float soil(vec3 q){ q.y+=.62; float l=length(q.xz); return (q.y-.17*exp(-l*l*5.)+.32*l*l-.09*n3(q*6.)-.03*n3(q*15.))*.7; }
float map(vec3 q){ return min(cry(q),max(soil(q),length(q+vec3(0.,.62,0.))-.72*SO)); }`.replace('vec3 U[7]', 'float SO; vec3 U[7]'), 1.0),
  b: `SO=max(min(g0*1.15,1.),.02); for(int i=0;i<7;i++){ float k=float(i); float an=k*1.047+.35+.25*sin(T*.9); float tl=i==0?.06:.42+.16*hash(vec2(k,3.)); U[i]=normalize(vec3(cos(an)*tl,1.,sin(an)*tl)); EA[i]=normalize(cross(U[i],vec3(sin(k*2.),.1,cos(k*2.)))); EB[i]=cross(U[i],EA[i]); PB[i]=vec3(cos(an),0.,sin(an))*(i==0?0.:.17)+vec3(0.,-.6,0.); float tt=clamp((t-.03-.022*k)*5.,0.,1.); float tc=tt-1.; float gr=1.+2.6*tc*tc*tc+1.6*tc*tc; HT[i]=(i==0?1.32:.62+.36*hash(vec2(k,5.)))*gr; WD[i]=(i==0?.165:.095+.045*hash(vec2(k,7.)))*min(gr,1.); }
    float gl=exp(-dot(p*vec2(1.,.8)-vec2(0.,.05),p*vec2(1.,.8)-vec2(0.,.05))*3.4)*g0; float ry=pow(noise(vec2(atan(p.x,p.y+.7)*7.+T*.5,seed)),2.)*smoothstep(1.,.2,r); o=vec4(vec3(.05,.85,.35)*(gl*.5+ry*.5*g0),gl*.4); vec3 ro,rd; cam(p,.24,ro,rd); vec4 h=march(ro,rd,.9);
    if(h.w>0.){ vec3 n=nrm(h.xyz); vec3 c; if(cry(h.xyz)<soil(h.xyz)+.003){ c=gem(h.xyz,rd,n,vec3(.1,1.,.42),vec3(.0,.2,.12)); c*=.72+.5*smoothstep(-.3,.5,dot(n,vec3(-.6,.5,.6))); c+=vec3(.15,1.,.4)*smoothstep(-.1,-.62,h.y)*.55; float sw=smoothstep(.07,.0,abs(h.y+h.x*.35+.9-fract(T*.75)*2.6)); c+=vec3(.7,1.,.8)*sw*.5; } else { float g=n3(h.xyz*9.); c=mix(vec3(.17,.09,.05),vec3(.55,.35,.2),g); c=mix(c,vec3(.24,.55,.1),smoothstep(.62,.85,n.y+.25*g)*.7); c*=.35+.9*max(dot(n,normalize(vec3(-.5,.75,.5))),0.); c+=vec3(.1,.8,.3)*exp(-length(h.xz)*4.)*.45; } o=over(vec4(c*h.w,h.w),o); }` },

  // Folha: ciranda de folhas em hélice em volta de um broto de luz
  18: { g: `
vec4 leaf(vec2 q,float s,float fl,float sh){ q/=s; q.y/=max(abs(fl),.13); float u=q.x*.5+.5; if(u<0.||u>1.||abs(q.y)>.6) return vec4(0); float w=.46*sin(3.1416*pow(u,.72))*(1.-.2*u); q.y+=.09*sin(u*3.14); float d=abs(q.y)-w; float m=smoothstep(.03,-.03,d); float vn=smoothstep(.05,.0,abs(fract(u*6.-abs(q.y)*3.2)-.5)*.35); vec3 c=mix(vec3(.03,.3,.05),vec3(.5,.9,.14),clamp(.3+u*.4+(q.y*sign(fl)>0.?.25:-.08),0.,1.)); c=mix(c,vec3(.85,1.,.5),max(smoothstep(.035,.0,abs(q.y))*.8,vn*.25)); c+=vec3(.9,1.,.6)*pow(max(1.-length(q-vec2(-.1,.14))*2.2,0.),2.)*.6; c*=mix(.5,1.,smoothstep(.0,-.12,d)); return vec4(c*sh*m,m); }`,
  b: `o=vec4(0); float gl=exp(-r*r*7.)*g0; o=vec4(vec3(.45,1.,.2)*gl*.8,gl*.5);
    for(int S=0;S<2;S++){ for(int i=0;i<13;i++){ float k=float(i); float h=k/12.; float an=k*2.4+T*4.2+seed; float dz=sin(an); if((S==0)!=(dz<0.)) continue; float ra=(.3+.5*sin(3.1416*(.18+.7*h)))*e; vec2 c=vec2(cos(an)*ra,(h*1.45-.74)*e+.13*dz); float ro=an*1.+1.2*sin(T*3.+k); vec2 q=rot(-(.5*cos(an)+.6*sin(ro)))*(p-c); vec4 lf=leaf(q,(.2+.07*hash(vec2(k,2.)))*(1.+.28*dz)*min(e,1.),cos(T*5.+k*1.7),.62+.38*(dz*.5+.5)); o=over(lf,o); }
      if(S==0){ for(int j=0;j<2;j++){ float y=p.y/.8; float ph=y*4.6+T*4.2+float(j)*3.14; float x=cos(ph)*(.26+.36*(1.-y*y))*e; float w=.018+.016*sin(ph); float d=abs(p.x-x)/(1.+abs(sin(ph))*2.); float v=smoothstep(w,.0,d)*smoothstep(.95*e,.7*e,abs(y)); o=over(vec4(vec3(.7,1.2,.35)*v,v*.8),o); }
        float an=a+T*.8; float pt=.17*e*(1.+.38*cos(an*6.)); float m=smoothstep(pt,pt-.03,r); vec3 c=mix(vec3(1.2,1.1,.5),vec3(1.,.62,.78),smoothstep(.03,.17,r))*(.75+.35*cos(an*6.)); o=over(vec4(c*m,m),o); } }` },

  // Redemoinho: tornado volumétrico, com camada de trás e da frente
  19: { g: `
vec4 fun(vec2 p,float side,float e){ float k=clamp((p.y+.9)/1.72,0.,1.); float cx=(.17*sin(p.y*2.7-T*4.6)+.04*sin(p.y*8.-T*9.))*(1.-k*.55); float w=(.075+.6*pow(k,1.5)+.05*noise(vec2(p.y*7.-T*3.,seed)))*e; float x=(p.x-cx)/max(w,.01); float yy=p.y+side*sqrt(max(1.-x*x,0.))*w*-.24; float k2=(yy+.9)/1.72; if(abs(x)>1.12||k2<0.||k2>1.03) return vec4(0); float an=asin(clamp(x,-1.,1.)); if(side<0.) an=3.1416-an; vec2 c=vec2(an*.9-T*7.5*(1.35-.5*k),yy*7.-an*.35); float n=fbm(vec2(c.x*.8,c.y)); float st=fbm(vec2(c.x*1.4+3.,c.y*2.6+n*1.5)); float dn=smoothstep(.25,.62,st*.65+n*.5); float bnd=.5+.5*sin(c.y*1.7+n*4.+c.x*.6); dn*=.55+.6*bnd; float ed=smoothstep(1.12,.72,abs(x)+.3*(n-.4)); float rim=pow(abs(x),3.); float lt=side>0.?.5+.5*cos(an+.75):.35; vec3 col=mix(vec3(.25,.19,.6),vec3(.97,.96,1.),clamp(dn*lt*1.25+rim*.18,0.,1.)); float al=clamp(dn*.95+.32+rim*.25,0.,1.)*ed*smoothstep(1.03,.96,k2)*smoothstep(0.,.05,k2); return vec4(col*al,al*(side>0.?.92:.85)); }`,
  b: `o=over(fun(p,1.,e),fun(p,-1.,e)); vec2 v=vec2(p.x-.1*sin(T*4.),(p.y+.8)*3.); float l=length(v); float du=fbm(vec2(atan(v.y,v.x)*1.5+T*4.,l*4.-T*2.))*smoothstep(.75*e,.15,l); o=over(o,vec4(vec3(.8,.76,.95)*du,du*.8));
    for(int i=0;i<9;i++){ float k=float(i); float y0=-.65+.17*k; float an=T*(6.+hash(vec2(k,1.))*3.)+k*2.; float ra=(.16+.6*pow((y0+.9)/1.72,1.4))*1.22*e; vec2 c=vec2(cos(an)*ra,y0+sin(an)*ra*.26); float m=smoothstep(.032,.016,length((p-c)*vec2(1.,1.5)))*(sin(an)<0.?1.:.35); o=over(vec4(vec3(.45,.36,.75)*m,m),o); }` },

  // Tempestade: cúmulo com volume, relâmpago interno e raios ramificados
  20: { g: `
float cl(vec2 p,float e){ float d=9.; for(int i=0;i<7;i++){ float k=float(i); vec2 c=vec2((k-3.)*.2,.36+.17*cos((k-3.)*.62)+.05*sin(k*2.7+T)); d=min(d,length((p-c*vec2(e,1.))*vec2(1.,1.08))-(.27+.09*cos((k-3.)*.7))*e); } float f=fbm(p*3.6+vec2(T*.35,seed))*.6+fbm(p*8.-vec2(T*.5,0.))*.3; return -d+(f-.46)*.42-smoothstep(.2,.02,p.y+.04*sin(p.x*9.))*.4; }
float blt(vec2 p,float s,vec2 a,vec2 b,float am){ vec2 d=b-a; float l=length(d); d/=l; vec2 v=p-a; float x=dot(v,d); if(x<0.||x>l) return 0.; float y=dot(v,vec2(-d.y,d.x)); float u=x/l; float j=((noise(vec2(u*5.,s))-.5)+(noise(vec2(u*13.,s+3.))-.5)*.5+(noise(vec2(u*29.,s+5.))-.5)*.22)*am*sin(u*3.1416*.93+.1); return .021/(abs(y-j)+.008); }`,
  b: `float bt=floor(T*9.); float fl=step(.35,hash(vec2(bt,seed))); float dc=pow(1.-fract(T*9.),.7); float str=smoothstep(.1,.16,t); vec2 a0=vec2((hash(vec2(bt,1.))-.5)*.5,.22); vec2 b0=vec2((hash(vec2(bt,2.))-.5)*.9,-.82); float g=blt(p,bt,a0,b0,.42); vec2 m0=mix(a0,b0,.45); g+=.55*blt(p,bt+7.,m0,m0+vec2(.42,-.4),.25)+.55*blt(p,bt+11.,mix(a0,b0,.25),mix(a0,b0,.25)+vec2(-.45,-.35),.25); vec2 a1=vec2((hash(vec2(bt,5.))-.5)*1.,.2); g+=.7*blt(p,bt+17.,a1,vec2(a1.x*1.4,-.55),.3); g=min(g*str*(.35+.65*dc),2.6); vec3 bc=mix(vec3(.42,.25,1.),vec3(1.4,1.3,1.5),smoothstep(.35,1.5,g)); o=vec4(bc*g*.85,clamp(g*.8,0.,1.)); float im=exp(-dot((p-b0)*vec2(1.6,4.),(p-b0)*vec2(1.6,4.))*7.)*str*dc; o+=vec4(.75,.6,1.3,.6)*im;
    float d=cl(p,e); float al=smoothstep(-.03,.07,d); if(al>0.){ float d2=cl(p+vec2(-.05,.075),e); float lt=clamp(.5+(d-d2)*4.2,0.,1.); vec3 c=mix(vec3(.13,.1,.34),vec3(.95,.92,1.),lt*(.45+.75*smoothstep(.1,.62,p.y))); vec2 fp=vec2(a0.x,.3); float gl=exp(-dot(p-fp,p-fp)*9.)*fl*dc*str; c+=vec3(.75,.6,1.35)*gl*(.5+d*2.2); c+=vec3(.5,.4,.9)*smoothstep(.08,.0,d)*.25; o=over(vec4(c*al,al*.97),o); }` },

  // Pluma: asas de luz que batem e se abrem
  21: { g: `
vec4 fea(vec2 g,float L,float w,float sh){ float u=g.x/L; if(u<0.||u>1.) return vec4(0); g.y-=.14*g.x*g.x/L; float ww=w*pow(sin(3.1416*pow(u,.62)),.6)*(1.-.25*u); float br=.01*sin(u*40.)*u; float d=abs(g.y)-ww-br*.4; float m=smoothstep(.008,-.008,d); float side=g.y>0.?1.:.72; float barb=.95+.05*sin((u*L-abs(g.y)*.8)*150.); vec3 c=mix(vec3(.42,.3,.95),vec3(1.05,1.03,1.12),clamp(u*.75+.18,0.,1.)*side)*barb*sh; c=mix(c,vec3(1.2,1.12,.9),smoothstep(.009,.002,abs(g.y))*.8*(1.-u*.6)); c*=mix(.55,1.,smoothstep(.0,-.02,d)); return vec4(c*m,m); }`,
  b: `float fp=sin(T*8.)*.5; vec2 v=vec2(abs(p.x),p.y+.16); v.y-=.16*fp*v.x; v.x/=.94-.1*fp; float hl=exp(-r*r*4.)*g0; float ra=pow(noise(vec2(a*6.+T*.3,seed)),2.)*smoothstep(1.,.1,r); o=vec4(vec3(.62,.5,1.)*(hl*.7+ra*.6*g0),hl*.45);
    for(int L=0;L<3;L++){ float l=float(L); for(int i=0;i<9;i++){ float k=float(i)/8.; float op=mix(-1.1,1.28-1.95*k,clamp(e*1.1-.08*l,0.,1.1)); vec2 sh=vec2(.05+.2*(1.-k)*(1.-l*.2),.05+.13*(1.-k)); float c=cos(op),s=sin(op); vec2 g=v-sh; g=vec2(g.x*c+g.y*s,-g.x*s+g.y*c); float len=(L==0?.8-.34*k:L==1?.5-.2*k:.27-.08*k)*min(e,1.05); o=over(fea(g,len,.1-.014*l,.78+.13*l),o); } }
    float bd=smoothstep(.085,.05,length((p+vec2(0.,.05))*vec2(1.,.55)))*g0; o=over(vec4(vec3(1.25,1.15,1.3)*bd,bd),o);
    for(int i=0;i<5;i++){ float k=float(i); vec2 c=vec2(sin(k*2.4+seed)*.7,fract(k*.37+T*.45)*1.6-.8); o+=vec4(.9,.85,1.,.3)*gli(p-c,.08)*pow(max(sin(T*5.+k*2.),0.),4.); }` },
};

export const signature = (HEAD, LIB, { g, b }) => HEAD + LIB + `
in vec2 p; out vec4 o; uniform float T,t,seed; uniform vec3 C; uniform vec2 E;
float noise2z(vec2 i,vec2 f,float z){ i+=z*vec2(37.,17.); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
${SPARK}
${g}
void main(){ vec2 P=p; { vec2 p=P; float x=smoothstep(.72,1.,t); if(E.x<.5){ float k=1.-.94*x*x; p=rot(x*x*3.)*p/k; } else p/=1.+x*.18;
  float r=length(p),a=atan(p.y,p.x); o=vec4(0); if(r>1.02) return; float tt=min(t*3.6,1.); float g0=1.-pow(1.-tt,3.); float tb=tt-1.; float e=max(1.+2.4*tb*tb*tb+1.4*tb*tb,.02);
  ${b}
  o*=smoothstep(1.,.93,r);
  if(E.x<.5) o.rgb+=C*x*1.2*o.a; else { float n=fbm(p*4.5+seed)*.8+.1; float c=smoothstep(x*1.1-.12,x*1.1,n); o.rgb+=C*1.6*o.a*smoothstep(.16,.0,n-x*1.1)*step(.01,x); o*=mix(1.,c,step(.01,x)); }
  float hb=exp(-r*r*3.2)*.5*g0*(1.-x); o+=vec4(C*.03*hb,hb)*(1.-min(o.a,1.)); // halo escuro: destaca a luz de qualquer fundo
}}`;
