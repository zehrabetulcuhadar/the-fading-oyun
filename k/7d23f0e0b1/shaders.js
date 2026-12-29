export const CANK=`
uniform vec3 uCn,uSi[4];
float canS(vec2 p,vec3 s){return smoothstep(s.z,s.z*.55,distance(p,s.xy));}
float canK(vec2 p){vec4 s=vec4(canS(p,uSi[0]),canS(p,uSi[1]),canS(p,uSi[2]),canS(p,uSi[3]));s.xy=max(s.xy,s.zw);return max(max(smoothstep(uCn.z-10.,uCn.z+10.,distance(p,uCn.xy)),step(uCn.z,-10.)),max(s.x,s.y));}
`;export const LIGHT=`
#ifndef BEAM_N
#define BEAM_N 14
#endif
precision highp float;precision highp sampler2D;
`+CANK+`#define PI 3.14159265
uniform float uT,uSig,uFlashI,uRefl,uJit,uFoto;uniform vec3 uCam;
uniform vec4 uLP[4];uniform vec3 uLC[4];uniform vec4 uPl;uniform vec4 uK0;   /* uK0: kot dokusu başlangıcı ve boyu */
uniform sampler2D uLT,uIX,uGA,uHT;uniform highp sampler3D uHV;
uniform vec3 uLan;uniform float uLanI;
uniform vec4 uSim;   /* şimşek: geldiği yön ve o anki parlaklığı (simsek.js) */
uniform vec3 uFP,uFD,uPr;uniform mat4 uFM;uniform sampler2D uFS,uN1,uN2;
/* gece loştur: gökten gelen ışık yalnız biçimleri seçtirir, ayrıntıyı fener ve lambalar gösterir */
const float LP=.58;const vec3 SKYC=vec3(.104,.134,.154);const vec3 LANC=vec3(1.,.55,.2)*1.5;const vec3 FLC=vec3(1.,.89,.70)*21.;
const float KL=LAMP_K;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
/* gürültü önceden hesaplanmış iki dokudan okunur: her çağrı tek örnek */
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uN1,(i+f+.5)/256.,0.).r;}
float fbm(vec2 p){return textureLod(uN2,p/64.,0.).r;}
vec3 skyBase(vec3 d){float y=clamp(d.y,0.,1.);vec3 c=mix(vec3(.0116,.0156,.0186),vec3(.0068,.0093,.0113),pow(y,.42));
  return c*(1.+.35*exp(-pow(abs(atan(d.x,-d.z))*1.6,2.)))+vec3(.027,.035,.050)*uSim.w*(.35+1.5*pow(max(dot(normalize(d+vec3(0.,1e-4,0.)),uSim.xyz),0.),5.));}
/* el fenerinin konisi: parlak göbek + halka + zayıf saçılma */
float cone(float c){float a=acos(clamp(c,-1.,1.));float s=smoothstep(.30,.10,a);return mix(s*s*.62+exp(-a*a*95.)*1.35+.05*smoothstep(.62,.2,a),.85*smoothstep(.80,.12,a),uFoto);}   /* uFoto: fotoğraf makinesinin geniş flaşı */
float flashShadow(vec3 P){vec4 q=uFM*vec4(P,1.);if(q.w<=0.)return 1.;vec3 s=q.xyz/q.w*.5+.5;if(any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.))))return 1.;
  vec2 n=vec2(textureSize(uFS,0)),t=s.xy*n-.5,b=floor(t),f=t-b;float z=s.z-.0002;ivec2 I=ivec2(b);   /* çift doğrusal 3x3: kenar yumuşak, desen yok */
  float r=0.;for(int y=0;y<3;y++)for(int x=0;x<3;x++){float w=(x==0?1.-f.x:x==1?1.:f.x)*(y==0?1.-f.y:y==1?1.:f.y);r+=w*step(z,texelFetch(uFS,I+ivec2(x,y),0).r);}return r*.25;}
/* noktasal ışığın ışın boyunca sisten saçtığı ışık: kapalı integral, gürültüsüz */
float scat(vec3 ro,vec3 rd,float D,vec3 L){vec3 q=ro-L;float b=dot(rd,q),c=dot(q,q);float s=inversesqrt(max(c-b*b,.012));return s*(atan((D+b)*s)-atan(b*s));}
vec3 fog(vec3 col,vec3 ro,vec3 rd,float D){
  float n=.75+.5*vn(rd.xy*3.+vec2(uT*.03,0.)+ro.xz*.1);float hf=mix(1.,.42,clamp((ro.y+rd.y*min(D,30.))*.09,0.,1.));float sg=uSig*n*hf;
  float T=exp(-sg*D);vec3 c=col*T+skyBase(vec3(rd.x,max(rd.y,.02),rd.z))*(1.-T);
  for(int i=0;i<4;i++){if(uLP[i].w<=0.)continue;float d=distance(ro,uLP[i].xyz);c+=uLC[i]*vec3(.98,.84,.62)*uLP[i].w*KL*scat(ro,rd,D,uLP[i].xyz)*.0019*exp(-uSig*1.0*d)*n;}
  c+=LANC*uLanI*scat(ro,rd,D,uLan)*.0065*exp(-uSig*.8*distance(ro,uLan));
#ifndef NOBEAM
  if(uFlashI>0.&&uRefl+uFoto<.5){vec3 q=ro-uFP;float m=min(D,14.),dv=dot(rd,uFD),qa=dot(q,uFD),rq=dot(rd,q);const float c2=.8888;   /* ışının koniye girip çıktığı aralık: adımlar yalnız orada harcanır */
    float A=dv*dv-c2,B=dv*qa-c2*rq,C=qa*qa-c2*dot(q,q),ds=B*B-A*C,a=0.,b=-1.;
    if(ds>0.){ds=sqrt(ds);float u=(-B-ds)/A,v=(-B+ds)/A;if(A>0.){a=max(u,v);b=m;}else{a=min(u,v);b=max(u,v);if(qa+dv*(a+b)*.5<0.)b=-1.;}a=max(a,0.);b=min(b,m);}
    if(b>a){float k=-rq,h=sqrt(max(dot(q,q)-k*k,1e-5)+.0025),t0=atan((a-k)/h),t1=atan((b-k)/h),s=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJit);const int N=BEAM_N;   /* eş açılı örnekleme: 1/d2 tekilliği gürültü yapmaz */
      for(int i=0;i<N;i++){float t=k+h*tan(mix(t0,t1,(float(i)+.5+(j-.5)*.8)/float(N)));vec3 p=q+rd*t;float d=length(p);s+=max(cone(dot(p/max(d,1e-3),uFD))-.045,0.)*exp(-d*.17)*smoothstep(.0,.25,d)*.71*(.45+1.1*vn((ro+rd*t).xz*1.5+vec2(uT*.25,(ro+rd*t).y*2.-uT*.1)));}
      c+=FLC*uFlashI*s*(t1-t0)/(h*float(N))*.00135;}}
#endif
  return c;}
float ggx(vec3 N,vec3 V,vec3 L,float r){vec3 H=normalize(V+L);float a=r*r,a2=a*a;float nh=max(dot(N,H),0.),nl=max(dot(N,L),0.),nv=max(dot(N,V),.02);
  float d=nh*nh*(a2-1.)+1.;float D=a2/(PI*d*d);float k=(r+1.)*(r+1.)*.125;float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k));return min(D*G*.25*nl,60.);}
float fres(float f0,vec3 V,vec3 L){return f0+(1.-f0)*pow(1.-max(dot(V,normalize(V+L)),0.),5.);}
/* arazi kotu ve gömülü ışık hacmi: rgb yansıyan lamba ışığı, a gök açıklığı */
vec2 kotv(vec2 p){return textureLod(uHT,(p-uK0.xy+.5)/uK0.zw,0.).rg;}
vec4 hacim(vec3 P,vec3 N){vec3 q=P+N*.95;float h=max(q.y-kotv(q.xz).g,0.);vec4 v=textureLod(uHV,vec3(((q.xz-uK0.xy)*.5+.5)/vec2(textureSize(uHV,0).xy),(7.*sqrt(min(h,20.)*.05)+.5)/8.),0.);v.rgb*=v.rgb*canK(q.xz);return v;}
/* duran lambanın gölgesi: sekizyüzlü uzaklık haritası, varyanslı yumuşak kenar */
float golge(int i,vec3 v,float d){vec3 n=v/(abs(v.x)+abs(v.y)+abs(v.z));vec2 o=n.y>0.?(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.):n.xz;o=clamp((o*.5+.5)*128.,.6,127.4);
  vec2 m=textureLod(uGA,(vec2(float(i%16),float(i/16))*128.+o)/vec2(textureSize(uGA,0)),0.).rg;float s=max(m.y*m.y,6e-6),k=d-m.x;return k<=0.?1.:smoothstep(.22,.95,s/(s+k*k));}
/* bina içinde (w=1) odanın ortalama ışığı; lamba ızgarası o sırada boştur (uIX), dallanma eklenmez ki kasabanın derlemesi ağırlaşmasın */
uniform vec4 uEl;
uniform vec4 uAP;uniform vec3 uAD;   /* birlikte oynanan arkadaşın feneri (ag.js), w 0 ise yok */
vec3 dostFener(vec3 P,vec3 N){vec3 q=uAP.xyz-P;float d=length(q)+1e-4;return FLC*uAP.w*cone(dot(-q/d,uAD))*max(dot(N,q/d),0.)/(d*d+3.);}
vec3 shade(vec3 P,vec3 N,vec3 Ng,vec3 V,vec3 alb,float rough,float f0,vec4 hv,float ao){
  vec3 c=vec3(0.),sp=vec3(0.);vec4 ix=texelFetch(uIX,ivec2(clamp((P.xz-uK0.xy)*.25,vec2(0.),vec2(textureSize(uIX,0))-1.)),0);
  if(uAP.w>0.)c+=alb*dostFener(P,N);
  for(int k=0;k<4;k++){int i=int(ix[k]*255.+.5);if(i==255)break;vec4 a=texelFetch(uLT,ivec2(i,0),0);vec3 q=a.xyz-(P+Ng*.05);float d2=dot(q,q);if(d2>a.w*a.w)continue;float d=sqrt(d2);vec3 L=q/d;float w=d/a.w;w*=w;w=1.-w*w;w*=w;
    float nl=dot(N,L);if(nl<-.15&&uRefl<.5)continue;vec3 e=texelFetch(uLT,ivec2(i,1),0).rgb*(LP*KL*w/max(d2,.09)*golge(i,-L,(d-.06)/a.w));c+=alb*e*max(nl*.90+.10,0.);if(uRefl<.5)sp+=e*PI*ggx(N,V,L,rough)*fres(f0,V,L);}
  c+=alb*((hv.rgb*LP*KL*.5+SKYC*hv.a*(.75+.35*N.y))*(1.-uEl.w)+uEl.rgb*(.72+.28*N.y))*ao;
  if(uSim.w>0.){float k=uSim.w*hv.a*(1.-uEl.w);vec3 S=vec3(.42,.53,.74)*k;c+=alb*S*(max(dot(N,uSim.xyz),0.)*1.25+.30+.12*N.y)*ao;sp+=S*1.1*ggx(N,V,uSim.xyz,max(rough,.22))*fres(f0,V,uSim.xyz);}
  {vec3 q=uLan-P;float d=length(q);if(d<10.){vec3 L=q/d;float e=uLanI/(d*d+.06)*smoothstep(10.,5.,d);c+=alb*LANC*e*max(dot(N,L),0.)*ao;sp+=LANC*PI*e*ggx(N,V,L,max(rough,.1))*fres(f0,V,L);}}
  if(uFlashI>0.){vec3 q=uFP-P;float d=length(q);vec3 L=q/d;float k=cone(dot(-L,uFD));if(k>.001){float s=
#ifdef NOSH
    1.;
#else
    d<17.?flashShadow(P+Ng*(.012+.004*d)):1.;
#endif
    float e=uFlashI*k*s/(d*d+3.)*(1.+.10*min(d,14.));c+=alb*FLC*e*max(dot(N,L),0.)*mix(1.,ao,.5);sp+=FLC*2.*e*ggx(N,V,L,max(rough,.16))*fres(f0,V,L);}}
  return c+min(sp,vec3(40.));}
`;export const VERT=`
invariant gl_Position;
attribute vec2 lmv;attribute vec4 cv;
#ifdef SKN
attribute vec4 bi,bw;uniform sampler2D uBM;uniform vec4 uBA,uBB;uniform mat4 uHd;uniform vec2 uHI;   /* kare kare kemik matrisleri: yürüyüş (A) ve duruş (B) */
mat4 bm(int b,float r){return transpose(mat4(texelFetch(uBM,ivec2(b*3,r),0),texelFetch(uBM,ivec2(b*3+1,r),0),texelFetch(uBM,ivec2(b*3+2,r),0),vec4(0.,0.,0.,1.)));}
mat4 bn(int b){mat4 m=mat4(0.);if(uBB.w<1.)m+=(bm(b,uBA.x)*(1.-uBA.z)+bm(b,uBA.y)*uBA.z)*(1.-uBB.w);if(uBB.w>0.)m+=(bm(b,uBB.x)*(1.-uBB.z)+bm(b,uBB.y)*uBB.z)*uBB.w;return m;}
#endif
varying vec3 vP,vN,vL,vO;varying vec2 vU,vM;varying float vC;uniform float uT;
void main(){vU=uv;
  vO=position;vM=lmv;vC=cv.r*1.3;vL=cv.gba*cv.gba*4.;vec3 nr=normal;vec4 q0=vec4(position,1.);
#ifdef SKN
  mat4 sk=mat4(0.);float hw=0.;for(int i=0;i<4;i++)if(bw[i]>0.){sk+=bn(int(bi[i]+.5))*bw[i];hw+=bw[i]*(abs(bi[i]-uHI.x)<.5?1.:abs(bi[i]-uHI.y)<.5?.45:0.);}
  q0=sk*q0;nr=mat3(sk)*nr;q0=mix(q0,uHd*q0,hw);nr=mix(nr,mat3(uHd)*nr,hw);
#endif
  vec4 w=modelMatrix*q0;
  vP=w.xyz;vN=normalize(mat3(modelMatrix)*nr);gl_Position=projectionMatrix*viewMatrix*w;}`;export const FRAG=LIGHT+`
varying vec3 vP,vN,vL,vO;varying vec2 vU,vM;varying float vC;uniform sampler2D tC,tN;uniform vec3 uTint;uniform float uRough,uF0,uBump;
float vn3(vec3 p){float i=floor(p.z),f=p.z-i;f=f*f*(3.-2.*f);return mix(vn(p.xy+i*vec2(37.,17.)),vn(p.xy+(i+1.)*vec2(37.,17.)),f);}
float fold(vec3 p){return vn3(p*vec3(9.,3.2,9.))*.6+vn3(p*vec3(19.,7.,19.)+3.)*.4;}
vec3 ripple(vec2 p){vec3 n=vec3(0.);for(int k=0;k<2;k++){vec2 q=p*(3.2+float(k)*1.7)+float(k)*7.3;vec2 i=floor(q),f=fract(q)-.5;float r=h12(i+float(k)*31.);float t=fract(uT*(.9+.5*r)+r*9.);
  if(h12(i+floor(uT*(.9+.5*r)+r*9.)*3.1)>.45)continue;vec2 o=f-(h22(i+7.)-.5)*.4;float d=length(o);float w=d-t*.42;n.xy+=o/max(d,.01)*sin(w*62.)*exp(-w*w*900.)*(1.-t);}return n;}
mat3 tbn(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,N),f=cross(N,a);vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));return mat3(T*m,B*m,N);}
void main(){
  if(uRefl>.5&&dot(uPl.xyz,vP)<uPl.w-.02)discard;
  vec3 V=uCam-vP;float D=length(V);V/=D;vec3 Ng=normalize(vN);
  #ifdef SKN
  {float g=dot(Ng,V);if(!gl_FrontFacing)Ng=-Ng;else if(g<.12)Ng=normalize(Ng+V*(.12-g));}   /* siluette ince arka yüz üçgenleri ters ışıklanıp parlamasın */
  #else
  if(!gl_FrontFacing)Ng=-Ng;
  #endif
  vec2 uv=vU;vec3 N=Ng;float ao=1.,h=.5;
vec4 hv=hacim(vP,Ng);
  vec4 tx=vec4(1.);
#ifdef MAPS
  mat3 M=tbn(Ng,vP,vU);
  tx=texture2D(tC,uv);vec4 nn=texture2D(tN,uv);h=nn.b;vec2 xy=(nn.rg*2.-1.)*uBump;N=normalize(M*vec3(xy,sqrt(max(1.-dot(xy,xy),.05))));ao=mix(1.,smoothstep(-.15,.75,h),.75);
#endif
#ifdef ATEST
  tx=texture2D(tC,uv);if(tx.a<.45)discard;
#endif
  vec3 alb=tx.rgb*tx.rgb*uTint*vC;alb=mix(vec3(dot(alb,vec3(.3,.59,.11)))*vec3(.97,1.,1.02),alb,.55);   /* solgun kasaba: renkler yıkanmış */
  if(uRefl>.5){vec3 c=shade(vP,N,Ng,V,alb,uRough,uF0,hv,ao);
#ifdef EMIS
   c=uTint;
#endif
   gl_FragColor=vec4(max(fog(c,uCam,-V,D),0.),1.);return;}   /* yansımada ince ayrıntı hesaplanmaz */
  float rough=uRough,f0=uF0;float big=fbm(vP.xz*.45+vP.y*.37),mid=fbm(vec2(vP.x+vP.z,vP.y)*1.7);
#ifdef WETUP
  {float w=smoothstep(.55,.95,Ng.y);rough=mix(rough,.24+.2*mid,w);alb*=mix(1.,.65,w);}
#endif
#if defined(DYN)&&!defined(ATEST)&&!defined(MAPS)
  alb=uTint*vC;
#endif
#ifdef SKIN   /* cv: r gölge, g kızarıklık, b tırnak */
  {vec3 k=sqrt(vL/4.);float p=vn3(vO*1500.)*.55+vn3(vO*520.)*.45,m=vn3(vO*70.);alb=mix(alb,alb*vec3(1.05,.60,.52),clamp(k.r*.42+m*.25,0.,1.));alb=mix(alb,alb*vec3(1.15,1.12,1.06),k.g);alb*=.80+.40*p;rough+=.16*(p-.5)-.12*k.g;
   vec3 g=vec3(vn3(vO*1100.),vn3(vO*1100.+9.),vn3(vO*1100.+21.))-.5;N=normalize(N+g*.16*(1.-k.g));}
#endif
#ifdef CHROME   /* çizik, parmak izi, matlaşmış nikel */
  {float g=vn3(vO*95.)*.6+vn3(vO*260.)*.4,q=vn3(vO*vec3(900.,900.,120.));rough=mix(.20,.46,smoothstep(.36,.70,g))+.07*q;f0*=mix(1.,.55,smoothstep(.45,.75,g));N=normalize(N+(vec3(q,vn3(vO*700.+4.),vn3(vO*700.+8.))-.5)*.10);}
#endif
#ifdef CLOTH
  {vec3 w=vO*1500.;float f=vn3(w*vec3(1.,.3,.3))*.5+vn3(w*vec3(.3,1.,1.)+5.)*.5;alb*=.55+.9*f;alb*=.7+.6*vn3(vO*38.);N=normalize(N+(vec3(f,vn3(w+3.),vn3(w+7.))-.5)*.35);}
#endif
#ifdef FACE
  {float hr=smoothstep(1.585,1.60,vO.y+.006*vn3(vO*300.))*smoothstep(-.035,-.02,vO.z)*smoothstep(.105,.085,abs(vO.x)+max(0.,-vO.z)*.9);alb=mix(alb,vec3(.010,.009,.008)*(.5+vn3(vO*vec3(700.,90.,700.))),hr);rough=mix(rough,.55,hr);}
#endif
#ifdef FIG   /* ıslak palto: düşey kıvrımlar */
  {float e=.02,a=fold(vO);vec3 g=vec3(fold(vO+vec3(e,0,0)),fold(vO+vec3(0,e,0)),fold(vO+vec3(0,0,e)))-a;N=normalize(N-g/e*.045);alb*=.5+a;rough=mix(rough-.08,rough+.16,vn3(vO*14.));ao*=.55+.8*a;}
#endif
  vec3 c=shade(vP,N,Ng,V,alb,rough,f0,hv,ao);
#ifdef DYN   /* çevre yansıması: gök, ıslak yol, lamba parlaması */
  {vec3 R=reflect(-V,N);float up=smoothstep(-.35-rough,.35+rough,R.y);vec3 e=mix(vec3(.0050,.0046,.0040),skyBase(vec3(R.x,max(R.y,.05),R.z))*vec3(1.35,1.2,1.05),up)+vec3(.042,.036,.028)*exp(-R.y*R.y*22.);
   for(int i=0;i<4;i++){if(uLP[i].w<=0.)continue;vec3 q=uLP[i].xyz-vP;float d2=dot(q,q);vec3 L=q*inversesqrt(d2);float a=max(dot(R,L),0.);e+=uLC[i]*uLP[i].w*LP*KL/d2*(.55*pow(a,mix(26.,5.,rough))+.10*pow(max(dot(R,normalize(L*vec3(1.,-.8,1.))),0.),6.));}
   float F=f0+(max(1.-rough,f0)-f0)*pow(1.-max(dot(N,V),0.),5.);c+=e*F*vC*ao;
  #ifdef NOSH
   c+=(alb+F*.35)*FLC*uFlashI*.0011*(max(dot(N,normalize(uFP+uFD*.8-vP)),0.)+.12);
  #endif
  }
#endif
#ifdef SKN
  if(!gl_FrontFacing)c*=min(1.,.010/(max(c.r,max(c.g,c.b))+1e-5));   /* astar: kenardaki tek piksellik arka yüzler parlamasın */
#endif
#ifdef EMIS
  c=uTint;
#endif
  c=fog(c,uCam,-V,D);gl_FragColor=vec4(max(c,0.),1.);}`;export const SKYF=LIGHT+`
varying vec3 vP;void main(){vec3 d=normalize(vP-uCam);vec3 c=skyBase(d);vec2 p=d.xz/(max(d.y,.0)+.22);float n=fbm(p*1.5+uT*.006),m=fbm(p*3.9-uT*.01+n);
  c*=mix(1.,mix(.62,1.75,smoothstep(.28,.72,n*.65+m*.4)),smoothstep(-.03,.13,d.y));c=fog(c,uCam,d,60.*(1.-smoothstep(0.,.55,d.y))+14.);gl_FragColor=vec4(c,1.);}`;const KV=`
invariant gl_Position;
attribute vec4 nm,cv;uniform float uT,uRuz;uniform vec3 uCam;
#ifdef INST
attribute vec4 i0,i1,i2,i3;uniform vec4 uKA,uKB;   /* açılan kapı: alt ortası, dışarı yönü, yarı eni, boyu (gecit.js) */
#endif
varying vec3 vP,vN;varying vec2 vU;varying vec4 vC;flat varying int vM;flat varying vec2 vI;
#ifdef DENIZ
vec3 dalga(vec2 p,out vec3 n){vec3 r=vec3(0.);vec2 g=vec2(0.);for(int k=0;k<4;k++){float a=float(k)*.55-.6,f=.22*pow(1.75,float(k)),A=.21*pow(.56,float(k));vec2 d=vec2(cos(a),sin(a));float t=dot(d,p)*f-uT*sqrt(9.8*f)*.7;r.y+=A*sin(t);r.xz-=d*A*.7*cos(t);g+=d*A*f*cos(t);}n=normalize(vec3(-g.x,1.,-g.y));return r;}
#endif
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;vec3 n=nm.xyz;vI=vec2(0.);
#ifdef INST
  p=vec3(dot(i0,vec4(p,1.)),dot(i1,vec4(p,1.)),dot(i2,vec4(p,1.)));n=vec3(dot(i0.xyz,n),dot(i1.xyz,n),dot(i2.xyz,n));vI=i3.yz;
  if(uKA.w>.5&&i3.w<.5){vec3 q=p-uKA.xyz;float d=dot(q.xz,uKB.xy);if(abs(q.x*uKB.y-q.z*uKB.x)<uKB.z+.004&&q.y>-.004&&q.y<uKB.w+.004&&d>-.036&&d<.13)p=uKA.xyz-vec3(uKB.x,0.,uKB.y)*.2;}
#endif
#ifdef DENIZ
  p.xz=p.xz+floor(uCam.xz/4.)*4.;p.y=.05;vec3 m;vec3 o=dalga(p.xz,m);p+=o;n=m;
#endif
#ifdef SWAY
  {float s=smoothstep(.2,8.,(modelMatrix*vec4(position,1.)).y)*(.07+.20*uRuz);p.x+=uRuz*s*1.2;p.x+=s*sin(uT*.9+p.y*.7+p.z);p.z+=s*.6*sin(uT*1.13+p.x);}
#endif
  vP=p;vN=n;vU=uv;vC=cv;vM=int(nm.w*127.+.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;export const TVERT=KV;export const TFRAG=LIGHT+`
