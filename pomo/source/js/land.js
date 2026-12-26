// 地：每張地圖的底稿在顯示卡上畫一次，存成一張大圖。先用毛筆在小圖上決定哪裡是水、路、高地，再由著色器補上設色、皴法、水紋與草
import { Rng, TAU, clamp } from './util.js';
import { mk } from './brush.js';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/* 每張地圖的設色。g 地、m 草地三層、r 高地兩層、p 路、w 水兩層、k 線、s 筆觸、f 落葉；
   grass 草的密度、leaf 落葉、snow 雪、crack 裂紋、dune 沙紋、wave 水紋、gold 泥金、cun 皴 */
export const LAND = {
  qingqiu: { g: ['#e6d9b6', '#d2c094'], m: ['#c3d3a6', '#97ba92', '#639a84'], r: ['#6fa89b', '#2f7089'], p: '#f1e6c8', w: ['#cfe3d8', '#7fb3bb'], k: '#2b3a3a', s: '#3c6f5c', f: ['#e9a9a6', '#f6e3dc'], c: ['#f3f0e2', '#b9cfcb'], grass: 1, leaf: .35, snow: 0, crack: 0, dune: 0, wave: 1, gold: .5, cun: .8 },
  tianshan: { g: ['#eee2c4', '#dcc393'], m: ['#e4cf98', '#d2b06c', '#b58a54'], r: ['#d9cfc0', '#8f8a86'], p: '#f4ead2', w: ['#d3e9e1', '#7fbdb8'], k: '#4a2f1c', s: '#9a6a2e', f: ['#d9722e', '#e9b04a'], c: ['#fbf3df', '#dcc7a0'], grass: .8, leaf: .5, snow: .35, crack: 0, dune: 0, wave: .8, gold: 1, cun: 1 },
  beihai: { g: ['#eef1ee', '#cfdbe0'], m: ['#dfe8ea', '#b9ccd6', '#86a3b5'], r: ['#9fb0ba', '#4d6172'], p: '#f7f8f4', w: ['#bcd5de', '#6f9ab0'], k: '#26343f', s: '#7d97a8', f: ['#ffffff', '#c3d6e2'], c: ['#dfe9ee', '#7f9fb2'], grass: .12, leaf: 0, snow: 1, crack: 1, dune: .3, wave: .6, gold: 0, cun: 1 },
  donghai: { g: ['#ead9b2', '#d3bd8c'], m: ['#dfcfa2', '#b7bd92', '#7fa08a'], r: ['#8aa39c', '#4b6f74'], p: '#f3e7c8', w: ['#b9dcd2', '#64a5ae'], k: '#1f3b44', s: '#a08a58', f: ['#e6826a', '#f4e8d6'], c: ['#cfe6df', '#5fa0ab'], grass: .3, leaf: .12, snow: 0, crack: 0, dune: .8, wave: 1.2, gold: .25, cun: .7 },
  zhongshan: { g: ['#e3cfa8', '#c6a478'], m: ['#d6c497', '#b99d6c', '#8f7d55'], r: ['#b98766', '#7a5443'], p: '#ecdcbc', w: ['#c9d6c2', '#7fa398'], k: '#3a251c', s: '#7c5a35', f: ['#c5432a', '#e08a35'], c: ['#f1e6d2', '#c9b7a0'], grass: .7, leaf: 1, snow: 0, crack: 0, dune: 0, wave: .8, gold: .35, cun: 1 },
  dahuang: { g: ['#8f6f58', '#5e4237'], m: ['#7c5a48', '#553a33', '#3a2828'], r: ['#6d4a3f', '#33262a'], p: '#a5836a', w: ['#7e2f26', '#3f1518'], k: '#140d10', s: '#2a1c1e', f: ['#c9a24b', '#7e2f26'], c: ['#5b2a2a', '#1c1014'], grass: .25, leaf: .12, snow: 0, crack: .9, dune: .4, wave: .5, gold: .9, cun: 1.2 },
};

