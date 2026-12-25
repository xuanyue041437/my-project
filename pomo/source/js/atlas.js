// 把毛筆畫的圖收進一張大貼圖；另外提供介面用的小圖
import { Ink, C, mk } from './brush.js';
import { ART } from './art.js';
import './art-boss.js';
import './art-arms.js';
import './art-items.js';

export const GLYPHS = '0123456789%+−×,.榮燎燼鋒凝破閃盾斬彈護身符';
const GP = 64, PAD = 10;

function paint(g, name, f, K) { const a = ART[name]; g.save(); g.scale(K, K); g.translate(a.ax, a.ay); const k = new Ink(g, 11 + name.length * 7 + (a.n > 1 && !/^w_|^arrow|^deng|^yin/.test(name) ? 0 : 0)); k.k = K; a.d(k, f); g.restore(); return k; }

// Q 是縮圖的倍率：手機用 .75
export async function buildAtlas(onP, maxH = 4096, Q = 1) {
  const jobs = [];
  for (const n in ART) { const a = ART[n]; for (let f = 0; f < a.n; f++) jobs.push({ n, f, a, w: Math.ceil(a.w * a.s * Q), h: Math.ceil(a.h * a.s * Q) }); }
  for (const ch of GLYPHS) jobs.push({ ch, w: GP * (/[0-9%+−×,.]/.test(ch) ? .74 : 1.16) | 0, h: GP * 1.2 | 0 });
  jobs.sort((a, b) => b.h - a.h || b.w - a.w);
  const W = 4096; let x = 0, y = 0, sh = 0; for (const j of jobs) { const w = j.w + PAD * 2, h = j.h + PAD * 2; if (x + w > W) { x = 0; y += sh; sh = 0; } j.x = x + PAD; j.y = y + PAD; x += w; sh = Math.max(sh, h); }
  const H = Math.min(maxH, Math.ceil((y + sh) / 256) * 256), big = mk(W, H), G = big.getContext('2d'), rects = {}, tmp = mk(Math.max(...jobs.map(j => j.w)) + 8, Math.max(...jobs.map(j => j.h)) + 8), tg = tmp.getContext('2d'); tg.lineCap = tg.lineJoin = 'round';
  let t = performance.now(), i = 0;
  for (const j of jobs) {
    if (j.ch) {
      G.save(); G.beginPath(); G.rect(j.x - 6, j.y - 6, j.w + 12, j.h + 12); G.clip(); G.font = `${GP}px ${/[0-9%+−×,.]/.test(j.ch) ? 'Num,Kai' : 'Boku,Kai'},serif`; G.textAlign = 'center'; G.textBaseline = 'middle'; G.lineJoin = 'round'; G.lineWidth = 11; G.strokeStyle = '#000'; G.fillStyle = '#fff'; const cx = j.x + j.w / 2, cy = j.y + j.h / 2 + 3; G.strokeText(j.ch, cx, cy); G.fillText(j.ch, cx, cy); G.restore();
      rects['g' + j.ch] = { u0: j.x / W, v0: j.y / H, u1: (j.x + j.w) / W, v1: (j.y + j.h) / H, w: j.w / GP, h: j.h / GP };
    } else {
      tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, j.w + 4, j.h + 4); const k = paint(tg, j.n, j.f, j.a.s * Q); k.grain(j.w, j.h, .13); G.drawImage(tmp, 0, 0, j.w, j.h, j.x, j.y, j.w, j.h);
      (rects[j.n] ||= [])[j.f] = { u0: j.x / W, v0: j.y / H, u1: (j.x + j.w) / W, v1: (j.y + j.h) / H, w: j.a.w, h: j.a.h, ax: j.a.ax, ay: j.a.ay };
    }
    i++; if (performance.now() - t > 14) { onP?.(i / jobs.length); await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
  return { canvas: big, rects, W, H };
}

/* 介面用的圖：自動裁掉留白、置中。rot 讓長兵器斜放 */
const cache = new Map();
export function icon(name, f = 0, px = 128, rot = 0) {
  const key = name + f + px + rot; let u = cache.get(key); if (u) return u;
  const a = ART[name]; if (!a) return ''; const K = 2.4, t = mk(a.w * K, a.h * K), k = paint(t.getContext('2d', { willReadFrequently: true }), name, f, K); k.grain(t.width, t.height, .1);
  const o = mk(px, px), g = o.getContext('2d', { willReadFrequently: true }), D = Math.hypot(t.width, t.height), q = mk(D, D), qg = q.getContext('2d', { willReadFrequently: true }); qg.translate(D / 2, D / 2); qg.rotate(rot); qg.drawImage(t, -t.width / 2, -t.height / 2);
  const W = q.width, d = qg.getImageData(0, 0, W, W).data; let x0 = W, x1 = 0, y0 = W, y1 = 0; for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0 + 4, h = y1 - y0 + 4, s = px * .94 / Math.max(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(q, x0 - 2, y0 - 2, w, h, (px - w * s) / 2, (px - h * s) / 2, w * s, h * s);
  u = o.toDataURL(); cache.set(key, u); return u;
}
