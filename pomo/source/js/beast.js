// 畫妖獸的工具：分層打光、毛、鱗、羽、角、火焰、眼睛，還有四足獸的骨架。光一律從左上來。
import { Ink, C, mk } from './brush.js';
import { TAU, lerp, clamp } from './util.js';
const cos = Math.cos, sin = Math.sin, PI = Math.PI, hyp = Math.hypot, at = Math.atan2;

let NOISE = null;
function noise() { // 水漬：低頻的深淺變化，蓋在身體上才不會像一塊平塗的色紙
  if (NOISE) return NOISE; const N = 256, c = mk(N, N), g = c.getContext('2d'), s = mk(16, 16), h = s.getContext('2d'), im = h.createImageData(16, 16); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 256; i++) { const v = r() * 255; im.data.set([v, v, v, 255], i * 4); } h.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, N, N); g.globalAlpha = .5; g.drawImage(s, 0, 0, 16, 16, -40, -70, N * 2, N * 2); const m = mk(N * 2, N * 2), z = m.getContext('2d'); for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { z.save(); z.translate(x > 0 ? 0 : N * 2, y > 0 ? 0 : N * 2); z.scale(x, y); z.drawImage(c, 0, 0); z.restore(); } return NOISE = m;
}
const pool = []; let depth = 0; const grab = (i, W, H) => { const c = pool[i] ||= mk(W, H); c.width = W; c.height = H; return c; };
// 分層：先把剪影畫在另一張紙上，內緣左上打光、右下壓暗，再勾一圈有粗細的墨線，疊回去
export function layer(k, fn, o = {}) {
  const g = k.g, W = g.canvas.width, H = g.canvas.height, T = g.getTransform(), K = hyp(T.a, T.b), i = depth * 2, c = grab(i, W, H), q = c.getContext('2d'); q.setTransform(T); q.lineCap = q.lineJoin = 'round'; const n = Object.create(k); n.g = q; n.al = 1; depth++; fn(n); depth--; q.setTransform(1, 0, 0, 1, 0, 0);
  const rim = o.rim ?? [[1.5, 1.6, 1.6, '#ffe9c4', .34], [-1.6, -2, 2.4, '#05040a', .55]];
  if (o.tex !== 0) { const m = grab(i + 1, W, H), h = m.getContext('2d'), w = 340 * K / 3 * (o.ts || 1), x0 = -(k.r.f() * w * .5); for (let x = x0; x < W; x += w) for (let y = -w * .2; y < H; y += w) h.drawImage(noise(), x, y, w, w); h.globalCompositeOperation = 'destination-in'; h.drawImage(c, 0, 0); q.globalCompositeOperation = 'soft-light'; q.globalAlpha = o.tex ?? .5; q.drawImage(m, 0, 0); q.globalAlpha = 1; }
  if (rim.length) { const m = grab(i + 1, W, H), h = m.getContext('2d'); h.fillStyle = '#000'; h.fillRect(0, 0, W, H); h.globalCompositeOperation = 'destination-out'; h.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-atop'; for (const [dx, dy, b, col, a] of rim) { q.globalAlpha = a; q.shadowColor = col; q.shadowBlur = b * K; q.shadowOffsetX = dx * K; q.shadowOffsetY = dy * K; q.drawImage(m, 0, 0); } q.shadowColor = 'transparent'; q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; }
  const ln = o.line ?? .7, ring = G => { if (!ln) return; G.shadowColor = o.lc || '#121015'; G.shadowBlur = 0; const F = 20000; for (let j = 0; j < 10; j++) { const a = j / 10 * TAU, w = ln * K * (1 + .55 * cos(a - .9)); G.shadowOffsetX = F + cos(a) * w; G.shadowOffsetY = sin(a) * w; G.drawImage(c, -F, 0); } G.shadowColor = 'transparent'; G.shadowOffsetX = G.shadowOffsetY = 0; };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = k.al * (o.a ?? 1);
  if (o.fade) { const m = grab(i + 1, W, H), h = m.getContext('2d'); h.save(); ring(h); h.drawImage(c, 0, 0); h.restore(); h.setTransform(T); const [x0, y0, x1, y1] = o.fade, f = h.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); h.globalCompositeOperation = 'destination-out'; h.fillStyle = f; h.fillRect(-500, -500, 1000, 1000); g.drawImage(m, 0, 0); } else { ring(g); g.drawImage(c, 0, 0); } g.restore(); return k;
}
// 一片尖葉：毛、爪、牙、刺都用它。w 是根部的寬
export function blade(k, x0, y0, cx, cy, x1, y1, w, c, a = 1) {
  const g = k.g, d = at(cy - y0, cx - x0), nx = -sin(d) * w / 2, ny = cos(d) * w / 2, e = at(y1 - cy, x1 - cx), mx = -sin((d + e) / 2) * w * .34, my = cos((d + e) / 2) * w * .34; g.save(); g.globalAlpha = k.al * a; g.fillStyle = c; g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.quadraticCurveTo(cx + mx, cy + my, x1, y1); g.quadraticCurveTo(cx - mx, cy - my, x0 - nx, y0 - ny); g.quadraticCurveTo(x0 - cos(d) * w * .4, y0 - sin(d) * w * .4, x0 + nx, y0 + ny); g.fill(); g.restore(); return k;
}
// 沿著一條邊長毛。lean 是往前傾多少，bend 是彎多少；len、w 可以是函式
export function fur(k, pts, o = {}) {
  const P = k.curve(pts, 1), N = k.normals(P), m = P.length, n = o.n || 20, C_ = Array.isArray(o.c) ? o.c : [o.c || C.ink], F = v => typeof v === 'function' ? v : () => v, L = F(o.len ?? 6), W = F(o.w ?? 1.6), s = o.side || 1;
  for (let i = 0; i < n; i++) { const t = clamp((i + k.r.f() * (o.jit ?? .8)) / n, 0, 1), j = Math.round(t * (m - 1)), p = P[j], b = at(N[j][1] * s, N[j][0] * s) + (typeof o.lean === 'function' ? o.lean(t) : o.lean || 0) + (k.r.f() - .5) * (o.wild ?? .35), l = L(t) * (.72 + .56 * k.r.f()), q = b + (o.bend || 0) * (.7 + .6 * k.r.f()), x = p[0] - cos(b) * l * .12, y = p[1] - sin(b) * l * .12; blade(k, x, y, p[0] + cos(b) * l * .5, p[1] + sin(b) * l * .5, p[0] + cos(b) * l * .5 + cos(q) * l * .55, p[1] + sin(b) * l * .5 + sin(q) * l * .55, W(t), C_[i % C_.length], o.a ?? .95); } return k;
}
// 鱗：在已經畫好的地方鋪上一排排的弧
export function scales(k, x0, y0, x1, y1, z, c, a = .5, w = .5, rot = 0) { const g = k.g; g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = k.al * a; g.strokeStyle = c; g.lineWidth = w; g.translate((x0 + x1) / 2, (y0 + y1) / 2); g.rotate(rot); const hw = hyp(x1 - x0, y1 - y0) / 2; for (let r = 0, y = -hw; y < hw; y += z * .62, r++) for (let x = -hw + (r & 1) * z / 2; x < hw; x += z) { g.beginPath(); g.arc(x, y, z * .52, .15, PI - .15); g.stroke(); } g.restore(); return k; }
// 橫紋（虎紋）：一條條往下收的尖葉。list 是 [x, y, 長, 角度, 寬]
export function stripes(k, list, c = C.ink, a = .9) { k.atop(() => { for (const [x, y, l, r, w = 2] of list) blade(k, x, y, x + cos(r) * l * .5 + sin(r) * l * .16, y + sin(r) * l * .5 - cos(r) * l * .16, x + cos(r) * l, y + sin(r) * l, w, c, a); }); return k; }
export function spots(k, list, c = C.ink, a = .85) { k.atop(() => { for (const [x, y, r, q = 0] of list) { k.blob(x, y, r, r * .72, { c, a, rot: q, wob: .22, rough: .2 }); } }); return k; }
// 雲紋：一個捲，再拖一條尾巴
export function curl(k, x, y, r, d = 1, c = C.goldL, w = .9, a = .9, ro = 0, tail = 1.6) { const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26, q = ro + d * t * TAU * 1.35, u = r * (.12 + .88 * t); P.push([x + cos(q) * u, y + sin(q) * u]); } const q = ro + d * TAU * 1.35 + d * PI / 2; if (tail) P.push([P[26][0] + cos(q) * r * tail * .6, P[26][1] + sin(q) * r * tail * .6], [P[26][0] + cos(q - d * .5) * r * tail, P[26][1] + sin(q - d * .5) * r * tail]); return k.stroke(P, [w * .7, w, w * 1.1, w * .2], { c, a, rough: .05, step: .7 }); }
// 角：根粗尖細，帶環紋
export function horn(k, pts, w, o = {}) {
  const P = k.curve(pts, .8), N = k.normals(P), n = P.length; k.stroke(pts, [w + (o.ln ?? 1), w * .86 + (o.ln ?? 1), w * .5 + (o.ln ?? 1) * .8, .5], { c: C.ink, rough: .05 }); k.stroke(pts, [w, w * .84, w * .46, .2], { c: o.c || '#d9c9a4', rough: .05 }); const g = k.g; g.save(); g.strokeStyle = o.rc || '#5a4630'; g.globalAlpha = k.al * .7; g.lineWidth = .5; const m = o.rings ?? 6; for (let i = 1; i <= m; i++) { const t = i / (m + 1) * .8, j = Math.round(t * (n - 1)), h = lerp(w, w * .3, t) / 2; g.beginPath(); g.moveTo(P[j][0] + N[j][0] * h, P[j][1] + N[j][1] * h); g.quadraticCurveTo(P[Math.min(n - 1, j + 2)][0], P[Math.min(n - 1, j + 2)][1], P[j][0] - N[j][0] * h, P[j][1] - N[j][1] * h); g.stroke(); } g.restore();
  k.stroke(P.map((p, i) => [p[0] + N[i][0] * w * -.2 * (1 - i / n), p[1] + N[i][1] * w * -.2 * (1 - i / n)]), [w * .22, w * .18, .1], { c: '#fff6e0', a: .55, raw: true }); return k;
}
// 兇眼：斜斜的杏仁形，眼珠會發光。a 是往上挑的角度
export function eye(k, x, y, r, a = -.35, c = '#ffb52e', o = {}) {
  const g = k.g; if (o.glow !== 0) k.soft(x, y, r * (o.glow || 3.4), c.length > 7 ? c.slice(0, 7) : c, .55); g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = k.al; g.fillStyle = '#0e0b10'; g.beginPath(); g.moveTo(-r * 1.75, r * .1); g.quadraticCurveTo(-r * .1, -r * 1.55, r * 1.85, -r * .25); g.quadraticCurveTo(r * .2, r * 1.25, -r * 1.75, r * .1); g.fill();
  g.fillStyle = c; g.beginPath(); g.moveTo(-r * 1.3, r * .08); g.quadraticCurveTo(-r * .05, -r * .98, r * 1.4, -r * .16); g.quadraticCurveTo(r * .15, r * .86, -r * 1.3, r * .08); g.fill(); g.fillStyle = '#fff7da'; g.globalAlpha = k.al * .8; g.beginPath(); g.ellipse(r * .02, -r * .12, r * .52, r * .5, 0, 0, TAU); g.fill(); g.globalAlpha = k.al; g.fillStyle = '#120a08'; g.beginPath(); g.ellipse(r * .12, -r * .02, r * (o.slit ?? .16), r * .56, .1, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-r * .22, -r * .3, r * .17, 0, TAU); g.fill(); g.restore();
  if (o.brow) blade(k, x - cos(a) * r * 2.3, y - sin(a) * r * 2.3 - r * .2, x, y - r * 1.9, x + cos(a) * r * 2.4, y + sin(a) * r * 2.4 - r * .5, r * 1.1, o.bc || C.ink); return k;
}
// 火舌：外深內亮的三層尖葉。list：[x, y, 高, 往哪邊飄]
export function flames(k, list, f = 0, o = {}) { const cs = o.c || ['#a52312', '#e8651c', '#f8b43a', '#fff0b0'], z = [1, .78, .52, .28]; for (let q = 0; q < cs.length; q++) for (const [i, [x, y, h, d = 0, w = h * .42]] of list.entries()) { const s = sin((f / (o.n || 4) + i * .37) * TAU), H = h * z[q] * (1 + .1 * s); blade(k, x, y + h * .04 * q, x + d * H * .25 - s * w * .24, y - H * .55, x + d * H * .7 + s * w * .55, y - H, w * z[q], cs[q], .95); } return k; }
// 爪
export function claws(k, x, y, d, z, n = 3, c = '#efe4c8') { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * z * .42; blade(k, x + o * .6, y - z * .16, x + d * z * .45 + o, y - z * .3, x + d * z * .72 + o, y + z * .22, z * .34, C.ink); blade(k, x + o * .6, y - z * .14, x + d * z * .42 + o, y - z * .24, x + d * z * .62 + o, y + z * .16, z * .2, c); } return k; }
// 兩段骨頭：從 (ax,ay) 到 (bx,by)，回傳中間的關節。d 決定往哪邊彎
export function ik(ax, ay, bx, by, l1, l2, d) { let dx = bx - ax, dy = by - ay, D = hyp(dx, dy) || 1; const m = (l1 + l2) * .995; if (D > m) { dx *= m / D; dy *= m / D; D = m; } const a = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), b = at(dy, dx) + a * d; return [ax + cos(b) * l1, ay + sin(b) * l1]; }