precision highp sampler2DArray;
varying vec3 vP,vN;varying vec2 vU;varying vec4 vC;flat varying int vM;flat varying vec2 vI;uniform sampler2DArray tA,tB,tD;uniform sampler2D tR;uniform mat4 uRM;uniform vec2 uBk;uniform vec4 uMA[NM],uMB[NM];uniform vec3 uTN[16];uniform vec2 uYag;   /* uYag: yağmur, ıslaklık (hava.js) */
uniform vec4 uPen;uniform vec2 uPeG;   /* boş evde yanan pencere: ortası ve ışığı; içindeki karaltının yeri ve koyuluğu (hareket.js) */
vec3 ripple(vec2 p){vec3 n=vec3(0.);for(int k=0;k<2;k++){vec2 q=p*(3.2+float(k)*1.7)+float(k)*7.3;vec2 i=floor(q),f=fract(q)-.5;float r=h12(i+float(k)*31.);float t=fract(uT*(.9+.5*r)+r*9.);
  if(h12(i+floor(uT*(.9+.5*r)+r*9.)*3.1)>.45)continue;vec2 o=f-(h22(i+7.)-.5)*.4;float d=length(o);float w=d-t*.42;n.xy+=o/max(d,.01)*sin(w*62.)*exp(-w*w*900.)*(1.-t);}return n;}
