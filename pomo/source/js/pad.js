// 觸控操作：搖桿、輕功鈕、第二根手指瞄準。戰鬥畫面和設定頁的試用框共用同一份
import { clamp, hyp } from './util.js';

const R = 64, KNOB = 46, DASH = 44; // 底盤半徑、推桿最多離中心多遠、輕功鈕半徑（大小 100% 時的像素）
// 沒有自己擺過位置時的預設：e 是靠哪一邊，x 離那一邊、y 離底邊各多少像素
export const home = (k, W, H) => k === 'sp' ? { e: 'l', x: clamp(W * .23, 88, 150), y: clamp(H * .14, 96, 140) } : { e: 'r', x: Math.max(20, W * .05) + DASH, y: Math.max(30, H * .06) + DASH };
// 換算成畫面上的中心點，並且夾在畫面裡，轉成橫向也不會跑出去
export function spot(k, s, W, H) { const q = s[k] || home(k, W, H), r = k === 'sp' ? R * s.ss * .8 : DASH * s.ds * .9, x = clamp(q.x, r, W - r), y = clamp(q.y, r, H - r); return { x: q.e === 'l' ? x : W - x, y: H - y, e: q.e }; }
export const toSpot = (x, y, W, H) => x < W / 2 ? { e: 'l', x: Math.round(x), y: Math.round(H - y) } : { e: 'r', x: Math.round(W - x), y: Math.round(H - y) };

export class Pad {
  // box 手指能碰的範圍、stick 搖桿的元素、set() 目前的設定、fb(k) 有動作時通知、tap() 點了一下
  constructor(o) { Object.assign(this, o); this.P = new Map(); this.live = 0; }
  size() { return [this.box.clientWidth || innerWidth, this.box.clientHeight || innerHeight]; }
  // 沒有碰的時候，搖桿停在自己的位置
  rest(on = this.live) { this.live = on ? 1 : 0; const s = this.set(), [W, H] = this.size(), c = spot('sp', s, W, H), e = this.stick; this.hx = c.x; this.hy = c.y; this.put(c.x, c.y); e.classList.remove('on', 'full'); e.style.setProperty('--z', s.ss); e.style.opacity = on ? s.so * (s.stick === 'fix' ? .85 : .45) : 0; e.lastElementChild.style.transform = ''; e.firstElementChild.style.opacity = 0; this.full = 0; }
  put(x, y) { this.stick.style.left = x + 'px'; this.stick.style.top = y + 'px'; }
  get mv() { for (const q of this.P.values()) if (q.role === 'mv') return q; return null; }
  // 定點模式：碰在搖桿附近，或是搖桿那一側的下半部，都算在推搖桿
  zone(x, y) { const s = this.set(), [W, H] = this.size(); return hyp(x - this.hx, y - this.hy) < R * s.ss * 1.9 || (y > H * .5 && (this.hx < W / 2 ? x < W * .5 : x > W * .5)); }
  down(id, x, y, t) {
    const s = this.set(), fix = s.stick === 'fix', mv = !this.mv && (!fix || this.zone(x, y)), q = { x, y, x0: x, y0: y, sx: x, sy: y, t, far: 0, role: mv ? 'mv' : 'aim' }; this.P.set(id, q); if (!mv) return q;
    if (fix) { q.x0 = this.hx; q.y0 = this.hy; } else this.put(x, y); const e = this.stick; e.classList.remove('grab'); void e.offsetWidth; e.classList.add('on', 'grab'); e.style.opacity = Math.min(1, s.so * 1.35); this.fb?.('grab'); this.draw(q); return q;
  }
  move(id, x, y) {
    const q = this.P.get(id); if (!q) return; q.x = x; q.y = y; q.far = Math.max(q.far, hyp(x - q.sx, y - q.sy)); if (q.role !== 'mv') return;
    const s = this.set(); if (s.stick === 'follow') { const dx = x - q.x0, dy = y - q.y0, d = hyp(dx, dy), m = 58 * s.ss; if (d > m) { q.x0 += dx * (1 - m / d); q.y0 += dy * (1 - m / d); this.put(q.x0, q.y0); } } this.draw(q);
  }
  // 推桿跟著手指，但不會離開底盤；推到底時外圈亮起，指出方向
  draw(q) {
    const z = this.set().ss, dx = q.x - q.x0, dy = q.y - q.y0, d = hyp(dx, dy), k = Math.min(1, KNOB * z / (d || 1)) / z, m = this.power(d), e = this.stick; e.lastElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; const u = e.firstElementChild; if (m > 0) u.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; u.style.opacity = m < .15 ? 0 : .35 + .65 * m;
    if (m >= 1 && !this.full) { this.full = 1; e.classList.add('full'); this.fb?.('edge'); } else if (m < .8 && this.full) { this.full = 0; e.classList.remove('full'); }
  }
  // 推多遠才全速，由設定決定；中間一小圈是死區，手指放著不會亂動
  power(d) { const s = this.set(), z = s.ss, a = 6 * z, b = Math.max(a + 6, 34 * z * s.sens); return d < a ? 0 : clamp(.3 + .7 * (d - a) / (b - a), 0, 1); }
  up(id, t, ok) {
    const q = this.P.get(id); if (!q) return; this.P.delete(id); const s = this.set(); if (q.role === 'mv') { this.rest(); this.fb?.('drop'); }
    if (ok && q.far < 12 && t - q.t < 240 && s.tap && !(q.role === 'mv' && s.stick === 'fix')) this.tap?.();
  }
  clear() { this.P.clear(); }
  read() {
    let x = 0, y = 0, aim = null; const two = this.set().aim2; for (const q of this.P.values()) { const dx = q.x - q.x0, dy = q.y - q.y0, d = hyp(dx, dy); if (q.role === 'mv') { const m = this.power(d); if (m > 0) { x = dx / d * m; y = dy / d * m; } } else if (two && d > 12) aim = Math.atan2(dy, dx); } return { x, y, aim };
  }
}