// 四足獸的骨架。原點在兩腳中間的地面，臉朝右。身體、近側的腿各自一層，遠側的腿壓暗
export function quad(k, f, o) {
  const { L = 40, H = 24, Hh = H, ch = 11, wa = 7, hn = 9, c = C.ink, far = '#0e0c12', amp = 6, up = 3.4, n = 4, hoof, legw = 1, line = .7 } = o, sx = L / 2, hx = -L / 2, run = o.run || 0, T = f / n, bob = o.still ? 0 : -Math.abs(sin(T * TAU)) * (o.bob ?? 1.1), tilt = o.tilt || 0; const rim = o.rim, tex = o.tex, sh = o.sh || [0, 0];
  const foot = (x, p) => { const q = (T + p) * TAU; return o.still ? [x, 0] : [x + cos(q) * amp, -Math.max(0, -sin(q)) * up]; };
  const front = (q, x, p, s) => { const [fx, fy] = o.pose ? o.pose[p] : foot(x + (o.fr || 0), p), S = [x + sh[0], -H + ch * .2 + bob + sh[1]], W = [fx - (hoof ? .3 : 1.2), fy - H * (hoof ? .2 : .15)], E = ik(S[0], S[1], W[0], W[1], H * .46, H * .46, o.fb ?? 1); q.stroke([S, E, W, [fx, fy - (hoof ? 2.6 : 1.6)]], hoof ? [10 * legw, 6.4 * legw, 3.6 * legw, 3.2 * legw] : [11.5 * legw, 7.4 * legw, 4.4 * legw, 4.8 * legw], { c: s, rough: .05 }); o.legx?.(q, S, E, W, [fx, fy], 0, s); toe(q, fx, fy, s); };
  const hind = (q, x, p, s) => { const [fx, fy] = o.pose ? o.pose[p] : foot(x + (o.hr || 0), p), S = [x, -Hh + bob * .8 + 1], K = [fx - Hh * .17, fy - Hh * .34], N = ik(S[0], S[1], K[0], K[1], Hh * .46, Hh * .42, -1); q.stroke([S, N, K, [fx - .4, fy - (hoof ? 2.6 : 1.6)]], hoof ? [14 * legw, 8.6 * legw, 3.9 * legw, 3.4 * legw] : [15 * legw, 9.6 * legw, 4.2 * legw, 4.8 * legw], { c: s, rough: .05 }); o.legx?.(q, S, N, K, [fx, fy], 1, s); toe(q, fx, fy, s); };
  const toe = (q, x, y, s) => { if (hoof) q.shape([[x - 2.4, y - 4], [x + 2, y - 4.2], [x + 3.6, y + .2], [x - 2.6, y + .2]], { c: typeof hoof === 'string' ? hoof : '#1a1512', rough: .05 }); else { q.blob(x + 1.3 * legw, y - 1.7 * legw, 3.9 * legw, 2.3 * legw, { c: s, wob: .04, rough: .05 }); if (o.claw !== 0) claws(q, x + 4 * legw, y - .7, 1, 4.4 * legw, 3, o.claw || '#efe4c8'); } };
  layer(k, q => { hind(q, hx + 3, .5, far); front(q, sx - 3, 0, far); }, { rim: [[1, 1.2, 1.4, '#ffe9c4', .14]], line, tex: .3 }); if (o.back) o.back(k, bob);
  layer(k, q => {
    const B = [[hx - hn * .95, -Hh + 1.5], [hx - hn * .35, -Hh - hn * .82], [hx + L * .3, -(Hh + H) / 2 - wa * .72], [sx - 2, -H - ch * .86], [sx + ch * .72, -H - ch * .5], [sx + ch * 1.02, -H + ch * .2], [sx + ch * .4, -H + ch * .92], [hx + L * .52, -(Hh + H) / 2 + wa * .86], [hx + hn * .7, -Hh + wa * .55], [hx - hn * .3, -Hh + hn * .75]].map(([x, y]) => [x, y + bob]); q.shape(B, o.grad ? { grad: o.grad(bob), rough: .12, a: 1 } : { c, rough: .12, a: 1 }); o.neck?.(q, bob); if (o.belly) q.atop(() => q.soft(0, -H + ch * 1.15 + bob, L * .55, o.belly, .8, ch * .75)); o.pat?.(q, bob);
  }, { rim, line, tex });
  if (o.mid) o.mid(k, bob); layer(k, q => { hind(q, hx, 0, o.lc || c); o.patH?.(q, bob); }, { rim: o.rimL || rim, line, tex, fade: [hx, -Hh - 3 + bob, hx + 1, -Hh + hn * .85 + bob] }); layer(k, q => { front(q, sx, .5, o.lc || c); o.patF?.(q, bob); }, { rim: o.rimL || rim, line, tex, fade: [sx, -H - ch * .3 + bob, sx - 1, -H + ch * .62 + bob] }); if (o.front) o.front(k, bob); return bob;
}