mat3 tbn(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,N),f=cross(N,a);vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));return mat3(T*m,B*m,N);}
void main(){
  if(uRefl>.5&&dot(uPl.xyz,vP)<uPl.w-.03)discard;
  vec3 V=uCam-vP;float D=length(V);V/=D;vec3 Ng=normalize(vN);if(!gl_FrontFacing)Ng=-Ng;
  vec4 A=uMA[vM],B=uMB[vM];int fl=int(B.w+.5);bool duvar=(fl&1)>0,islak=(fl&2)>0,isikli=(fl&4)>0,cam=(fl&8)>0,yer=(fl&16)>0,boya=(fl&32)>0,su=(fl&64)>0,yol=(fl&128)>0;
  vec3 kc=vC.rgb*1.3;float ao=vC.a;
#ifdef KESIK
  vec4 tx=vec4(1.);if(A.w>=0.){tx=texture(tD,vec3(vU,A.w));if(tx.a<.45)discard;}vec3 alb=tx.rgb*tx.rgb*A.rgb*kc.r;alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,.6);vec4 hv=hacim(vP,vec3(0.,.6,0.));vec3 c=shade(vP,Ng,Ng,V,alb,B.x,B.y,hv,1.);if(duvar)c+=alb*(hv.rgb*LP*KL*.3+SKYC*hv.a)*.4;
  gl_FragColor=vec4(max(fog(c,uCam,-V,D),0.),1.);return;