/* ---------- 小圖：紅＝水、綠＝路、藍＝高地 ---------- */
export function maskOf(S, seed) {
  const K = .25, c = mk(S.w * K, S.h * K), g = c.getContext('2d', { willReadFrequently: true }), R = new Rng(seed * 7 + 3), W = S.w, H = S.h; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(K, K); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  const N = 28, line = (P, w, ch, k = 1) => { for (let i = 0; i < N; i++) { const a = Math.round(255 * k / N); g.strokeStyle = ch === 0 ? `rgb(${a},0,0)` : ch === 1 ? `rgb(0,${a},0)` : `rgb(0,0,${a})`; g.lineWidth = w * (.25 + 1.5 * i / (N - 1)); g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let j = 1; j < P.length - 1; j++) g.quadraticCurveTo(P[j][0], P[j][1], (P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2); const e = P[P.length - 1]; g.lineTo(e[0], e[1]); g.stroke(); } };
  const blob = (x, y, rx, ry, ch, k = 1, rot = 0) => { for (let i = 0; i < N; i++) { const a = Math.round(255 * k / N), z = .35 + 1.3 * i / (N - 1); g.fillStyle = ch === 0 ? `rgb(${a},0,0)` : ch === 1 ? `rgb(0,${a},0)` : `rgb(0,0,${a})`; g.beginPath(); g.ellipse(x, y, rx * z, ry * z, rot, 0, TAU); g.fill(); } };
  const wander = (x0, y0, x1, y1, n, amp) => { const P = [[x0, y0]]; for (let i = 1; i < n; i++) { const u = i / n, l = Math.hypot(x1 - x0, y1 - y0) || 1, q = R.r(-amp, amp); P.push([x0 + (x1 - x0) * u - (y1 - y0) / l * q, y0 + (y1 - y0) * u + (x1 - x0) / l * q]); } P.push([x1, y1]); return P; };
  PLAN[S.id]?.({ line, blob, wander, R, W, H }); return c;
}
const PLAN = {
  qingqiu({ line, blob, wander, R, W, H }) { const y = H * R.r(.3, .7); line(wander(-60, y, W + 60, H - y + R.r(-120, 120), 6, 150), 84, 0); line(wander(W * R.r(.3, .7), -40, W * R.r(.3, .7), H + 40, 6, 170), 62, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R.r(-.2, .2), d = R.r(.34, .52); blob(W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, R.r(90, 190), R.r(60, 120), 2, .9, R.r(-.5, .5)); } },
  tianshan({ line, blob, wander, R, W, H }) { blob(W * R.r(.25, .4), H * R.r(.3, .7), 190, 120, 0, .9); blob(W * R.r(.65, .8), H * R.r(.2, .8), 120, 80, 0, .8); line(wander(-40, H * R.r(.4, .8), W + 40, H * R.r(.2, .6), 6, 150), 58, 1); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, d = R.r(.3, .52); blob(W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, R.r(90, 200), R.r(60, 130), 2, 1, R.r(-.5, .5)); } },
  beihai({ line, blob, wander, R, W, H }) { blob(W * .5, H * .5, W * .22, H * .16, 0, .55, R.r(-.4, .4)); for (let i = 0; i < 4; i++) blob(W * R.r(.1, .9), H * R.r(.1, .9), R.r(60, 120), R.r(40, 80), 0, .9, R.r(-.4, .4)); line(wander(W * .2, -40, W * .75, H + 40, 6, 140), 60, 1); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, d = R.r(.36, .52); blob(W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, R.r(80, 180), R.r(60, 110), 2, 1, R.r(-.5, .5)); } },
  donghai({ line, blob, wander, R, W, H }) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R.r(-.2, .2), d = R.r(.3, .5); blob(W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, R.r(130, 260), R.r(90, 170), 0, 1, R.r(-.5, .5)); } line(wander(-60, H * R.r(.2, .5), W + 60, H * R.r(.5, .8), 6, 180), 110, 0, .9); for (let i = 0; i < 5; i++) blob(W * R.r(.1, .9), H * R.r(.1, .9), R.r(50, 110), R.r(40, 70), 2, .8); line(wander(W * .3, H * .3, W * .7, H * .7, 4, 100), 60, 1); },
  zhongshan({ line, blob, wander, R, W, H }) { line(wander(W * R.r(.1, .4), -60, W * R.r(.6, .9), H + 60, 7, 150), 76, 0); line(wander(-40, H * R.r(.3, .7), W + 40, H * R.r(.3, .7), 6, 150), 60, 1); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, d = R.r(.3, .52); blob(W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, R.r(90, 190), R.r(60, 130), 2, 1, R.r(-.5, .5)); } },
  dahuang({ line, blob, wander, R, W, H }) { for (let i = 0; i < 4; i++) line(wander(W * R.r(0, 1), H * R.r(0, 1), W * R.r(0, 1), H * R.r(0, 1), 5, 120), R.r(26, 44), 0, .9); blob(W / 2, H / 2, 260, 200, 1, .8); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, d = R.r(.26, .52); blob(W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, R.r(90, 200), R.r(70, 140), 2, 1, R.r(-.5, .5)); } },
};

