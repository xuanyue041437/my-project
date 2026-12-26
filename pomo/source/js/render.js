// 水墨繪圖引擎（WebGL2）：可以捲動的宣紙、會流動的墨、留在紙上的墨跡、毛筆筆觸與角色圖
// 世界座標 y 向下。視窗固定看到約 34 萬平方單位，手機直向大約是 400 × 860。
import { clamp, lerp, TAU, Rng } from './util.js';
import { LAND_FS, landU, maskOf } from './land.js';

const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;
`;
const TRI = `#version 300 es
out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const SH = {
  // 流體跟著鏡頭走：uShift 是鏡頭這一幀移動了多少
  advect: `in vec2 v;out vec4 o;uniform sampler2D uVel,uSrc;uniform vec2 uWorld,uShift,uShV;uniform float uDt,uSub;uniform vec4 uDecay,uAmb;
  void main(){vec2 q=v+uShift,w=q*uWorld,u=texture(uVel,v+uShV).xy;u+=uAmb.z*vec2(sin(w.y*.021+uAmb.w)+sin(w.x*.013-uAmb.w*.7+2.),cos(w.x*.017-uAmb.w*.8)+sin(w.y*.012+uAmb.w*.5));
  vec2 s=q-uDt*u/uWorld,b=step(vec2(0.),s)*step(s,vec2(1.));o=texture(uSrc,s)*uDecay*b.x*b.y;if(uSub>0.)o=max(o-uSub,0.);}`,
  curl: `in vec2 v;out vec4 o;uniform sampler2D uVel;uniform vec2 uPx;uniform float uH;void main(){float a=texture(uVel,v+vec2(uPx.x,0.)).y-texture(uVel,v-vec2(uPx.x,0.)).y,b=texture(uVel,v+vec2(0.,uPx.y)).x-texture(uVel,v-vec2(0.,uPx.y)).x;o=vec4((a-b)/(2.*uH),0.,0.,1.);}`,
  vort: `in vec2 v;out vec4 o;uniform sampler2D uVel,uCurl;uniform vec2 uPx;uniform float uH,uDt,uEps;void main(){float l=abs(texture(uCurl,v-vec2(uPx.x,0.)).x),r=abs(texture(uCurl,v+vec2(uPx.x,0.)).x),b=abs(texture(uCurl,v-vec2(0.,uPx.y)).x),t=abs(texture(uCurl,v+vec2(0.,uPx.y)).x),c=texture(uCurl,v).x;
  vec2 n=vec2(r-l,t-b);n/=length(n)+1e-3;vec2 u=texture(uVel,v).xy+uDt*uEps*uH*c*vec2(n.y,-n.x);o=vec4(clamp(u,-1400.,1400.),0.,1.);}`,
  div: `in vec2 v;out vec4 o;uniform sampler2D uVel;uniform vec2 uPx;uniform float uH;void main(){o=vec4((texture(uVel,v+vec2(uPx.x,0.)).x-texture(uVel,v-vec2(uPx.x,0.)).x+texture(uVel,v+vec2(0.,uPx.y)).y-texture(uVel,v-vec2(0.,uPx.y)).y)/(2.*uH),0.,0.,1.);}`,
  press: `in vec2 v;out vec4 o;uniform sampler2D uP,uDiv;uniform vec2 uPx;uniform float uH;void main(){o=vec4((texture(uP,v+vec2(uPx.x,0.)).x+texture(uP,v-vec2(uPx.x,0.)).x+texture(uP,v+vec2(0.,uPx.y)).x+texture(uP,v-vec2(0.,uPx.y)).x-uH*uH*texture(uDiv,v).x)*.25,0.,0.,1.);}`,
  grad: `in vec2 v;out vec4 o;uniform sampler2D uP,uVel;uniform vec2 uPx;uniform float uH;void main(){o=vec4(texture(uVel,v).xy-vec2(texture(uP,v+vec2(uPx.x,0.)).x-texture(uP,v-vec2(uPx.x,0.)).x,texture(uP,v+vec2(0.,uPx.y)).x-texture(uP,v-vec2(0.,uPx.y)).x)/(2.*uH),0.,1.);}`,
  copy: `in vec2 v;out vec4 o;uniform sampler2D uSrc;uniform vec4 uK;void main(){o=texture(uSrc,v)*uK;}`,
  fill: `out vec4 o;uniform vec4 uK;void main(){o=uK;}`,
  // 宣紙：底稿、乾掉的墨跡、還在流的墨，全部用「吸光」疊起來，所以顏色會像顏料一樣加深
  paper: `in vec2 v;out vec4 o;uniform sampler2D uDye,uStain,uBase,uPap;uniform vec4 uView;uniform vec2 uStage;uniform float uStainV,uWetV,uFleck,uWeave,uRound,uTime,uLim,uMg,uSat,uCld,uFgg;uniform vec3 uP0,uP1,uM0,uM1,uMul,uAdd;uniform vec4 uLt;
  vec3 GR(vec3 c,vec2 w){float l=dot(c,vec3(.3,.59,.11));vec3 g=mix(vec3(l),c,uSat)*uMul+uAdd;return mix(g,c,uLt.w*(1.-smoothstep(.15,1.,distance(w,uLt.xy)/uLt.z)));}
  float box(vec2 w){return uRound>.5?min(uStage.x,uStage.y)*.5-length(w-uStage*.5):min(min(w.x,uStage.x-w.x),min(w.y,uStage.y-w.y));}
  void main(){vec2 w=uView.xy+v*uView.zw;vec4 n=texture(uPap,w/230.),m=texture(uPap,w/840.+.31),h=texture(uPap,w/71.);vec2 f=(n.rg-.5)*2.,g=(h.rg-.5)*2.;
  float sd=box(w)+f.x*1.6+g.y*1.1;
  vec2 q=v+(f*3.2+g)/uView.zw,e=2.2/uView.zw;vec3 d=texture(uDye,q).rgb;float s0=dot(texture(uDye,q+vec2(e.x,0.)).rgb-texture(uDye,q-vec2(e.x,0.)).rgb,vec3(.33)),s1=dot(texture(uDye,q+vec2(0.,e.y)).rgb-texture(uDye,q-vec2(0.,e.y)).rgb,vec3(.33));
  float edge=min(sqrt(s0*s0+s1*s1)*1.6,.5);d=1.15*(1.-exp(-d*1.05));d+=d*edge*1.5+edge*.1*step(.02,d.r+d.g+d.b);
  vec2 su=(w+f*1.5+g*1.1)/uStage;vec3 st=texture(uStain,su).rgb,bs=texture(uBase,su).rgb;st=-log(1.-min(st,vec3(.985)))*uStainV;{float mx=max(st.r,max(st.g,st.b))+1e-4;st*=uLim*(1.-exp(-mx/uLim))/mx;}
  float gr=.42+.62*n.r+.55*h.r;vec3 k=(d*uWetV+st)*gr;
  if(uMg>0.){vec2 bz=uStage+2.*uMg,bu=(w+uMg)/bz;vec4 L=texture(uBase,bu);float wt=clamp((1.-L.a)/.7,0.,1.);
    if(wt>.02){vec2 a=vec2(sin(w.y*.11+uTime*1.3+f.x*2.),cos(w.x*.07-uTime*.9+f.y*2.))*1.5*wt;L.rgb=texture(uBase,bu+a/bz).rgb;float y=w.y/15.+texture(uPap,w/vec2(300.,170.)+uTime*vec2(.006,.002)).g*5.,l=abs(fract(y)-.5)*2.,br=smoothstep(.54,.74,texture(uPap,w/vec2(210.,90.)-uTime*vec2(.012,.004)).g);L.rgb+=(1.-smoothstep(.0,.2,l))*br*.34*wt;}
    vec3 c=L.rgb*(.97+.06*n.r)*exp(-k*vec3(2.9));if(uCld>0.){float q=texture(uPap,w/1900.+uTime*vec2(.0030,.0017)).a*.7+texture(uPap,w/760.+uTime*vec2(.0052,.0021)).a*.3;c*=1.-uCld*smoothstep(.46,.66,q);}
    c=GR(c,w);if(uFgg>0.){float q=texture(uPap,w/900.+uTime*vec2(.009,.003)).a*.6+texture(uPap,w/420.-uTime*vec2(.006,.004)).a*.4;c=mix(c,vec3(.86,.88,.88),uFgg*smoothstep(.40,.72,q));}o=vec4(c,1.);return;}
  vec3 pap=mix(uP0,uP1,smoothstep(.25,.85,m.a)*.6+.5*exp(-max(sd,0.)/70.));pap*=.955+.06*n.g+.035*h.r;pap+=(n.b-.5)*.05;
  if(uWeave>0.){float a=sin(w.x*2.6)*.5+.5,b=sin(w.y*2.6)*.5+.5;pap*=1.-uWeave*(.07*a*b+.05*abs(a-b));}
  if(uFleck>0.){vec4 z=texture(uPap,w/97.+.17),y=texture(uPap,w/29.+.4);float t=smoothstep(.70,.73,z.g*.7+y.r*.4)*uFleck;pap=mix(pap,vec3(.80,.62,.25)*(.85+.4*y.g),t*.75);}
  vec3 c=pap*mix(vec3(1.),bs,.72+.4*n.r)*exp(-k*vec3(2.9));
  if(sd<3.){vec2 p=w/34.;vec2 r=vec2(p.x+p.y,p.x-p.y),a=abs(fract(r)-.5);float ln=smoothstep(.05,.02,min(a.x,a.y)),fl=smoothstep(.2,.15,length(fract(r+.5)-.5)+.03*sin(atan(fract(r+.5).y-.5,fract(r+.5).x-.5)*4.));
    vec3 mt=mix(uM0,uM1,max(ln*.35,fl*.6));mt*=.93+.10*sin(w.x*3.1)*sin(w.y*3.1)+.05*n.g;float ds=-sd;mt=mix(mt,vec3(.93,.88,.76),smoothstep(1.2,.4,abs(ds-9.)));mt*=1.-.5*exp(-max(ds,0.)/6.);c=mix(mt,c,smoothstep(-.8,.8,sd));}
  o=vec4(c,1.);}`,
  post: `in vec2 v;out vec4 o;uniform sampler2D uSc,uPap;uniform vec2 uWorld,uSh;uniform vec4 uShock[4],uEdge,uVig,uSpot,uFlash;uniform float uWipe,uTime;uniform vec3 uWc,uSpC;
  void main(){vec2 w0=vec2(v.x,1.-v.y)*uWorld,w=w0+uSh;float ed=0.;for(int i=0;i<4;i++){vec2 d=w-uShock[i].xy;float l=length(d)+1e-3,k=(l-uShock[i].z)/24.,g=exp(-k*k)*uShock[i].w;w-=d/l*g*18.;ed+=g*clamp(k,-1.,1.)*.1;}
  vec3 c=texture(uSc,clamp(w/uWorld,0.,1.)).rgb*(1.-ed);
  if(uSpot.w>0.){float d=distance(w,uSpot.xy)+(texture(uPap,w/210.+uTime*.004).g-.5)*60.+(texture(uPap,w/520.-uTime*.007).a-.5)*70.;c=mix(c,uSpC,uSpot.w*smoothstep(uSpot.z*.6,uSpot.z*1.4,d));}
  float dv=length((v-.5)*vec2(1.7,1.9));c=mix(c,c*uVig.rgb*2.2+uVig.rgb*.25,uVig.a*smoothstep(.45,1.25,dv));c=mix(c,uEdge.rgb,uEdge.a*smoothstep(.5,1.1,dv));c=mix(c,uFlash.rgb,uFlash.a);
  if(uWipe>0.){float n=texture(uPap,w0/420.).a*.62+texture(uPap,w0/110.).g*.3+texture(uPap,w0/40.).r*.12,t=uWipe*1.25-.12;c=mix(uWc*(.9+.2*texture(uPap,w0/60.).r),c,smoothstep(t-.035,t+.035,n));}
  o=vec4(c,1.);}`,
};
const SPLAT_V = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform vec4 uView;out vec2 c;flat out vec4 k;flat out float sd;
void main(){c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);k=b;sd=a.w;vec2 w=(a.xy+c*a.z-uView.xy)/uView.zw;gl_Position=vec4(w*2.-1.,0.,1.);}`;
const SPLAT = {
  vel: `in vec2 c;flat in vec4 k;flat in float sd;out vec4 o;void main(){float r2=dot(c,c);if(r2>1.)discard;float g=(1.-r2);g*=g;vec2 n=c/(sqrt(r2)+.08);o=vec4((k.xy+n*k.z+vec2(-n.y,n.x)*k.w)*g,0.,0.);}`,
  dye: `in vec2 c;flat in vec4 k;flat in float sd;out vec4 o;uniform sampler2D uPap;void main(){float n=textureLod(uPap,c*.2+vec2(sd,sd*.73),0.).g,m=textureLod(uPap,c*.45+vec2(sd*.4,sd),0.).r;float l=length(c),d=l*(1.+(n-.5)*1.5+(m-.5)*.5);o=vec4(k.rgb*smoothstep(1.,.1,d)*(1.-smoothstep(.62,1.,l)),0.);}`,
};
const QV = `#version 300 es
layout(location=0) in vec2 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aC;layout(location=3) in vec4 aA;layout(location=4) in vec4 aB;uniform vec4 uView;out vec2 uv,wp;out vec4 col;flat out vec4 A,B;
void main(){uv=aT;wp=aP;col=aC;A=aA;B=aB;gl_Position=vec4((aP-uView.xy)/uView.zw*2.-1.,0.,1.);}`;
// 種類：0 圖 1 弧筆 2 直筆 3 暈 4 墨漬 5 敵彈 6 扇形預警 7 長條預警 8 數字 9 煙火 10 月牙劍光 11 長鋒 12 墨爆 13 漩渦 14 圍地
const QF = `in vec2 uv,wp;in vec4 col;flat in vec4 A,B;out vec4 o;uniform sampler2D uAtl,uAt2,uAt3,uPap;uniform float uBoil,uTime,uAbs,uSat;uniform vec3 uPc,uMul,uAdd;uniform vec2 uAs,uAs2,uAs3;uniform vec4 uLt;
vec3 PA(float i){return i<.5?vec3(.97,.95,.90):i<1.5?vec3(.99,.78,.30):i<2.5?vec3(.58,.82,.96):i<3.5?vec3(1.,.64,.18):i<4.5?vec3(.47,.88,.62):i<5.5?vec3(.92,.20,.12):i<6.5?vec3(.93,.67,.36):i<7.5?vec3(.82,.95,1.):i<8.5?vec3(.74,.58,1.):i<9.5?vec3(.66,.95,.92):i<10.5?vec3(.66,.60,.95):i<11.5?vec3(1.,.86,.36):vec3(.78,.95,.25);}
float N(vec2 s){return texture(uPap,s).r;}float M(vec2 s){return texture(uPap,s).g;}float N0(vec2 s){return textureLod(uPap,s,0.).r;}
void main(){float kd=B.x,sd=B.y,a=0.;vec3 c=col.rgb;
if(kd<.5){vec2 q=textureLod(uPap,wp/38.+sd+uBoil,0.).rg-.5;vec2 gx=dFdx(uv),gy=dFdy(uv);vec4 t;float h;if(B.w<.5){t=textureGrad(uAtl,uv+q*A.w/uAs,gx,gy);h=textureLod(uAtl,uv+q*3.*A.w/uAs,3.4).a;}else if(B.w<1.5){t=textureGrad(uAt2,uv+q*A.w/uAs2,gx,gy);h=textureLod(uAt2,uv+q*3.*A.w/uAs2,3.4).a;}else{t=textureGrad(uAt3,uv+q*A.w/uAs3,gx,gy);h=textureLod(uAt3,uv+q*3.*A.w/uAs3,3.4).a;}
  vec3 r=t.rgb/max(t.a,.004);if(uAbs<.5){float l=dot(r,vec3(.3,.59,.11));r=mix(mix(mix(vec3(l),r,uSat)*uMul+uAdd,r,uLt.w*(1.-smoothstep(.15,1.,distance(wp,uLt.xy)/uLt.z))),r,.34);}r=mix(r,c,A.z);r=mix(r,A.x>0.?vec3(1.,.985,.94):vec3(.82,.09,.08),min(abs(A.x),1.));r*=.93+.14*N(wp/58.);
  a=t.a;float hl=h*B.z*(1.-a)*.62;if(A.y>0.){float n=N(wp/110.+sd)*.7+M(wp/120.+sd)*.45,k=smoothstep(A.y-.1,A.y+.05,n);a*=k;hl*=k;}
  o=vec4(r*a+vec3(.1,.09,.1)*hl,a+hl)*col.a;if(uAbs>.5)o=vec4(-log(max(r,vec3(.04)))*.33*a*col.a,0.);return;}
if(kd>7.5&&kd<8.5){vec4 t=texture(uAtl,uv);o=vec4(c*t.r+(B.z>.5?vec3(.08,.07,.09):uPc)*(t.a-t.r),t.a)*col.a;return;}
if(kd<1.5){float r=length(uv),H=A.z,t=(atan(uv.y,uv.x)+H)/(2.*H);if(t<0.||t>1.)discard;float full=step(3.1,H),tp=mix(pow(max(sin(t*3.14159),0.),max(A.w,.01)),1.,full),w=max(A.y*tp,.01),L=H*2.*A.x;
  float wb=(textureLod(uPap,vec2(t*L/260.+sd,sd*.7),0.).g-.5)*w*.8,rh=(r-A.x-wb)/w,n=N(wp/46.+sd+uBoil),br=mix(N0(vec2(rh*.10+sd*.3,t*L*.0009+sd)),N0(vec2(rh*.21+sd,t*L*.003+sd*.4)),.3),dr=B.z,aa=max(fwidth(r)/w,.02);
  a=1.-smoothstep(1.-aa*1.4-.14,1.+aa*.4,abs(rh)+(n-.5)*.42);a*=smoothstep(dr-.16,dr+.1,br);if(B.w<1.)a*=1.-smoothstep(B.w-.06,B.w+.004,t+(n-.5)*.04);}
else if(kd<2.5){float n=N(wp/50.+sd+uBoil),br=mix(N0(vec2(uv.y*.1+sd,uv.x*A.y*.0009+sd*.7)),N0(vec2(uv.y*.21+sd*.5,uv.x*A.y*.003+sd)),.3),dr=A.z*mix(.45,1.,uv.x),aa=max(fwidth(uv.y)*1.2,.02),w=1.;if(B.z>0.||B.w>0.){w=smoothstep(0.,max(B.z,.001),uv.x)*(1.-smoothstep(1.-max(B.w,.001),1.,uv.x));w=max(pow(w,.6),.02);}
  a=1.-smoothstep(1.-aa*1.5-.1,1.+aa*.3,abs(uv.y)/w+(n-.5)*A.w);if(A.z>0.)a*=smoothstep(dr-.12,dr+.1,br);if(A.x<1.)a*=1.-smoothstep(A.x-.03,A.x+.003,uv.x+(n-.5)*.04);}
else if(kd<3.5){float r=length(uv);a=max(0.,1.-r);a=a*a*(3.-2.*a);a=mix(a,pow(a,2.2),A.x);}
else if(kd<4.5){float r=length(uv),n=N(wp/150.+sd),m=M(wp/170.+sd*1.3),e=r+(n-.5)*A.y+(m-.5)*A.y*1.3,aa=max(fwidth(r)*1.1,.02);a=1.-smoothstep(.84-aa,.84+aa*.7,e);float w=mix(1.,.34+.66*smoothstep(.3,.84,e),A.w);a*=w*(.84+.32*n);a*=A.x>0.?smoothstep(A.x-.1,A.x+.05,n*.75+m*.4):1.;}
else if(kd<5.5){float r=length(uv),aa=max(fwidth(r)*1.1,.02),in_=1.-smoothstep(.60-aa,.60+aa*.4,r),out_=1.-smoothstep(.97-aa*1.5,.98,r);c=mix(A.rgb,c,in_);a=max(in_,out_);float hl=1.-smoothstep(.12,.3,length(uv+vec2(.2,.22)));c=mix(c,vec3(1.),hl*.8);}
else if(kd<6.5){float r=length(uv),an=abs(atan(uv.y,uv.x));float d=min(min(A.y-r,r-A.x+(A.x<=0.?99.:0.)),(A.z>3.1?99.:(A.z-an)*r));if(d<0.)discard;float ed=1.-smoothstep(1.2,2.6,d),n=N(wp/44.),ht=smoothstep(.35,.65,fract((wp.x+wp.y)/13.));float fl=step(r,mix(A.x,A.y,A.w));a=max(ed*.95,(.12+.2*fl+.07*ht)*(.7+.6*n));a=max(a,(1.-smoothstep(1.,2.6,abs(r-mix(A.x,A.y,A.w))))*.7);}
else if(kd<7.5){vec2 q=abs(uv);float d=min(A.x-q.x,A.y-q.y);if(d<0.)discard;float ed=1.-smoothstep(1.2,2.6,d),n=N(wp/44.),ht=smoothstep(.35,.65,fract((wp.x+wp.y)/13.));float x=(uv.x+A.x)/(2.*A.x);a=max(ed*.95,(.12+.2*step(x,A.w)+.07*ht)*(.7+.6*n));}
else if(kd>13.5){a=(.5+.5*smoothstep(.3,.7,fract((wp.x-wp.y)/13.)))*(.7+.6*N(wp/60.));}
else if(kd>12.5){float r=length(uv);if(r>1.)discard;float an=atan(uv.y,uv.x),ph=an*A.y+A.w*r*6.-A.x,n=N(uv*.9+sd),br=N0(vec2(r*.9+sd,an*.16+.5)),w=.5+.5*cos(ph+(n-.5)*.9),e=mix(.72,.36,smoothstep(B.z,.8,r))+(br-.5)*.5,aa=max(fwidth(w),.03);a=smoothstep(e-aa,e+aa,w)*smoothstep(B.z-.04,B.z+.12,r)*(1.-smoothstep(.88,1.,r+(n-.5)*.18));c=mix(c,PA(A.z),smoothstep(e+.16,e+.42,w)*(.55+.45*smoothstep(.3,.9,r)));c=mix(c,vec3(1.,.99,.95),smoothstep(.94,1.,w)*.8);}
else if(kd>11.5){float r=length(uv),an=atan(uv.y,uv.x)*.15915494,t=A.x,e=1.-pow(1.-min(t*2.1,1.),3.),s=textureLod(uPap,vec2(an+sd,sd*.7),1.).g*.6+textureLod(uPap,vec2(an*2.+sd*.4,sd*1.3+.2),0.).g*.4;s=smoothstep(.30,.92,s+(textureLod(uPap,vec2(an*5.+sd,sd*2.1),0.).r-.5)*.22);
  float R=e*(mix(.64,.30,A.y)+mix(.36,.78,A.y)*s*s)+.001,n=N(wp/44.+sd),aa=max(fwidth(r)*1.2,.02),ho=max(t*1.3-.22,0.)*A.w;a=1.-smoothstep(R-aa-.03,R+aa*.5,r+(n-.5)*.10);a*=mix(1.,smoothstep(ho*R-.12,ho*R+.06,r+(n-.5)*.24),step(.001,ho));a*=1.-smoothstep(.70,1.,t+(n-.5)*.35);
  float q=r/R+(n-.5)*.35;c=mix(c,PA(A.z),1.-smoothstep(.22,.70,q+t*.30));c=mix(c,vec3(1.,.98,.90),1.-smoothstep(.08,.36,q+t*.7));}
else if(kd>10.5){float x=uv.x,p=min(A.x,1.),er=clamp(A.x-1.,0.,1.),st=A.w,w=st<.5?pow(smoothstep(0.,.75,x),.7)*(1.-pow(smoothstep(.70,1.,x),1.5)):st<1.5?pow(x,.85)*(1.-smoothstep(.94,1.,x)):st<2.5?smoothstep(0.,.14,x)*(1.-smoothstep(.8,1.,x)):pow(max(sin(x*3.14159),0.),.85);w=max(w*(1.-er*.72),.004);
  float v=uv.y/w,n=N(wp/40.+sd),br=N0(vec2(uv.y*.16+sd,x*A.y*.0012-uTime*.9+sd*.7))*.65+N0(vec2(uv.y*.41+sd*.4,x*A.y*.004-uTime*1.5))*.35,aa=max(fwidth(uv.y)/w*1.2,.03);a=1.-smoothstep(.72-aa,1.+aa*.5,abs(v)+(br-.5)*.75);a*=1.-smoothstep(p-.05,p+.004,x+(n-.5)*.03);a*=mix(1.,smoothstep(er*1.25-.25,er*1.25+.02,x+(br-.5)*.6),step(.001,er));
  c=mix(c,PA(A.z),(1.-smoothstep(.10,.44,abs(v)))*B.w);c=mix(c,vec3(1.,.99,.95),(1.-smoothstep(.0,.15,abs(v)))*.95*B.w);}
else if(kd>9.5){float r=length(uv),H=A.z,t=(atan(uv.y,uv.x)+H)/(2.*H),sw=min(A.w,1.),er=clamp(A.w-1.,0.,1.);if(t<0.||t>1.)discard;float pr=pow(max(sin(pow(t,1.45)*3.14159),0.),.55),th=A.y*pr*(1.-er*.78)+.01,q=(A.x-r)/th;if(q<-.25||q>1.5)discard;
  float n=N(wp/36.+sd),br=N0(vec2(q*.19+sd,t*A.x*H*.0010+sd*.6))*.65+N0(vec2(q*.43+sd*.3,t*A.x*H*.0036+sd))*.35,aa=fwidth(r)/th+.01;a=smoothstep(-aa,aa,q+(n-.5)*.06)*(1.-smoothstep(.58,1.02,q+(br-.5)*1.0));a*=1.-smoothstep(sw-.07,sw+.005,t+(n-.5)*.03);if(er>0.){a*=smoothstep(er*1.3-.28,er*1.3,t+(br-.5)*.55);a*=smoothstep(er*.95-.22,er*.95+.12,br+.10);}
  c=mix(c,PA(B.z),(1.-smoothstep(.05,.16,abs(q-.13)))*.95);c=mix(c,vec3(1.,.99,.95),(1.-smoothstep(.0,.055,abs(q-.13)))*.95);}
else{float r=length(uv),t=A.x;vec2 q=uv*.55+vec2(sd,-uTime*.35+sd*1.7);float n=texture(uPap,q*.17).g*.66+texture(uPap,q*.15+.37).r*.38,e=1.-r*1.02-t*.75+(n-.5)*(1.25+t*.7);a=smoothstep(.0,.26,e)*(1.-smoothstep(.75,1.,t));c=mix(c,A.yzw,smoothstep(.34,.8,e));}
a*=col.a;if(a<.004)discard;if(uAbs>.5){o=vec4(-log(max(c,vec3(.04)))*.33*a,0.);return;}o=vec4(c*a,a);}`;

const MAXQ = 16000, VS = 13;
class Batch {
  constructor(max = MAXQ) { this.max = this.lim = max; this.f = new Float32Array(max * 4 * VS); this.u = new Uint32Array(this.f.buffer); this.n = 0; }
}
export const abs3 = (c, k = 1) => [-Math.log(Math.max(c[0], .04)) * .33 * k, -Math.log(Math.max(c[1], .04)) * .33 * k, -Math.log(Math.max(c[2], .04)) * .33 * k];

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no-webgl2');
    this.VW = 400; this.VH = 850; this.vx = this.vy = 0; this.zoom = 1; this.time = 0; this.boil = 0; this.scale = 1; this.S = 1;
    this.b = this.main = new Batch(); this.stamps = new Batch(1600); this.top = new Batch(1400); this.pc = [.965, .945, .895]; this.sv = { d: new Float32Array(320 * 8), n: 0, m: 320 }; this.sd = { d: new Float32Array(700 * 8), n: 0, m: 700 };
    this.shocks = []; this.shakeA = 0; this.flashC = [1, 1, 1]; this.flashA = 0; this.flashK = 5; this.edge = [.7, .05, .08, 0]; this.spot = [0, 0, 200, 0]; this.gr = { mul: [1, 1, 1], add: [0, 0, 0], sat: 1, vig: [.2, .2, .2, 0], li: 0, fog: 0, cld: 0, lt: [0, 0, 210, 0], b: null, a: null, t: 0, T: 0 }; this.spC = [.09, .085, .1]; this.wipe = 0; this.wipeC = [.09, .085, .1]; this.wet = .68; this.stainV = .8; this.dim = 1; this.shakeK = 1; this.am = 1; this.area = 340000;
    this.st = { w: 1000, h: 1000, round: 0, p0: [.945, .925, .87], p1: [.86, .83, .75], m0: [.36, .40, .38], m1: [.52, .52, .43], fleck: 0, weave: 0 };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    // 手機切到別的程式太久，顯示卡的資料可能會被收走：回來時全部重做一次
    canvas.addEventListener('webglcontextrestored', async () => { gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); this.scene = this.vel = this.stain = this.tA2 = this.tA3 = null; this.simKey = ''; const [at, pg, pb] = await this.rebuild?.() || []; this.lost = false; this.own = {}; this.simKey = ''; this.setup(at); this.setPage(pg); this.setPage(pb, 2); this.resize(this.cssW, this.cssH, this.dpr); const L = this.land; if (L) await this.setLand(L.st, L.S, L.seed, L.o); else this.setStage(this.st, this.baseCv); this.ready?.(); });
  }
  setup(atlas) {
    if (atlas) this.at = atlas; const gl = this.gl;
    this.half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); this.prog = {};
    for (const k in SH) this.prog[k] = this.link(TRI, HEAD + SH[k]); for (const k in SPLAT) this.prog['s_' + k] = this.link(SPLAT_V, HEAD + SPLAT[k]); this.prog.quad = this.link(QV, HEAD + QF);
    this.vaoE = gl.createVertexArray(); this.gen = (this.gen || 0) + 1;
    const ix = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); gl.bindVertexArray(null); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    const pp = this.pp ||= buildPaper(); this.tPap = this.tex(pp.size, pp.size, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pp.pixels, gl.REPEAT, true);
    if (this.at) { this.tAt = this.sheet(this.at.canvas); this.at.canvas.width = this.at.canvas.height = 1; this.slots = []; } this.pgs = [null, null, null]; this.tA2 = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.CLAMP_TO_EDGE); this.tA3 = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.CLAMP_TO_EDGE); this.rc = this.at?.rects || {};
    const w = new Uint8Array([255, 255, 255, 255]); this.tBase = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w, gl.CLAMP_TO_EDGE);
  }
  sheet(cv) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.generateMipmap(gl.TEXTURE_2D); return t; }
  // 換上一頁圖：1 是這張地圖的景物與妖獸，2 是首領。p 是 null 就把那一頁清掉
  setPage(p, i = 1) { if (this.lost || !this.pgs) return; const gl = this.gl, T = i > 1 ? 'tA3' : 'tA2'; if (p) { if (this[T]) gl.deleteTexture(this[T]); this[T] = this.sheet(p.canvas); p.canvas.width = p.canvas.height = 1; for (const n in p.rects) for (const r of p.rects[n]) r.pg = i; this.pgs[i] = { id: p.id, W: p.W, H: p.H, rects: p.rects }; } else if (this.pgs[i]) { gl.deleteTexture(this[T]); this[T] = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.CLAMP_TO_EDGE); this.pgs[i] = null; } this.rc = { ...this.at.rects, ...(this.pgs[1]?.rects || {}), ...(this.pgs[2]?.rects || {}), ...(this.own || {}) }; }
  // 把一把兵器握在手上的樣子畫進空位：L 是 [[名字, 畫布資料], …]
  setSlots(L) { if (this.lost || !this.at) return; const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tAt); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.own ||= {}; for (const [i, name, d] of L) { const r = this.at.rects['slot' + i]; gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, r.y, gl.RGBA, gl.UNSIGNED_BYTE, d.c); if (this.slots[i]) { delete this.own[this.slots[i]]; delete this.rc[this.slots[i]]; } this.slots[i] = name; this.own[name] = this.rc[name] = [{ u0: r.u0, v0: r.v0, u1: r.u1, v1: r.v1, w: d.w, h: d.h, ax: d.ax, ay: d.ay }]; } gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); }
  // 每一批圖形輪流用三個緩衝區：手機的繪圖晶片還在畫上一幀時，不必停下來等
  bufs(b, quad) {
    const gl = this.gl; if (b.gen !== this.gen) { b.gen = this.gen; b.k = 0; b.vb = [0, 1, 2].map(() => {
      const v = gl.createVertexArray(), f = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, f); gl.bufferData(gl.ARRAY_BUFFER, quad ? b.max * 4 * VS * 4 : b.m * 32, gl.DYNAMIC_DRAW);
      const at = (i, n, t, norm, st, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, st, off); }; if (quad) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); at(0, 2, gl.FLOAT, false, VS * 4, 0); at(1, 2, gl.FLOAT, false, VS * 4, 8); at(2, 4, gl.UNSIGNED_BYTE, true, VS * 4, 16); at(3, 4, gl.FLOAT, false, VS * 4, 20); at(4, 4, gl.FLOAT, false, VS * 4, 36); } else for (let i = 0; i < 2; i++) { at(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
      return { v, f }; }); } b.k = (b.k + 1) % 3; const o = b.vb[b.k]; gl.bindVertexArray(o.v); gl.bindBuffer(gl.ARRAY_BUFFER, o.f);
  }
  link(vs, fs) {
    const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h) + '\n' + s.slice(0, 200)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u };
  }
  tex(w, h, ifmt, fmt, type, data, wrap, mip) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; }
  fbo(w, h, half) { const gl = this.gl, t = half ? this.tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.CLAMP_TO_EDGE) : this.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.CLAMP_TO_EDGE), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h, ok, px: [1 / w, 1 / h] }; }
  dbl(w, h, half) { return { a: this.fbo(w, h, half), b: this.fbo(w, h, half), swap() { const t = this.a; this.a = this.b; this.b = t; } }; }
  free(...l) { const gl = this.gl; for (const o of l) { if (!o) continue; if (o.a) this.free(o.a, o.b); else { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); } } }
  resize(cssW, cssH, dpr) {
    this.cssW = cssW; this.cssH = cssH; this.dpr = dpr; let s = Math.sqrt(cssW * cssH / this.area); s = Math.min(s, Math.min(cssW, cssH) / 370 * Math.sqrt(340000 / this.area)); this.S = s; this.VW = cssW / s; this.VH = cssH / s;
    const w = Math.max(2, Math.round(cssW * dpr * this.scale)), h = Math.max(2, Math.round(cssH * dpr * this.scale)); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.free(this.scene); this.scene = this.fbo(w, h, false);
    const key = Math.round(this.VW) + 'x' + Math.round(this.VH) + (this.lowSim ? 'L' : ''); if (this.simKey !== key) {
      this.free(this.vel, this.prs, this.dvg, this.crl, this.dye); this.cell = this.lowSim ? 6.5 : 5; const sw = Math.round(this.VW / this.cell), sh = Math.round(this.VH / this.cell), q = this.lowSim ? .5 : .72, dw = Math.round(this.VW * q), dh = Math.round(this.VH * q);
      this.vel = this.dbl(sw, sh, this.half); this.fluid = this.half && this.vel.a.ok; this.prs = this.dbl(sw, sh, this.fluid); this.dvg = this.fbo(sw, sh, this.fluid); this.crl = this.fbo(sw, sh, this.fluid); this.dye = this.dbl(dw, dh, this.fluid); this.simKey = key;
    }
  }
  setStage(st, base) { // base：底稿（白底的畫布，用乘的）
    this.st = { ...this.st, ...st }; this.baseCv = base; this.mg = 0; this.land = this.wet_ = null; const gl = this.gl, k = Math.min(1, 1536 / Math.max(st.w, st.h)); this.free(this.stain); this.stain = this.fbo(Math.round(st.w * k), Math.round(st.h * k), false);
    gl.deleteTexture(this.tBase); this.tBase = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tBase); if (base) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, base); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.generateMipmap(gl.TEXTURE_2D);
    this.clearDye();
  }
  // 新的地圖：在顯示卡上把整塊地畫成一張大圖，四周多畫 MG 的懸崖與雲海。分成小塊畫，手機才不會頓住
  async setLand(st, S, seed, o = {}) {
    this.setStage(st, null); const gl = this.gl, MG = 100, W = S.w + MG * 2, H = S.h + MG * 2, K = Math.min(o.k || (this.lowSim ? 1 : 1.5), 3400 / Math.max(W, H), gl.getParameter(gl.MAX_TEXTURE_SIZE) / Math.max(W, H)), f = this.fbo(Math.round(W * K), Math.round(H * K), false); this.prog.land ||= this.link(TRI, HEAD + LAND_FS); const mask = maskOf(S, seed), tm = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask); for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    const N = o.sync ? 1 : 4, U = landU(S), tw = Math.ceil(f.w / N), th = Math.ceil(f.h / N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * tw, y = j * th, w = Math.min(tw, f.w - x), h = Math.min(th, f.h - y); if (w <= 0 || h <= 0) continue; this.use('land', f, { ...U, uMask: tm, uPap: this.tPap, uSize: [S.w, S.h], uSeed: seed % 97, uBox: [-MG + x / K, -MG + y / K, w / K, h / K] }); gl.viewport(x, y, w, h); this.tri(); if (N > 1) { gl.flush(); o.onP?.((j * N + i + 1) / N / N); await new Promise(r => setTimeout(r)); if (this.lost) return; } }
    gl.deleteTexture(tm); gl.deleteFramebuffer(f.f); gl.deleteTexture(this.tBase); this.tBase = f.t; gl.bindTexture(gl.TEXTURE_2D, f.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); this.mg = MG; this.land = { st, S, seed, o }; const d = mask.getContext('2d').getImageData(0, 0, mask.width, mask.height).data; this.wet_ = { w: mask.width, h: mask.height, k: mask.width / S.w, d };
  }
  // 這一點是不是在水裡（踩水的漣漪用）
  water(x, y) { const m = this.wet_; if (!m) return 0; const i = clamp(x * m.k | 0, 0, m.w - 1), j = clamp(y * m.k | 0, 0, m.h - 1); return clamp((m.d[(j * m.w + i) * 4] / 255 - .44) * 5, 0, 1); }
  clearDye() { const gl = this.gl; for (const f of [this.dye?.a, this.dye?.b, this.vel?.a, this.vel?.b]) if (f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } this.jump = true; }
  look(cx, cy, zoom = 1) { this.zoom = zoom; const w = this.VW / zoom, h = this.VH / zoom, x = cx - w / 2, y = cy - h / 2; this.dxv = (this.dxv || 0) + x - this.vx; this.dyv = (this.dyv || 0) + y - this.vy; this.vx = x; this.vy = y; }
  seen(x, y, m = 60) { return x > this.vx - m && y > this.vy - m && x < this.vx + this.VW / this.zoom + m && y < this.vy + this.VH / this.zoom + m; }

  /* ---------- 畫法 ---------- */
  q(x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1, u2, v2, u3, v3, c, al, a0, a1, a2, a3, b0, b1, b2, b3) {
    const b = this.b; if (b.n >= b.lim) return; const f = b.f, u = b.u, C = ((clamp(al, 0, 1) * this.am * 255 + .5 | 0) << 24 | (clamp(c[2], 0, 1) * 255 + .5 | 0) << 16 | (clamp(c[1], 0, 1) * 255 + .5 | 0) << 8 | (clamp(c[0], 0, 1) * 255 + .5 | 0)) >>> 0; let o = b.n++ * 4 * VS;
    for (let i = 0; i < 4; i++) { f[o] = i === 0 ? x0 : i === 1 ? x1 : i === 2 ? x2 : x3; f[o + 1] = i === 0 ? y0 : i === 1 ? y1 : i === 2 ? y2 : y3; f[o + 2] = i === 0 ? u0 : i === 1 ? u1 : i === 2 ? u2 : u3; f[o + 3] = i === 0 ? v0 : i === 1 ? v1 : i === 2 ? v2 : v3; u[o + 4] = C; f[o + 5] = a0; f[o + 6] = a1; f[o + 7] = a2; f[o + 8] = a3; f[o + 9] = b0; f[o + 10] = b1; f[o + 11] = b2; f[o + 12] = b3; o += VS; }
  }
  // 以 (x,y) 為中心、轉 rot 的方塊；uv 是方塊內的座標（單位跟 hw、hh 相同再乘 k）
  box(x, y, hw, hh, rot, ku, kv, c, a, a0, a1, a2, a3, b0, b1, b2, b3) { const s = Math.sin(rot), o = Math.cos(rot), ax = o * hw, ay = s * hw, bx = -s * hh, by = o * hh, u = ku, v = kv; this.q(x - ax - bx, y - ay - by, x + ax - bx, y + ay - by, x - ax + bx, y - ay + by, x + ax + bx, y + ay + by, -u, -v, u, -v, -u, v, u, v, c, a, a0, a1, a2, a3, b0, b1, b2, b3); }
  // 圓的東西：小的用方塊，大的削掉四個角（八角形），少算一成七的面積
  disc(x, y, hw, hh, rot, k, c, a, a0, a1, a2, a3, b0, b1, b2, b3) {
    if (hw * hh < 900) return this.box(x, y, hw, hh, rot, k, k, c, a, a0, a1, a2, a3, b0, b1, b2, b3); if (!this.seen(x, y, Math.max(hw, hh))) return;
    const s = Math.sin(rot), o = Math.cos(rot), g = .4142, X = (u, v) => x + o * hw * u - s * hh * v, Y = (u, v) => y + s * hw * u + o * hh * v, T = (l0, l1, v0, v1) => this.q(X(-l0, v0), Y(-l0, v0), X(l0, v0), Y(l0, v0), X(-l1, v1), Y(-l1, v1), X(l1, v1), Y(l1, v1), -l0 * k, v0 * k, l0 * k, v0 * k, -l1 * k, v1 * k, l1 * k, v1 * k, c, a, a0, a1, a2, a3, b0, b1, b2, b3); T(g, 1, -1, -g); T(1, 1, -g, g); T(1, g, g, 1);
  }
  spr(name, fr, x, y, o) {
    const r = this.rc[name]?.[fr]; if (!r) return; const sc = o?.s ?? 1, sx = (o?.sx ?? 1) * sc, sy = (o?.sy ?? 1) * sc, rot = o?.rot || 0, ln = o?.lean || 0, s = Math.sin(rot), c = Math.cos(rot), X0 = -r.ax * sx, X1 = (r.w - r.ax) * sx, Y0 = -r.ay * sy, Y1 = (r.h - r.ay) * sy, l0 = -ln * Y0, l1 = -ln * Y1;
    const px = (a, b) => x + a * c - b * s, py = (a, b) => y + a * s + b * c; this.q(px(X0 + l0, Y0), py(X0 + l0, Y0), px(X1 + l0, Y0), py(X1 + l0, Y0), px(X0 + l1, Y1), py(X0 + l1, Y1), px(X1 + l1, Y1), py(X1 + l1, Y1), r.u0, r.v0, r.u1, r.v0, r.u0, r.v1, r.u1, r.v1, o?.tint || W1, o?.a ?? 1, o?.fl || 0, o?.dis || 0, o?.tm || 0, o?.warp ?? 2.2, 0, o?.seed || 0, o?.halo ?? .5, r.pg || 0);
  }
  // 弧筆：以 rot 為中心張開 ±H 的一筆；sweep 是畫到哪裡，flip 反向揮
  arc(x, y, R, w, rot, H, c, a, o) {
    const m = w * 1.8 + 2, e = R + m, f = o?.flip ? -1 : 1, s = Math.sin(rot), k = Math.cos(rot), tp = o?.taper ?? .7, sd = o?.seed ?? 0, dr = o?.dry ?? .3, sw = o?.sweep ?? 1; if (!this.seen(x, y, e)) return;
    if (R < 20 || R - m < R * .3) { const ax = k * e, ay = s * e, bx = -s * e * f, by = k * e * f; this.q(x - ax - bx, y - ay - by, x + ax - bx, y + ay - by, x - ax + bx, y - ay + by, x + ax + bx, y + ay + by, -e, -e, e, -e, -e, e, e, e, c, a, R, w, H, tp, 1, sd, dr, sw); return; }
    // 大圈只鋪筆畫經過的那一條帶子，中間空的地方不用算，手機才跑得順
    const h = Math.min(H, 3.1416), n = Math.max(2, Math.ceil(h * 2 / (R > 60 ? .4 : .63))), d = h * 2 / n, i0 = R - m, o1 = e / Math.cos(d / 2); let u0 = Math.cos(h), v0 = -Math.sin(h);
    for (let i = 1; i <= n; i++) { const t = -h + d * i, u1 = Math.cos(t), v1 = Math.sin(t), X = (u, v) => x + k * u - s * f * v, Y = (u, v) => y + s * u + k * f * v; if (sw >= 1 || (i - 1) / n < sw + .05) this.q(X(u0 * i0, v0 * i0), Y(u0 * i0, v0 * i0), X(u0 * o1, v0 * o1), Y(u0 * o1, v0 * o1), X(u1 * i0, v1 * i0), Y(u1 * i0, v1 * i0), X(u1 * o1, v1 * o1), Y(u1 * o1, v1 * o1), u0 * i0, v0 * i0, u0 * o1, v0 * o1, u1 * i0, v1 * i0, u1 * o1, v1 * o1, c, a, R, w, H, tp, 1, sd, dr, sw); u0 = u1; v0 = v1; }
  }
  ring(x, y, R, w, c, a, o) { this.arc(x, y, R, w, o?.rot ?? 0, 3.1416, c, a, o); }
  line(x0, y0, x1, y1, w, c, a, o) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; this.q(x0 - nx, y0 - ny, x1 - nx, y1 - ny, x0 + nx, y0 + ny, x1 + nx, y1 + ny, 0, -1, 1, -1, 0, 1, 1, 1, c, a, o?.prog ?? 1, l, o?.dry ?? .25, o?.rough ?? .5, 2, o?.seed ?? 0, o?.ti ?? .15, o?.to ?? .3); }
  // 順著一串點畫一筆；P 是 [x,y,x,y…]，w 是數字或 t→寬度
  ribbon(P, w, c, a, o) {
    const n = P.length / 2; if (n < 2) return; let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]); if (L < .5) return; const wf = typeof w === 'function' ? w : () => w; let l = 0, px0, py0, px1, py1, pt = 0; const dr = o?.dry ?? 0, ro = o?.rough ?? .3, sd = o?.seed ?? 0, pr = o?.prog ?? 1;
    for (let i = 0; i < n; i++) { const a0 = Math.max(0, i - 1), a1 = Math.min(n - 1, i + 1), dx = P[a1 * 2] - P[a0 * 2], dy = P[a1 * 2 + 1] - P[a0 * 2 + 1], d = Math.hypot(dx, dy) || 1; if (i) l += Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]); const t = l / L, h = wf(t) / 2, x0 = P[i * 2] + dy / d * h, y0 = P[i * 2 + 1] - dx / d * h, x1 = P[i * 2] - dy / d * h, y1 = P[i * 2 + 1] + dx / d * h; if (i) this.q(px0, py0, x0, y0, px1, py1, x1, y1, pt, -1, t, -1, pt, 1, t, 1, c, a, pr, L, dr, ro, 2, sd, 0, 0); px0 = x0; py0 = y0; px1 = x1; py1 = y1; pt = t; }
  }
  glow(x, y, r, c, a, sharp = 0, ry = r) { this.disc(x, y, r, ry, 0, 1, c, a, sharp, 0, 0, 0, 3, 0, 0, 0); }
  blot(x, y, r, c, a, o) { this.disc(x, y, r / .84 * (o?.sx ?? 1), r / .84 * (o?.sy ?? 1), o?.rot ?? 0, 1, c, a, o?.dis ?? 0, o?.rough ?? .3, 0, o?.wash ?? 0, 4, o?.seed ?? 0, 0, 0); }
  bullet(x, y, r, c, rim, a = 1) { this.box(x, y, r * 1.62, r * 1.62, 0, 1, 1, c, a, rim[0], rim[1], rim[2], 0, 5, 0, 0, 0); }
  cone(x, y, rot, H, r0, r1, c, a, prog) { this.box(x, y, r1 + 2, r1 + 2, rot, r1 + 2, r1 + 2, c, a, r0, r1, H, prog, 6, 0, 0, 0); }
  bar(x, y, rot, len, hw, c, a, prog) { this.box(x + Math.cos(rot) * len / 2, y + Math.sin(rot) * len / 2, len / 2, hw, rot, len / 2, hw, c, a, len / 2, hw, 0, prog, 7, 0, 0, 0); }
  /* 兵器專用的大筆：acc 是點綴色（0 紙白 1 金 2 青 3 火 4 玉 5 朱 6 土 7 冰 8 紫 9 風 10 陰 11 日 12 毒）；prog 0～1 是揮出，1～2 是消散 */
  moon(x, y, R, T, rot, H, c, a, prog, acc = 0, flip = 0, seed = 0) { const e = R + 5, f = flip ? -1 : 1, s = Math.sin(rot), k = Math.cos(rot), lo = H < 1.5 ? (R - T) * Math.cos(H) - 6 : -e, ax = k, ay = s, bx = -s * f, by = k * f, px = (u, v) => x + ax * u + bx * v, py = (u, v) => y + ay * u + by * v, w = H < 1.5 ? Math.min(e, R * Math.sin(H) + 8) : e; this.q(px(lo, -w), py(lo, -w), px(e, -w), py(e, -w), px(lo, w), py(lo, w), px(e, w), py(e, w), lo, -w, e, -w, lo, w, e, w, c, a, R, T, H, prog, 10, seed, acc, 0); }
  // style：0 槍尖（前段最寬、頭很尖）1 彗尾（越前面越寬）2 兩頭收 3 梭形
  lance(x0, y0, x1, y1, hw, c, a, prog, acc = 0, style = 0, seed = 0, core = 1) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * hw, ny = dx / l * hw; this.q(x0 - nx, y0 - ny, x1 - nx, y1 - ny, x0 + nx, y0 + ny, x1 + nx, y1 + ny, 0, -1, 1, -1, 0, 1, 1, 1, c, a, prog, l, acc, style, 11, seed, 0, core); }
  burst(x, y, r, c, a, age, acc = 0, seed = 0, spk = .6, hollow = 1) { this.disc(x, y, r * 1.2, r * 1.2, 0, 1.2, c, a, age, spk, acc, hollow, 12, seed, 0, 0); }
  swirl(x, y, r, c, a, phase, acc = 0, arms = 3, tw = .6, inner = .25, seed = 0) { this.disc(x, y, r, r, 0, 1, c, a, phase, arms, acc, tw, 13, seed, inner, 0); }
  poly(P, c, a) { for (let i = 1; i < P.length - 1; i++) this.q(P[0][0], P[0][1], P[i][0], P[i][1], P[0][0], P[0][1], P[i + 1][0], P[i + 1][1], 0, 0, 0, 0, 0, 0, 0, 0, c, a, 0, 0, 0, 0, 14, 0, 0, 0); }
  puff(x, y, r, c, a, age, hot, seed = 0) { this.disc(x, y, r * 1.25, r * 1.25, 0, 1.25, c, a, age, hot[0], hot[1], hot[2], 9, seed, 0, 0); }
  num(str, x, y, sz, c, a = 1, rim = 0, tight = .8) { let w = 0; for (const ch of str) w += (this.rc['g' + ch]?.w || .3) * tight; let X = x - w * sz / 2; for (const ch of str) { const r = this.rc['g' + ch]; if (!r) { X += .3 * sz; continue; } const k = r.w * tight * sz, m = X + k / 2, hw = r.w * sz / 2, hh = r.h * sz / 2; this.q(m - hw, y - hh, m + hw, y - hh, m - hw, y + hh, m + hw, y + hh, r.u0, r.v0, r.u1, r.v0, r.u0, r.v1, r.u1, r.v1, c, a, 0, 0, 0, 0, 8, 0, rim, 0); X += k; } }
  // 滴進紙裡的墨，會跟著水流散開；c 是真正的顏色
  ink(x, y, r, k, c = INK) { const s = this.sd; k *= this.inkK ?? 1; if (s.n >= s.m || !this.seen(x, y, 80)) return; const o = s.n++ * 8, d = s.d; d[o] = x; d[o + 1] = y; d[o + 2] = r; d[o + 3] = Math.random(); d[o + 4] = -Math.log(Math.max(c[0], .04)) * .33 * k; d[o + 5] = -Math.log(Math.max(c[1], .04)) * .33 * k; d[o + 6] = -Math.log(Math.max(c[2], .04)) * .33 * k; d[o + 7] = 0; }
  push(x, y, r, vx, vy, rad = 0, sw = 0) { const s = this.sv; if (s.n >= s.m) return; const o = s.n++ * 8; s.d.set([x, y, r, 0, vx, vy, rad, sw], o); }
  // 留在紙上的痕跡（一直到這一卷結束）
  stamp(fn) { const b = this.b, a = this.am; this.b = this.stamps; this.am = this.stK ?? 1; fn(this); this.b = b; this.am = a; }
  // 永遠看得清楚的一層：傷害數字與破墨的字，不受晝夜與黑暗影響
  over(fn) { const b = this.b; this.b = this.top; fn(this); this.b = b; }
  shock(x, y, amp = 1, speed = 520) { if (this.shocks.length > 3) this.shocks.shift(); this.shocks.push({ x, y, amp, speed, t: 0 }); }
  shake(a) { this.shakeA = Math.max(this.shakeA, a * this.shakeK); }
  flash(c, a, k = 5) { this.flashC = c; this.flashA = a * (this.calm ? .4 : 1); this.flashK = k; }
  // 天色：慢慢換過去。沒給就回到平常的白天
  setSky(k, T = 1.6) { const g = this.gr, b = { mul: k?.mul || [1, 1, 1], add: k?.add || [0, 0, 0], sat: k?.sat ?? 1, vig: k?.vig || [.2, .2, .2, 0], li: k?.light || 0, fog: k?.fog || 0, cld: k ? k.light ? 0 : .10 : 0 }; g.a = { mul: g.mul, add: g.add, sat: g.sat, vig: g.vig, li: g.li, fog: g.fog, cld: g.cld }; g.b = b; g.t = 0; g.T = T; if (!T) this.skyStep(1); }
  skyStep(dt) { const g = this.gr; if (g.b) { g.t += dt; const u = g.T ? Math.min(1, g.t / g.T) : 1, k = u * u * (3 - 2 * u), m = (a, b) => typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => v + (b[i] - v) * k); for (const q in g.b) g[q] = m(g.a[q], g.b[q]); if (u >= 1) g.b = null; } g.lt[3] = g.li * .8; }

  /* ---------- 每一幀 ---------- */
  use(name, target, set) {
    const gl = this.gl, P = this.prog[name]; gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, target ? target.w : this.cv.width, target ? target.h : this.cv.height); let unit = 0;
    for (const k in set) { const l = P.u[k], x = set[k]; if (l === undefined) continue; if (x instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(l, unit++); } else if (typeof x === 'number') gl.uniform1f(l, x); else if (x.length === 2) gl.uniform2f(l, x[0], x[1]); else if (x.length === 3) gl.uniform3f(l, x[0], x[1], x[2]); else gl.uniform4fv(l, x); }
  }
  tri() { const gl = this.gl; gl.bindVertexArray(this.vaoE); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  view() { return [this.vx, this.vy, this.VW / this.zoom, this.VH / this.zoom]; }
  splats(prog, s, target) { if (!s.n) return; const gl = this.gl; this.use(prog, target, { uView: this.view(), uPap: this.tPap }); this.bufs(s); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.d.subarray(0, s.n * 8)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n); gl.disable(gl.BLEND); s.n = 0; }
  flush(b, target, view, stain) {
    if (!b.n) return; const gl = this.gl; this.use('quad', target, { uView: view, uAtl: this.tAt, uAt2: this.tA2, uAt3: this.tA3, uPap: this.tPap, uMul: this.gr.mul, uAdd: this.gr.add, uSat: this.gr.sat, uLt: this.gr.lt, uBoil: stain ? 0 : this.boil, uTime: this.time, uAbs: stain ? 1 : 0, uPc: target ? [.965, .945, .895] : this.pc, uAs: [this.at.W, this.at.H], uAs2: this.pgs[1] ? [this.pgs[1].W, this.pgs[1].H] : [1, 1], uAs3: this.pgs[2] ? [this.pgs[2].W, this.pgs[2].H] : [1, 1] });
    this.bufs(b, 1); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.f.subarray(0, b.n * 4 * VS)); gl.enable(gl.BLEND); stain ? gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, b.n * 6, gl.UNSIGNED_SHORT, 0); gl.disable(gl.BLEND); b.n = 0;
  }
  stepFluid(dt) {
    const gl = this.gl, wd = [this.VW / this.zoom, this.VH / this.zoom], h = this.cell, { vel, prs, dvg, crl, dye } = this, sh = this.jump ? [2, 2] : [(this.dxv || 0) / wd[0], (this.dyv || 0) / wd[1]], O = [0, 0], Z = [0, 0, 0, 0]; this.dxv = this.dyv = 0; this.jump = false;
    if (this.fluid) {
      const px = vel.a.px, kv = Math.exp(-1.9 * dt); this.use('advect', vel.b, { uVel: vel.a.t, uSrc: vel.a.t, uWorld: wd, uShift: sh, uShV: sh, uDt: dt, uDecay: [kv, kv, kv, kv], uAmb: Z, uSub: 0 }); this.tri(); vel.swap(); this.splats('s_vel', this.sv, vel.a);
      this.use('curl', crl, { uVel: vel.a.t, uPx: px, uH: h }); this.tri(); this.use('vort', vel.b, { uVel: vel.a.t, uCurl: crl.t, uPx: px, uH: h, uDt: dt, uEps: 6 }); this.tri(); vel.swap(); this.use('div', dvg, { uVel: vel.a.t, uPx: px, uH: h }); this.tri(); this.use('copy', prs.b, { uSrc: prs.a.t, uK: [.8, .8, .8, .8] }); this.tri(); prs.swap();
      for (let i = 0; i < (this.lowSim ? 7 : 11); i++) { this.use('press', prs.b, { uP: prs.a.t, uDiv: dvg.t, uPx: px, uH: h }); this.tri(); prs.swap(); } this.use('grad', vel.b, { uP: prs.a.t, uVel: vel.a.t, uPx: px, uH: h }); this.tri(); vel.swap();
    } else this.sv.n = 0;
    const kd = Math.exp(-(this.decay ?? 1.15) * dt); this.use('advect', dye.b, { uVel: vel.a.t, uSrc: dye.a.t, uWorld: wd, uShift: sh, uShV: O, uDt: this.fluid ? dt : 0, uDecay: [kd, kd, kd, 1], uAmb: [0, 0, 3.4, this.time * .5], uSub: this.fluid ? 0 : .006 }); this.tri(); dye.swap(); this.splats('s_dye', this.sd, dye.a);
    if (this.stain) {
      // 舊的墨跡很慢地淡掉，紙才不會越打越黑
      if ((this.fadeT = (this.fadeT || 0) + dt) > .9) { this.fadeT = 0; this.use('fill', this.stain, { uK: [1 / 255, 1 / 255, 1 / 255, 0] }); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); this.tri(); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); }
      this.flush(this.stamps, this.stain, [0, 0, this.st.w, this.st.h], true);
    } else this.stamps.n = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  paperPass(target, view, wetV, stV = this.stainV * this.dim, lim = .2) { const s = this.st; this.use('paper', target, { uLim: lim, uDye: this.dye.a.t, uStain: this.stain.t, uBase: this.tBase, uPap: this.tPap, uView: view, uStage: [s.w, s.h], uMg: this.mg || 0, uStainV: stV, uWetV: wetV, uMul: this.gr.mul, uAdd: this.gr.add, uSat: this.gr.sat, uCld: this.gr.cld, uFgg: this.gr.fog * .5, uLt: this.gr.lt, uFleck: s.fleck, uWeave: s.weave, uRound: s.round, uTime: this.time, uP0: s.p0, uP1: s.p1, uM0: s.m0, uM1: s.m1 }); this.tri(); }
  frame(dt) {
    if (this.lost || !this.scene || !this.stain) { this.main.n = this.stamps.n = this.top.n = this.sv.n = this.sd.n = 0; return; }
    this.time += dt; this.skyStep(dt); this.boilT = (this.boilT || 0) + dt; if (this.boilT > .15) { this.boilT = 0; this.boil = Math.random(); } this.stepFluid(clamp(dt, 0, 1 / 30)); this.paperPass(this.scene, this.view(), this.wet * this.dim * (this.zoom < .97 ? 0 : 1)); this.flush(this.main, this.scene, this.view(), false);
    const Z = this.zoom, sh = new Float32Array(16); this.shocks = this.shocks.filter(s => (s.t += dt) < .8); this.shocks.forEach((s, i) => { const r = s.t * s.speed; sh.set([(s.x - this.vx) * Z, (s.y - this.vy) * Z, r * Z, s.amp * Math.max(0, 1 - s.t / .8) * Math.min(1, r / 40)], i * 4); });
    this.shakeA *= Math.exp(-8 * dt); const an = Math.random() * TAU, sk = this.shakeA; this.flashA *= Math.exp(-this.flashK * dt);
    const sp = this.spot; this.use('post', null, { uSc: this.scene.t, uPap: this.tPap, uWorld: [this.VW, this.VH], uSh: [Math.cos(an) * sk, Math.sin(an) * sk], uShock: sh, uEdge: this.edge, uVig: this.gr.vig, uTime: this.time, uSpC: this.spC, uSpot: [(sp[0] - this.vx) * Z, (sp[1] - this.vy) * Z, sp[2] * Z, sp[3]], uFlash: [...this.flashC, this.flashA], uWipe: this.wipe, uWc: this.wipeC }); this.tri();
    if (this.wipe > .12) this.top.n = 0; const V = this.view(); this.flush(this.top, null, [V[0], V[1] + V[3], V[2], -V[3]], false);
  }
  // 把整張紙（含裝裱的邊）輸出成一張畫
  painting(maxPx, draw, mg = 26) {
    const s = this.st, vw = s.w + mg * 2, vh = s.h + mg * 2, k = maxPx / Math.max(vw, vh), w = Math.round(vw * k), h = Math.round(vh * k), f = this.fbo(w, h, false), V = [-mg, -mg, vw, vh], gl = this.gl; this.paperPass(f, V, 0, .8, .4); if (draw) { const o = [this.vx, this.vy, this.zoom], b = this.b; this.b = this.tmp ||= new Batch(4000); this.b.n = 0; draw(this); this.flush(this.b, f, V, false); this.b = b;[this.vx, this.vy, this.zoom] = o; }
    const px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); this.free(f); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), 0, 0); return c;
  }
}
const W1 = [1, 1, 1], INK = [.09, .085, .1];

// 紙的紋理：R 細顆粒、G 中等起伏、B 纖維、A 大片濃淡
export function buildPaper(N = 512) {
  const rng = new Rng(20261225), out = new Uint8Array(N * N * 4);
  const layer = (cells, amp, acc) => { const g = new Float32Array(cells * cells).map(() => rng.f()); for (let y = 0; y < N; y++) { const v = y / N * cells, y0 = Math.floor(v), ty = v - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % cells) * cells, b = ((y0 + 1) % cells) * cells; for (let x = 0; x < N; x++) { const u = x / N * cells, x0 = Math.floor(u), tx = u - x0, sx = tx * tx * (3 - 2 * tx), i = x0 % cells, j = (x0 + 1) % cells; acc[y * N + x] += amp * lerp(lerp(g[a + i], g[a + j], sx), lerp(g[b + i], g[b + j], sx), sy); } } };
  const norm = a => { let lo = 1e9, hi = -1e9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / (hi - lo); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; }, fine = new Float32Array(N * N), mid = new Float32Array(N * N), big = new Float32Array(N * N);
  layer(256, 1, fine); layer(128, .8, fine); layer(64, .6, fine); layer(32, .35, fine); layer(32, 1, mid); layer(16, .8, mid); layer(64, .5, mid); layer(8, .5, mid); layer(4, 1, big); layer(8, .6, big); layer(16, .35, big); layer(32, .2, big); norm(fine); norm(mid); norm(big);
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  for (let i = 0; i < 520; i++) { const x = rng.r(0, N), y = rng.r(0, N), a = rng.r(0, TAU), l = rng.r(10, 70), k = rng.r(-.9, .9); g.strokeStyle = rng.chance(.55) ? `rgba(255,255,255,${rng.r(.08, .4)})` : `rgba(0,0,0,${rng.r(.06, .3)})`; g.lineWidth = rng.r(.5, 1.5); for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (x + ox < -80 || x + ox > N + 80 || y + oy < -80 || y + oy > N + 80) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 - Math.sin(a) * l * k * .4, y + oy + Math.sin(a) * l * .5 + Math.cos(a) * l * k * .4, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
  const f = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) { out[i * 4] = fine[i] * 255; out[i * 4 + 1] = mid[i] * 255; out[i * 4 + 2] = f[i * 4]; out[i * 4 + 3] = big[i] * 255; } return { pixels: out, size: N };
}
