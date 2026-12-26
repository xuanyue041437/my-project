// 畫面用的共用小工具：顏色、閃電的路徑、影子
import { hyp, clamp, lerp } from './util.js';
export const cos = Math.cos, sin = Math.sin, PI = Math.PI, at = Math.atan2;
export const INK = [.09, .085, .1], PAPER = [.965, .945, .89], RED = [.75, .15, .1], DANGER = [.72, .04, .10], GOLD = [.72, .50, .14], WHITE = [1, 1, 1], HOT = [1, .82, .36], RIM = [1, .95, .88], ICE = [.62, .82, .94], SMOKE = [.30, .25, .23], VIO = [.34, .20, .70], LILAC = [.90, .84, 1], WIND = [.09, .27, .31], WINDL = [.80, .97, .96], VENOM = [.16, .24, .05], VENL = [.82, .95, .40], NIGHT = [.12, .09, .26], SUN = [1, .84, .36], JADE = [.36, .72, .56];
// 每種墨性打出來的深色、亮色與點綴編號
export const DEEP = [[.26, .17, .04], [.07, .20, .13], [.06, .15, .28], [.32, .09, .03], [.22, .13, .07], [.16, .09, .36], WIND, NIGHT, [.36, .20, .02], VENOM];
export const LITE = [[1, .86, .46], [.66, .94, .74], [.72, .90, 1], [1, .80, .34], [.96, .80, .56], LILAC, WINDL, [.80, .74, 1], [1, .92, .56], VENL];
export const flick = (t, n) => Math.floor(t * n) * .37 % 1;
export const jag = (x0, y0, x1, y1, sd, n, amp) => { const P = [x0, y0], dx = x1 - x0, dy = y1 - y0, l = hyp(dx, dy) || 1; for (let i = 1; i < n; i++) { const u = i / n, q = (((sin(sd * 91 + i * 47.3) * 4375.5) % 1) * 2) * amp * sin(u * PI); P.push(x0 + dx * u - dy / l * q, y0 + dy * u + dx / l * q); } P.push(x1, y1); return P; };
// 閃電的路徑：每一節隨機左右偏，兩頭收住
export const zap = (x0, y0, x1, y1, sd, amp) => { const dx = x1 - x0, dy = y1 - y0, l = hyp(dx, dy) || 1, n = Math.max(3, Math.round(l / 30)), P = [x0, y0]; for (let i = 1; i < n; i++) { const h = Math.abs(sin(sd * 127.1 + i * 311.7) * 43758.5) % 1, j = Math.abs(sin(sd * 269.5 + i * 183.3) * 43758.5) % 1, u = (i + (j - .5) * .7) / n, q = (h * 2 - 1) * amp * Math.min(1, .35 + 4 * u * (1 - u)); P.push(x0 + dx * u - dy / l * q, y0 + dy * u + dx / l * q); } P.push(x1, y1); return P; };
export const shadow = (R, x, y, r, a = .3) => R.glow(x, y + 2, r * 1.5, INK, a, 0, r * .62);
export const rnd = (a, b) => Math.abs(sin(a * 91.7 + b * 47.3) * 43758.5) % 1;
// 橢圓的一段弧：龍捲、法陣用。k 是壓扁多少
export const oval = (x, y, rx, ry, a0, a1, n = 12) => { const P = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P.push(x + cos(a) * rx, y + sin(a) * ry); } return P; };
// 兩頭彎一下的手臂、脖子
export const bend = (x0, y0, mx, my, x1, y1, n = 8) => { const P = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; P.push(v * v * x0 + 2 * v * u * mx + u * u * x1, v * v * y0 + 2 * v * u * my + u * u * y1); } return P; };