/* ---------- 著色器 ---------- */
export const LAND_FS = `in vec2 v;out vec4 o;uniform sampler2D uMask,uPap;uniform vec2 uSize,uMs;uniform float uSeed;uniform vec4 uBox,uK0,uK1,uEd;uniform vec3 uC0,uC1;uniform vec3 uG0,uG1,uM0,uM1,uM2,uR0,uR1,uP,uW0,uW1,uInk,uS,uF0,uF1;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed*.013);p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float a=h1(p);return vec2(a,h1(p+a*7.1+3.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.;a*=.5;}return s*1.066;}
float fb2(vec2 p){return vn(p)*.62+vn(p*2.3+9.)*.38;}
float bx(vec2 w){vec2 q=abs(w-uSize*.5)-uSize*.5+uEd.x;return min(max(q.x,q.y),0.)+length(max(q,0.))-uEd.x;}
vec3 mk_(vec2 w){return texture(uMask,w/uSize).rgb;}
// 一層淡彩：邊緣比較深，像顏料乾掉的痕跡
void wash(inout vec3 c,float n,float t,float s,vec3 pig,float k){float m=smoothstep(t-s,t+s,n),e=exp(-pow((n-t)/(s*1.6),2.));c=mix(c,pig,m*k);c*=1.-e*.10*k;}
// 一格一筆的短筆觸：回傳離最近那一筆多近
float strokes(vec2 w,float cell,float len,float th,float ang,float spread,float dens,out float id){float r=0.;id=0.;vec2 g=floor(w/cell);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 q=g+vec2(float(i),float(j)),h=h2(q);if(h1(q+31.7)>dens)continue;vec2 c=(q+h)*cell;float a=ang+(h.x-.5)*spread,l=len*(.55+.8*h.y);vec2 d=w-c,u=vec2(cos(a),sin(a));float t=clamp(dot(d,u)/l+.5,0.,1.),b=(t-.5)*(t-.5)*l*.35*(h.x>.5?1.:-1.);float dd=length(d-u*(t-.5)*l-vec2(-u.y,u.x)*b);float W=th*(.35+.9*sin(t*3.0+.1));float m=1.-smoothstep(W-.35,W+.35,dd);if(m>r){r=m;id=h.x;}}return r;}
void main(){vec2 w=uBox.xy+v*uBox.zw;float grass=uK0.x,leaf=uK0.y,snow=uK0.z,crack=uK0.w,dune=uK1.x,wave=uK1.y,gold=uK1.z,cun=uK1.w;
 vec2 wp=vec2(fb(w/260.+3.1),fb(w/260.+51.7))-.5;vec2 ww=w+wp*90.;float n0=fb(ww/420.+uSeed),n1=fb(ww/170.+7.),n2=fb(w/62.+13.),n3=fb(w/21.+29.);
 vec3 M=mk_(w+wp*46.+(vec2(n2,n3)-.5)*26.);float wat=M.r+(n2-.5)*.14+(n3-.5)*.05,pat=M.g+(n2-.5)*.3+(n3-.5)*.16,hi=M.b+(n1-.5)*.55+(n2-.5)*.24;
 // 地：兩三層淡彩疊出濃淡
 vec3 c=mix(uG0,uG1,smoothstep(.3,.72,n0*.7+n2*.3));wash(c,n1,.52,.05,uG1,.5);
 float mead=n0*.55+n1*.45+(n3-.5)*.05-pat*.5-smoothstep(.2,.6,wat)*.0;
 wash(c,mead,.36,.035,uM0,.9);wash(c,mead+(n2-.5)*.14,.46,.03,uM1,.62);wash(c,mead+(n2-.5)*.22,.56,.028,uM2,.42);
 float mm=smoothstep(.36,.46,mead)*(1.-smoothstep(.35,.55,pat));
 // 沙紋
 if(dune>0.){float y=w.y/9.+fb(w/90.+5.)*9.+n0*8.;float l=abs(fract(y)-.5)*2.;c=mix(c,uS,(1.-smoothstep(.0,.26,l))*.16*dune*(1.-mm*.6)*smoothstep(.35,.7,fb2(w/70.+40.)));}
 // 高地：低低的山坡。朝南的坡面用皴，坡頂是草，坡腳勾一道墨線
 float hm=0.;if(hi>.18){vec2 e=vec2(0.,7.);float hu=mk_(w-e+wp*46.).b,hd=mk_(w+e+wp*46.).b,k=(hu-hd)*4.2,face=smoothstep(.10,.55,k+(n2-.5)*.5+(n3-.5)*.2)*smoothstep(.24,.36,hi),back=smoothstep(.15,.6,-k)*smoothstep(.3,.5,hi),top=smoothstep(.52,.62,hi);hm=face;
  c=mix(c,mix(uM1,uM2,.35),top*.45*(1.-face));c=mix(c,uG0,back*.35);vec3 rk=mix(uR0,uR1,smoothstep(.30,.85,1.-hi+(n2-.5)*.5));c=mix(c,rk,face*.88);
  vec2 q=vec2(w.x+fb2(w/40.)*22.,w.y);float a=vn(vec2(q.x/3.2,q.y/26.)+n2*2.),b=vn(vec2(q.x/1.6+9.,q.y/15.)+n1*3.);float s=smoothstep(.57,.76,a*.6+b*.4+(n3-.5)*.28);c=mix(c,uInk,s*.42*cun*face);c=mix(c,uG0,smoothstep(.62,.8,vn(vec2(q.x/4.2+30.,q.y/30.)))*.34*face);
  float ft=face*(1.-smoothstep(.0,.10,abs(hi-.31-(n3-.5)*.05)));c=mix(c,uInk,ft*.38*smoothstep(.35,.6,n2+.1));}
 // 路：淡沙與碎石
 float pm=smoothstep(.46,.56,pat)*(1.-hm);{float e=exp(-pow((pat-.5)/.035,2.));c=mix(c,uP,pm*.82);c*=1.-e*.07;vec2 g=floor(w/11.),h=h2(g);vec2 d=w-(g+.25+h*.5)*11.;float r=1.2+2.2*h.y,dd=length(d*vec2(1.,1.35));if(h1(g+3.)<.34){float in_=1.-smoothstep(r-.5,r+.4,dd),rm=in_-(1.-smoothstep(r-1.3,r-.6,dd));c=mix(c,mix(uP,uR0,.35),in_*pm*.8);c=mix(c,uInk,rm*pm*.5);}}
 // 水：深淺、岸線、順著岸的水紋
 float wm=smoothstep(.455,.47,wat);if(wat>.36){float dp=clamp((wat-.46)/.5,0.,1.);vec3 wc=mix(uW0,uW1,smoothstep(.05,.8,dp+(n2-.5)*.25));float y=w.y/11.+(fb(w/vec2(120.,60.)+uSeed)-.5)*9.;float l=abs(fract(y)-.5)*2.,br=smoothstep(.38,.62,fb2(w/vec2(46.,20.)+71.));wc=mix(wc,vec3(1.),(1.-smoothstep(.05,.22,l))*.42*wave*br);float l2=abs(fract(y+.42)-.5)*2.;wc=mix(wc,uW1*.55,(1.-smoothstep(.04,.17,l2))*.30*wave*br);
  float sh=abs(fract((wat-.46)*16.)-.5)*2.;wc=mix(wc,vec3(1.,.99,.96),(1.-smoothstep(.1,.5,sh))*.45*(1.-smoothstep(.0,.2,dp)));c=mix(c,mix(uP,uG1,.5),smoothstep(.385,.44,wat)*.7);c=mix(c,wc,wm);float e=exp(-pow((wat-.4625)/.0075,2.));c=mix(c,uInk,e*.6*smoothstep(.3,.62,n2+.15));}
 float dry=1.-smoothstep(.40,.45,wat);
 // 裂紋（冰與焦土）
 if(crack>0.){vec2 q=(w+wp*30.)/74.,g=floor(q),f=q-g;float d1=9.,d2=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o_=vec2(float(i),float(j)),r=o_+h2(g+o_+5.)*.9-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}float e=sqrt(d2)-sqrt(d1),z=smoothstep(.45,.62,fb2(w/210.+90.));c=mix(c,mix(uInk,uF0,gold*.55),(1.-smoothstep(.006,.030,e+(n3-.5)*.03))*crack*z*.62*(1.-hm*.7));c=mix(c,vec3(1.),(1.-smoothstep(.02,.07,abs(e-.055)))*crack*z*.18*step(.5,snow));}
 // 雪：蓋在高處與背風的地方
 if(snow>0.){float s=n1*.5+n2*.3+hi*.45+(n3-.5)*.08;float m=smoothstep(.62-.24*snow,.68-.24*snow,s)*dry;vec3 sc=mix(vec3(.985,.99,.985),vec3(.80,.87,.92),smoothstep(.42,.7,fb2(w/38.+20.)));c=mix(c,sc,m*.88);float e=exp(-pow((s-.63+.24*snow)/.012,2.));c=mix(c,vec3(.56,.66,.74),e*.5*dry);}
 // 草：一叢一叢的短筆
 float id;if(grass>0.){float cl=smoothstep(.42,.66,fb2(w/95.+33.)+(n3-.5)*.2);float gd=mm*dry*(1.-pm)*(1.-hm*.75);float s1=strokes(w,7.5,8.,.62,-1.25,1.5,.62*grass*(.25+.75*cl),id);c=mix(c,mix(uS,uM2,id),s1*gd*.62);float s2=strokes(w+3.3,11.,12.,.85,-1.7,1.9,.42*grass*cl,id);c=mix(c,mix(uS*.72,uS,id),s2*gd*.72);float s3=strokes(w+7.7,9.,7.,.55,-1.45,1.6,.4*grass*(1.-cl),id);c=mix(c,mix(uG0,uM0,id),s3*gd*.55);}
 // 落葉、花瓣
 if(leaf>0.){for(int k=0;k<2;k++){float z=k==0?15.:23.;vec2 q=w+float(k)*17.3,g=floor(q/z),h=h2(g+float(k)*9.);float dn=smoothstep(.40,.7,fb2(w/130.+float(k)*21.));if(h1(g+77.)<leaf*.5*dn){vec2 d=q-(g+.2+h*.6)*z;float a=h.x*6.28;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;float r=2.1+1.3*h.y,l=length(d*vec2(.62,1.25));float m=1.-smoothstep(r-.6,r+.1,l);c=mix(c,mix(uF0,uF1,h.y)*(.86+.2*h.x),m*.9*dry);c=mix(c,uInk,(1.-smoothstep(.15,.45,abs(d.y)))*m*.35*dry);}}}
 // 點苔
 {vec2 g=floor(w/13.),h=h2(g+4.);float t=smoothstep(.45,.7,fb2(w/60.+8.))*(.35+hm);if(h1(g+13.)<.34*t){float d=length(w-(g+.2+h*.6)*13.);c=mix(c,mix(uInk,uM2,.45),(1.-smoothstep(.6,1.5+h.y,d))*.62*dry);}}
 // 泥金細點
 if(gold>0.){float z=vn(w/2.6+90.)*.6+vn(w/7.+20.)*.4;c=mix(c,vec3(.86,.68,.30),smoothstep(.80,.86,z)*gold*.55*(1.-wm));}
 // 顏料的顆粒與紙的深淺
 {vec4 z=texture(uPap,w/118.),y=texture(uPap,w/47.+.3);c*=.93+.08*z.r+.05*y.g+.04*(z.b-.5);}c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.05);
 // 地的盡頭：草邊、崖面、雲
 {float nz=(fb(w/58.+uSeed*3.)-.5)*26.+(n3-.5)*7.,sd=-bx(w)+nz;float H=uEd.y;if(sd<10.){float su=-bx(w-vec2(0.,H))+nz;vec3 cl=mix(uC1,uC0,smoothstep(.25,.75,fb2(w/64.+3.)));
   // 雲：一團一團往上疊，邊緣勾一道淡線
   float cy=1e9;vec3 cc=cl;for(int L=0;L<3;L++){float z=34.+float(L)*13.;vec2 q=w+vec2(float(L)*19.,float(L)*11.),g=floor(q/z);float best=9.;vec2 bd=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=g+vec2(float(i),float(j)),h=h2(k+float(L)*7.);vec2 d=(q-(k+.2+h*.6)*z)/(z*(.52+.34*h.x));float l=length(d*vec2(.82,1.15));if(l<best){best=l;bd=d;}}float m=1.-smoothstep(.93,1.,best);vec3 pc=mix(uC0,uC1,smoothstep(-.6,.9,bd.y+bd.x*.25))*(1.02-.03*float(2-L));pc=mix(pc,uInk,smoothstep(.86,.93,best)*(1.-smoothstep(.97,1.,best))*.26);cc=mix(cc,pc,m);}
   vec3 cf=mix(uR0,uR1,smoothstep(0.,1.,clamp((H-su)/H,0.,1.))*.9);{vec2 q=vec2(w.x+fb2(w/30.)*14.,w.y);float a=vn(vec2(q.x/3.6,q.y/30.)),b=vn(vec2(q.x/1.7+9.,q.y/18.));cf=mix(cf,uInk,smoothstep(.5,.74,a*.6+b*.4)*.5);cf=mix(cf,uG0,smoothstep(.62,.82,vn(vec2(q.x/4.6+30.,q.y/40.)))*.35);}
   float cm=smoothstep(-1.2,1.2,su);vec3 ou=mix(cc,cf,cm*uEd.z);float mist=smoothstep(H*.7,-4.,su)*uEd.z;ou=mix(ou,uC0,mist*.75*cm);float e=smoothstep(-1.1,1.1,sd);c=mix(c,mix(uM1,uM2,.6),(1.-smoothstep(2.,10.,sd))*.5);c=mix(ou,c,e);c=mix(c,uInk,exp(-sd*sd/2.6)*.72);wm*=e;}}
 o=vec4(clamp(c,0.,1.),1.-wm*.75);}`;

export function landU(S) { const L = LAND[S.id] || LAND.qingqiu; return { uG0: hex(L.g[0]), uG1: hex(L.g[1]), uM0: hex(L.m[0]), uM1: hex(L.m[1]), uM2: hex(L.m[2]), uR0: hex(L.r[0]), uR1: hex(L.r[1]), uP: hex(L.p), uW0: hex(L.w[0]), uW1: hex(L.w[1]), uInk: hex(L.k), uS: hex(L.s), uF0: hex(L.f[0]), uF1: hex(L.f[1]), uK0: [L.grass, L.leaf, L.snow, L.crack], uK1: [L.dune, L.wave, L.gold, L.cun], uC0: hex(L.c[0]), uC1: hex(L.c[1]), uEd: [S.rad ?? 150, 34, 1, 0] }; }