#else
  if(isikli){vec3 e=A.rgb*(vM==MSU?1.:kc.r)*(.004+.996*canK(vP.xz));gl_FragColor=vec4(max(fog(e,uCam,-V,D),0.),1.);return;}
  float sd=vI.y;vec2 uv=vU+(duvar?vec2(sd*7.3,0.):vec2(0.));vec4 ta=vec4(1.);vec3 N=Ng;float h=.5;vec4 hv=hacim(vP,Ng);
  if(A.w>=0.){ta=texture(tA,vec3(uv,A.w));if(uRefl<.5){vec3 nb=texture(tB,vec3(uv,A.w)).rgb;h=nb.b;vec2 xy=(nb.rg*2.-1.)*B.z;N=normalize(tbn(Ng,vP,uv)*vec3(xy,sqrt(max(1.-dot(xy,xy),.05))));ao*=mix(1.,smoothstep(-.15,.75,h),.75);}}
  vec3 alb=ta.rgb*ta.rgb*A.rgb*kc;if(boya)alb*=uTN[int(vI.x+.5)];alb=mix(vec3(dot(alb,vec3(.3,.59,.11)))*vec3(.97,1.,1.02),alb,A.w<0.?.75:.55);
  if(cam){float id=vC.r;vec3 R=reflect(-V,normalize(Ng+(vec3(vn(vP.zy*1.3),vn(vP.zy*1.3+9.),vn(vP.zy*1.3+4.))-.5)*.05));float F=.05+.95*pow(1.-max(dot(Ng,V),0.),5.);vec3 c=vec3(.0022,.0028,.003)*(.4+hv.a)+skyBase(vec3(R.x,abs(R.y)*.6+.1,R.z))*F*2.2*smoothstep(-.2,.3,R.y);if(uRefl<.5)c+=shade(vP,Ng,Ng,V,vec3(.006),.12,.05,hv,1.);
    float y=h12(vec2(floor(id*251.),floor(sd*997.)));if(id>.72&&id<.760||id>.7605&&(y>.955&&sd>0.)||id>.7605&&id*1.3>1.26){float p=fbm(vP.xz*2.1+vP.y*3.)*.8+.35;c+=vec3(1.,.55,.22)*.34*p*(1.-F)*canK(vP.xz);}
    if(uPen.w>0.){vec3 e=vP-uPen.xyz;if(dot(e,e)<1.7){float a=dot(e.xz,normalize(vec2(-Ng.z,Ng.x)+1e-4))-uPeG.x;float g=min(length(vec2(a,(e.y-.22)*.78))-.115,length(vec2(a*.62,max(e.y+.02,0.)*1.0+max(-e.y-.9,0.)))-.165);c+=vec3(1.,.56,.24)*.42*uPen.w*(.75+.4*fbm(vP.xz*2.+vP.y*3.))*(1.-F)*(1.-.93*uPeG.y*smoothstep(.035,-.02,g));}}
    gl_FragColor=vec4(max(fog(c,uCam,-V,D),0.),1.);return;}
  if(uRefl>.5){gl_FragColor=vec4(max(fog(shade(vP,N,Ng,V,alb,B.x,B.y,hv,ao),uCam,-V,D),0.),1.);return;}
  float rough=B.x,f0=B.y;vec2 tg=normalize(vec2(-Ng.z,Ng.x)+1e-4);float al=dot(vP.xz,tg);float big=fbm(vP.xz*.45+vP.y*.37),mid=fbm(vec2(vP.x+vP.z,vP.y)*1.7);
  if(duvar){float yk=vP.y-kotv(vP.xz+Ng.xz*1.2).r;float s=fbm(vec2(al*3.4+sd*31.,vP.y*.28));alb*=mix(.42,1.12,smoothstep(.28,.62,s))*mix(.7,1.12,big);float q0=fbm(vec2(al+sd*57.,vP.y)*.85+4.7)+.10*smoothstep(2.2,.2,yk);float pl=smoothstep(.615,.635,q0+.04*(h-.5));float ed=pl*(1.-smoothstep(.635,.665,q0));
    vec3 br=vec3(.17,.125,.095)*(.55+.9*mid);alb=mix(alb,br*kc,pl*.85);ao*=1.-.55*ed;rough=mix(.82,.5,smoothstep(.45,.7,s));alb*=mix(.55,1.,smoothstep(0.,.9,yk));}
  float pud=0.;
  if(yer){float dz=smoothstep(.985,.997,Ng.y);float w;
    if(yol){w=fbm(vP.xz*vec2(.62,.42)+vec2(3.1,8.4));pud=smoothstep(.605,.67,w)*dz;float wl=pud*1.35;pud*=smoothstep(h-.12,h+.05,wl);alb*=mix(.55,1.15,big);rough=mix(.40,.25,mid)+(1.-h)*.28;f0=.045;}
    else{w=fbm(vP.xz*vec2(1.1,.6)+vec2(1.7,2.4));pud=smoothstep(.62,.66,w+.05*(.5-h))*dz;alb*=mix(.5,1.05,big);rough=mix(.52,.32,mid);f0=.035;}
    pud*=smoothstep(.15,.95,uYag.y+.35*smoothstep(.60,.75,w));{float ku=1.-uYag.y;alb*=1.+.38*ku;rough=mix(rough,min(rough+.26,.9),ku);}   /* kururken önce sığ birikintiler çekilir */
    {vec2 q=vP.xz-uBk;alb*=1.-.62*exp(-dot(q,q)*5.5);}
    alb*=mix(1.,.5,pud);rough=mix(rough,.035,pud);if(D<16.){vec3 rp=ripple(vP.xz)*uYag.x;N=normalize(mix(N,normalize(Ng+vec3(rp.x*.22,0.,rp.y*.22)),pud*.97));N=normalize(N+vec3(rp.x,0.,rp.y)*.06*(1.-pud));}else N=normalize(mix(N,Ng,pud*.97));ao=mix(ao,1.,pud);}
  else if(vM==0+MEARTH){alb*=mix(.55,1.25,big);rough=.85;}
  if(islak){float w=smoothstep(.55,.95,Ng.y);w*=.35+.65*uYag.y;rough=mix(rough,.24+.2*mid,w);alb*=mix(1.,.65,w);}
  float parlak=0.;
  if((fl&1792)>0){vec3 an=abs(Ng);bool ust=an.y>.7;vec2 q=ust?vP.xz:an.x>an.z?vP.zy:vP.xy;float w=vU.x;   /* pas, dökülen boya, tozlu cam: desen dünya ölçüsünde, ağırlık köşeden */
    if((fl&512)>0){float t=fbm(q*1.7+3.)*.55+fbm(q*vec2(9.,1.5))*.45;float k=smoothstep(.30,.66,t+w*.25-.08);bool far=kc.r>1.15;alb=far?vec3(.34,.34,.30)*(.6+.8*t):mix(vec3(.006,.008,.008),vec3(.095,.098,.086),k)*kc;rough=mix(.10,.42,k);parlak=1.-.6*k;}
    else{float n1=fbm(q*1.9+sd*17.),n2=fbm(q*8.3),n3=fbm(q*31.);float m=n1*.50+n2*.35+n3*.20+w*.42;float r=smoothstep(.700,.722,m),ke=r*(1.-smoothstep(.722,.765,m));vec3 dip;
      if((fl&1024)>0){vec3 t=texture(tA,vec3(q.yx*1.4,7.)).rgb;dip=t*t*vec3(.62,.58,.52);}else{float n4=fbm(q*67.+9.);dip=mix(vec3(.030,.013,.008),vec3(.155,.058,.020),smoothstep(.28,.72,n2*.45+n4*.55))*(.55+.8*n3);}
      float ak=ust?.3:fbm(vec2(q.x*12.,q.y*.8+n2*.6));alb*=mix(1.08,.62,smoothstep(.45,.72,ak))*mix(.72,1.12,n1*1.2+.1);if((fl&1024)==0)alb=mix(alb,vec3(.105,.052,.026),smoothstep(.52,.70,ak)*smoothstep(.12,.7,w)*.75);
      alb=mix(alb,dip,r);ao*=1.-.35*ke;rough=mix(rough+.10*n2,.88,r);parlak=(1.-r)*((fl&1024)>0?.25:.7);
      if(D<14.){float e0=fbm(q*60.);vec2 xy=vec2(fbm(q*60.+vec2(.35,0.))-e0,fbm(q*60.+vec2(0.,.35))-e0)*r*1.6;N=normalize(tbn(Ng,vP,q)*vec3(xy,sqrt(max(1.-dot(xy,xy),.05))));}}}
  if(su){vec2 p=vP.xz;float e=.35;float a=fbm(p*.9+uT*vec2(.10,.05)),bx=fbm((p+vec2(e,0.))*.9+uT*vec2(.10,.05)),bz=fbm((p+vec2(0.,e))*.9+uT*vec2(.10,.05));float k=smoothstep(60.,8.,D);N=normalize(Ng+vec3(a-bx,0.,a-bz)*1.6*(.35+.65*k));rough=.12+.10*(1.-k);f0=.03;alb=vec3(.0055,.0085,.0095);
    float kp=smoothstep(.60,.74,fbm(p*.5+uT*.06)+vP.y*.55)*smoothstep(.40,.62,fbm(p*3.1-uT*.12));alb=mix(alb,vec3(.30,.33,.34),kp*.55);ao=1.;hv.a=max(hv.a,.5);
    vec3 R=reflect(-V,N);R.y=abs(R.y);float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.);vec3 c=shade(vP,N,Ng,V,alb,rough,f0,hv,1.)+skyBase(R)*F*1.5;gl_FragColor=vec4(max(fog(c,uCam,-V,D),0.),1.);return;}
  vec3 c=shade(vP,N,Ng,V,alb,rough,f0,hv,ao);
  if(yer){float py=(uPl.w-uPl.x*vP.x-uPl.z*vP.z)/uPl.y;float kk=exp(-pow(abs(vP.y-py)*2.2,2.));vec4 q=uRM*vec4(vP.x,py,vP.z,1.);vec2 s=q.xy/q.w;float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.);F*=mix(1.05-rough*1.15,1.,pud);
    vec2 dn=(N-Ng).xz;vec2 o=vec2(-dn.x,dn.y)*vec2(.085,.12)*mix(1.,.6,pud);float lod=mix(1.5+rough*5.,.0,pud);vec3 r=vec3(0.);float W=0.;float sm=mix(.05+rough*.09,.0015,pud);
    for(int i=-2;i<=2;i++){float w=1.-abs(float(i))*.28;r+=min(textureLod(tR,clamp(s+o+vec2(0.,float(i)*sm),.002,.998),lod).rgb,vec3(12.))*w;W+=w;}
    vec3 R=reflect(-V,N);c+=mix(skyBase(vec3(R.x,abs(R.y),R.z))*.8,r/W,kk)*F*mix(ao,1.,.4);}
  if(parlak>0.){vec3 R=reflect(-V,N);float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.);c+=skyBase(vec3(R.x,abs(R.y),R.z))*F*parlak*hv.a*1.6;}
  if(f0>.2){vec3 R=reflect(-V,N);c+=skyBase(vec3(R.x,abs(R.y),R.z))*f0*hv.a*.9;}
  gl_FragColor=vec4(max(fog(c,uCam,-V,D),0.),1.);