// 一根羽毛
export function plume(k, x, y, a, L, w, c0, c1 = c0, o = {}) { const g = k.g, X = x + cos(a) * L, Y = y + sin(a) * L, b = o.bend || 0, cx = x + cos(a + b) * L * .55, cy = y + sin(a + b) * L * .55, gr = g.createLinearGradient(x, y, X, Y); gr.addColorStop(0, c0); gr.addColorStop(.62, c0); gr.addColorStop(1, c1); blade2(k, x, y, cx, cy, X, Y, w + (o.ln ?? .9), o.lc || '#121015'); blade2(k, x, y, cx, cy, X, Y, w, gr); if (o.shaft !== 0) k.stroke([[x, y], [cx, cy], [x + cos(a) * L * .9, y + sin(a) * L * .9]], [.7, .5, .2], { c: o.sc || '#fff6e055', a: .8 }); return k; }
// 中段最寬的葉形（羽毛用）
export function blade2(k, x0, y0, cx, cy, x1, y1, w, c) { const g = k.g, d = at(y1 - y0, x1 - x0), nx = -sin(d) * w / 2, ny = cos(d) * w / 2; g.save(); g.globalAlpha = k.al; g.fillStyle = c; g.beginPath(); g.moveTo(x0 + nx * .4, y0 + ny * .4); g.bezierCurveTo(lerp(x0, cx, .6) + nx * 1.15, lerp(y0, cy, .6) + ny * 1.15, lerp(cx, x1, .55) + nx * 1.25, lerp(cy, y1, .55) + ny * 1.25, x1, y1); g.bezierCurveTo(lerp(cx, x1, .55) - nx * 1.1, lerp(cy, y1, .55) - ny * 1.1, lerp(x0, cx, .6) - nx * 1.15, lerp(y0, cy, .6) - ny * 1.15, x0 - nx * .4, y0 - ny * .4); g.fill(); g.restore(); return k; }
// 翅膀：S 肩、E 肘、W 腕；a0→a1 是飛羽張開的角度。o.c = [飛羽根, 飛羽尖, 覆羽, 覆羽亮]
export function wing(k, S, E, W, a0, a1, o = {}) {
  const c = o.c || ['#2a2530', '#0f0d12', '#3a3440', '#6b6272'], P = o.p || 7, L = o.L || 34, w = o.w || 7; layer(k, q => {
    const n2 = o.s || 6; for (let i = 0; i < n2; i++) { const t = (i + .5) / n2, x = lerp(S[0], W[0], t), y = lerp(lerp(S[1], E[1], Math.min(1, t * 2)), W[1], Math.max(0, t * 2 - 1)); plume(q, lerp(lerp(S[0], E[0], Math.min(1, t * 2)), W[0], Math.max(0, t * 2 - 1)), y, lerp(a0, a1, .5 + (1 - t) * .5) + (o.sa || 0), L * lerp(.5, .72, t), w * 1.05, c[0], c[1], { bend: o.bend || 0 }); }
    for (let i = P - 1; i >= 0; i--) { const t = i / (P - 1), a = lerp(a0, a1, t * .62); plume(q, W[0], W[1], a, L * lerp(1, .8, t) * (o.lf ? o.lf(t) : 1), w, c[0], c[1], { bend: o.bend || 0 }); }
  }, { rim: [[1, 1.2, 1.4, '#ffe9c4', .22], [-1, -1.4, 2, '#05040a', .4]], line: 0, tex: .35 });
  layer(k, q => { q.stroke([S, E, W], [w * 1.7, w * 1.35, w * .8], { c: c[2], rough: .06 }); const n = o.cv || 9; for (let r = 1; r >= 0; r--) for (let i = 0; i < n; i++) { const t = (i + .5 * r) / n, x = lerp(lerp(S[0], E[0], Math.min(1, t * 2)), W[0], Math.max(0, t * 2 - 1)), y = lerp(lerp(S[1], E[1], Math.min(1, t * 2)), W[1], Math.max(0, t * 2 - 1)), a = lerp(a1, a0, t * .8) + (o.sa || 0); plume(q, x, y, a, L * (r ? .34 : .22), w * .82, r ? c[2] : c[3], c[2], { ln: .6, shaft: 0 }); } q.stroke([S, E, W], [w * .9, w * .7, w * .4], { c: c[2], rough: .06 }); }, { rim: [[1, 1.4, 1.2, '#ffe9c4', .4], [-1, -1.6, 1.8, '#05040a', .4]], line: .6, tex: .3 }); return k;
}
// 腳邊的墨氣
export function mist(k, x, y, w, c = '#17161a', a = .2) { k.under(() => { for (let i = 0; i < 4; i++) k.soft(x + (i - 1.5) * w * .32, y + (i & 1), w * .34, c, a, w * .1); }); return k; }
export { Ink, C, mk };