#endif
}`;export const TDEPTH=`
precision highp sampler2DArray;varying vec2 vU;flat varying int vM;uniform sampler2DArray tD;uniform vec4 uMA[NM];
void main(){
#ifdef KESIK
  float w=uMA[vM].w;if(w>=0.&&texture(tD,vec3(vU,w)).a<.45)discard;
#endif
  gl_FragColor=vec4(0.);}`;export const DEPTHF=`
#ifdef ATEST
varying vec2 vU;uniform sampler2D tC;
#endif
void main(){
#ifdef ATEST
  if(texture2D(tC,vU).a<.45)discard;
#endif
  gl_FragColor=vec4(0.);}`;export const IVERT=`
invariant gl_Position;
attribute vec2 lmv;attribute vec4 nm;attribute float cr,gr;uniform sampler2D uGM;
varying vec3 vP,vN;varying vec2 vU,vL;varying float vC;flat varying int vM;flat varying vec3 vPr;
void main(){int g=int(gr+.5);vec4 a=texelFetch(uGM,ivec2(0,g),0),b=texelFetch(uGM,ivec2(1,g),0),c=texelFetch(uGM,ivec2(2,g),0),q=texelFetch(uGM,ivec2(3,g),0);vec4 p=vec4(position,1.);
  vec3 w=vec3(dot(a,p),dot(b,p),dot(c,p));vP=(modelMatrix*vec4(w,1.)).xyz;vN=vec3(dot(a.xyz,nm.xyz),dot(b.xyz,nm.xyz),dot(c.xyz,nm.xyz));vU=uv;vL=lmv;vC=cr*1.4;vM=int(nm.w*127.+.5);vPr=q.rgb;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(q.a<.5)gl_Position=vec4(2.,2.,2.,1.);}`;const IORT=`
precision highp sampler2DArray;
varying vec3 vP,vN;varying vec2 vU,vL;varying float vC;flat varying int vM;flat varying vec3 vPr;
uniform sampler2D uLM,uBS,tR;uniform sampler2DArray tA,tB;uniform vec4 uMA[INM],uMB[INM];uniform vec3 uKR,uKG,uKB;uniform vec4 uSL[8];uniform mat4 uRM;uniform vec3 uO;uniform vec4 uGec;uniform float uKir;uniform vec3 uDU,uDA;uniform float uDC;uniform vec4 uKat;
mat3 tbn(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,N),f=cross(N,a);vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));return mat3(T*m,B*m,N);}
vec3 kanal(){vec3 l=texture(uLM,vL).rgb;l*=l*4.;return max(l,vPr);}
/* dışarısı: sisli gece, uzak sokak lambası, camda akan damlalar, dışarıdan geçen fener */
vec3 disari(vec2 p,vec3 V){float a=p.x*7.,k=floor(a*3.);float ak=vn(vec2(a*3.,p.y*5.+uT*(.25+.5*h12(vec2(k,3.)))));float d=vn(vec2(a*9.,p.y*34.));float ks=.70+.38*vn(vec2(p.x*3.,p.y*2.))+.30*smoothstep(.62,.9,ak)-.25*smoothstep(.6,.9,d);
  vec3 c=mix(vec3(.060,.078,.088),vec3(.026,.035,.043),smoothstep(.1,1.,p.y));vec2 q=(p-vec2(.70,.60))*vec2(1.,1.6)+vec2(d-.5,ak-.5)*.05;c+=vec3(.62,.36,.14)*exp(-dot(q,q)*26.)*.34+vec3(.9,.55,.24)*exp(-dot(q,q)*420.)*.7;c+=vec3(.42,.54,.78)*uSim.w*(.55+.6*p.y);c*=ks*(.55+.45*smoothstep(.0,.18,p.y));
  if(uGec.w>0.){vec3 e=vP-uGec.xyz;c+=vec3(1.,.52,.18)*uGec.w*exp(-dot(e,e)*2.1)*(.8+.5*ks);}return c;}
vec3 havada(vec3 c,vec3 V,float D){return max(fog(c,uCam,-V,D),0.);}
`;export const IFRAG=LIGHT+IORT+`
/*BAS*/
void main(){
  if(uRefl>.5&&dot(uPl.xyz,vP)<uPl.w-.01)discard;
  vec3 V=uCam-vP;float D=length(V);V/=D;vec3 Ng=normalize(vN);if(dot(Ng,V)<0.)Ng=-Ng;vec4 A=uMA[vM],B=uMB[vM];int fl=int(B.w+.5);
  if((fl&2)>0){vec3 e=A.rgb*(A.b>A.r?uKR.g*.55:uKB.r*.5);gl_FragColor=vec4(uRefl>.5?e*.6:havada(e+.004,V,D),1.);return;}
  if((fl&8)>0){vec3 e=disari(vU,V);if(uRefl<.5&&uFlashI>0.){vec3 q=uFP-vP;float d=length(q);e+=FLC*uFlashI*cone(dot(-q/d,uFD))/(d*d+3.)*(ggx(Ng,V,q/d,.22)*.05+.012);}gl_FragColor=vec4(havada(e,V,D),1.);return;}
  vec3 kn=kanal();vec3 P=vP-uO;vec4 ta=vec4(1.);vec3 N=Ng;float h=.5,ao=1.,rough=B.x,f0=B.y;
  if((fl&4)>0){ta=texture(uBS,vU);if(ta.a<.5)discard;}
  else if(A.w>=0.){ta=texture(tA,vec3(vU,A.w));if(uRefl<.5){vec3 nb=texture(tB,vec3(vU,A.w)).rgb;h=nb.b;vec2 xy=(nb.rg*2.-1.)*B.z;N=normalize(tbn(Ng,vP,vU)*vec3(xy,sqrt(max(1.-dot(xy,xy),.05))));ao=mix(1.,smoothstep(-.2,.7,h),.6);}}
  vec3 alb=ta.rgb*ta.rgb*A.rgb*vC;float kab=0.;
  if((fl&1)>0){                                                    /* yağlıboya duvar: üstte soluk yeşil, altta koyu bant; kabaran ve dökülen boya */
    float Y=uKat.x;for(int i=1;i<4;i++)if(P.y>uKat[i]-.02)Y=uKat[i];Y=P.y-Y;bool tv=abs(Ng.y)>.7;vec2 q=tv?P.xz:vec2(dot(P.xz,normalize(vec2(-Ng.z,Ng.x)+1e-4))+dot(P.xz,Ng.xz)*3.7,P.y);
    float b1=fbm(q*.42+3.1),b2=fbm(q*1.7+9.),b3=fbm(q*5.3+2.);float m=b1*.62+b2*.30+b3*.13;float yu=tv?0.:smoothstep(1.9,3.6,Y)*.035+smoothstep(.55,.05,Y)*.07;float th=(tv?.640:.598)-yu-uKir;
    float pl=smoothstep(th,th+.006,m),e=m-th;float kn2=smoothstep(-.030,0.,e)*(1.-smoothstep(0.,.018,e));
    vec3 ust=uDU,alt=uDA;float cz=Y-uDC+.006*(b3-.5);vec3 boya=tv?vec3(.60,.585,.50):mix(alt,ust,smoothstep(-.006,.006,cz));if(!tv)boya*=1.-.45*exp(-cz*cz*9000.);
    vec3 dip=mix(vec3(.50,.385,.285),vec3(.42,.37,.30),b2)*(.75+.5*b3);float d2=smoothstep(.052,.058,e+.03*(b3-.5));dip=mix(dip,vec3(.27,.235,.20)*(.7+.6*b3),d2);
    float aki=fbm(vec2(q.x*3.1,q.y*.22+7.)),k=.62+.55*b1;k*=mix(1.,.62,smoothstep(.56,.74,aki)*(tv?0.:1.));k*=mix(.55,1.,smoothstep(0.,.5,tv?1.:Y));
    float cat=abs(fbm(q*.8+vec2(b3*.12,5.))-.47);float ct=smoothstep(.0045,.0,cat)*step(.46,b1);
    alb=ta.rgb*ta.rgb*vC*mix(boya,dip,pl)*k*(1.-.6*ct);ao*=1.-.55*kn2*(1.-pl)*.6;
    if(uRefl<.5&&D<9.){vec2 o=vec2(.006,0.);float mx=fbm((q+o)*1.7+9.)*.30+fbm((q+o)*5.3+2.)*.13+fbm((q+o)*.42+3.1)*.62,my=fbm((q+o.yx)*1.7+9.)*.30+fbm((q+o.yx)*5.3+2.)*.13+fbm((q+o.yx)*.42+3.1)*.62;vec2 g=vec2(mx-m,my-m)/.006*kn2;vec3 T=tv?vec3(1.,0.,0.):vec3(normalize(vec2(-Ng.z,Ng.x)+1e-4),0.).xzy,Bt=tv?vec3(0.,0.,1.):vec3(0.,1.,0.);kab=1.;N=normalize(N+(T*g.x+Bt*g.y)*1.1);}
    rough=mix(.50,.88,max(pl,b3*.5));}
  bool zem=(fl&16)>0&&Ng.y>.9&&P.y-uPl.w+uO.y<.03;float nem=0.;
  if((fl&16)>0){float b=fbm(P.xz*.55+5.),c=fbm(P.xz*2.3+1.),t=fbm(P.xz*7.);float cat=abs(fbm(P.xz*.75+vec2(t*.10,2.))-.5);float ct=smoothstep(.006,.001,cat)*smoothstep(.44,.52,b);float yama=smoothstep(.645,.655,c*.6+b*.4);alb*=mix(.50,1.08,smoothstep(.32,.62,b*.6+c*.4))*(1.-.75*ct);alb=mix(alb,vec3(.145,.13,.11)*(.7+.6*t),yama*.8);nem=smoothstep(.53,.62,fbm(P.xz*.48+vec2(8.3,1.2))+.10*(t-.5));alb*=1.-.45*nem;rough=mix(.50+.2*t,.16,nem*.85);f0=mix(.04,.05,nem);ao*=1.-.5*ct;}
  alb=mix(vec3(dot(alb,vec3(.3,.59,.11)))*vec3(.98,1.,1.01),alb,.72);
  float toz=smoothstep(.75,.98,Ng.y)*.10*step(uRefl,.5);if((fl&20)==0&&D<14.){float t=fbm(P.xz*3.1+P.y*2.);alb=mix(alb,vec3(.20,.185,.155),toz*smoothstep(.35,.62,t)*2.2);rough=mix(rough,.85,toz*4.*smoothstep(.4,.6,t));}
  /*YUZ*/
  vec3 irr=kn.r*uKR+kn.g*uKG+kn.b*uKB;
  if(uRefl>.5){vec3 c=alb*irr;if(uFlashI>0.){vec3 q=uFP-vP;float d=length(q);c+=alb*FLC*uFlashI*cone(dot(-q/d,uFD))*max(dot(Ng,q/d),0.)/(d*d+3.);}gl_FragColor=vec4(c,1.);return;}
  vec3 sp=vec3(0.);float yn=0.,yt=0.;
  for(int i=0;i<8;i++){if(uSL[i].w<0.)break;vec3 q=uSL[i].xyz-vP;float d2=dot(q,q);if(d2>90.)continue;vec3 L=q*inversesqrt(d2);int k=int(uSL[i].w+.5);float w=1./(1.+d2);yn+=(dot(N,L)-dot(Ng,L))*w;yt+=w;if(dot(Ng,L)<.02)continue;vec3 K=k==0?uKR:k==1?uKG:uKB;float e=k==0?kn.r:k==1?kn.g:kn.b;sp+=K*e*w*min(ggx(N,V,L,max(rough,.20)),9.)*fres(f0,V,L);yt+=1e-5;}
  irr*=clamp(1.+1.3*yn/max(yt,1e-4)+.25*(N.y-Ng.y),.25,1.9);vec3 c=alb*irr*ao+sp*3.0/max(yt,.06)*ao;
  {vec3 R=reflect(-V,N);float F=f0+(max(1.-rough,f0)-f0)*pow(1.-max(dot(N,V),0.),5.);if(!zem)c+=(irr*mix(vec3(.10,.085,.07),vec3(.32,.33,.30),smoothstep(-.4,.7,R.y)))*F*ao;
   if(zem){vec4 q=uRM*vec4(vP,1.);vec2 s=q.xy/q.w;vec2 dn=(N-Ng).xz;float lod=mix(4.2,1.0,nem),sm=mix(.05,.010,nem);vec3 r=vec3(0.);float W=0.;for(int i=-2;i<=2;i++){float w=1.-abs(float(i))*.28;r+=min(textureLod(tR,clamp(s+vec2(-dn.x,dn.y)*.05+vec2(0.,float(i)*sm),.002,.998),lod).rgb,vec3(6.))*w;W+=w;}F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.);c+=r/W*F*mix(.55,1.,nem)*1.4*ao;}}
  if(uAP.w>0.)c+=alb*2.2*dostFener(vP,N);
  if(uFlashI>0.){vec3 q=uFP-vP;float d=length(q);vec3 L=q/d;float k=cone(dot(-L,uFD));if(k>.001){float s=d<17.?flashShadow(vP+Ng*(.008+.003*d)):1.;float e=uFlashI*k*s*2.2/(d*d+5.);c+=alb*FLC*e*max(dot(N,L),0.)*mix(1.,ao,.6);c+=min(FLC*2.*e*ggx(N,V,L,max(rough,.16))*fres(f0,V,L),vec3(12.));}
    c+=alb*vec3(1.,.86,.66)*uFlashI*.055/(1.+.16*d*d)*ao;}                /* fenerin odadan geri yansıyan ışığı */
  if(uLanI>0.){vec3 q=uLan-vP;float d=length(q);if(d<10.){vec3 L=q/d;float e=uLanI/(d*d+.06)*smoothstep(10.,5.,d);c+=alb*LANC*e*max(dot(N,L),0.)*ao+LANC*3.14*e*min(ggx(N,V,L,max(rough,.2)),9.)*fres(f0,V,L);}}
  /*SON*/
  gl_FragColor=vec4(havada(c,V,D),1.);}`;export const ICAM=LIGHT+IORT+`
void main(){vec3 V=uCam-vP;float D=length(V);V/=D;vec3 Ng=normalize(vN);if(dot(Ng,V)<0.)Ng=-Ng;vec3 kn=kanal(),irr=kn.r*uKR+kn.g*uKG+kn.b*uKB;vec3 P=vP-uO;
  float a=fbm(vU*2.3+P.xz*.3),b=fbm(vec2(vU.x*9.,vU.y*1.1)+4.),t=clamp(smoothstep(.40,.72,a)*.5+smoothstep(.55,.8,b)*.45,0.,1.);float F=.04+.96*pow(1.-max(dot(Ng,V),0.),5.);
  vec3 c=vec3(.42,.43,.38)*irr*(.10+t*.42);vec3 R=reflect(-V,Ng);float o=.07+t*.20+F*.5;c+=irr*F*vec3(.5,.55,.55);
  if(uFlashI>0.){vec3 q=uFP-vP;float d=length(q);vec3 L=q/d;float k=cone(dot(-L,uFD));float e=uFlashI*k/(d*d+3.);c+=FLC*e*(vec3(.030)*(.25+t)+ggx(Ng,V,L,.20)*.035);}
  gl_FragColor=vec4(max(c,0.),clamp(o,0.,.8));}`;
