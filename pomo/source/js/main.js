// 開機、輸入、流程：標題 → 選地圖 → 選兵器 → 五波（每一波打完遇見貨郎）→ 結算
import { Renderer } from './render.js';
import { buildAtlas, buildPage, paintSlot, SLOTN, icon, PACE } from './atlas.js';
import { Game, newRun } from './game.js';
import { Painter } from './paint.js';
import { Sound } from './audio.js';
import { store, OPEN } from './store.js';
import { layout, MAPS, MBY, MAP_IDS, SKY } from './maps.js';
import { Title, Finale } from './scenes.js';
import { LORE } from './lore.js';
import { ARMS, ARTS, ARM_IDS, STARTERS, SETS, SETSOF, DIFF, LAST, stageAt, BOSSES, FOES, SHOP, TERMS, TQ, TEMPER, REFRESH, ITEMS, UPS, UPCOST, HONE, HONECOST, BOOKS, BOOKN, REACT, TYPES, MAXLV, TOPLV, SLOTS, needXp, armRows, armName, armHeld, DUOS, duoName, duoText } from './data.js';
import { setCd } from './sets.js';
import { NUM, el, pic, mine, foePic, card, money, inks, lvName, lvTag, TABS, FILTERS, elChips, armGrid, armTable, armPage, artList, inkPage, setList, termList, itemList, foeList, howPage, damageBars, mapStrip } from './ui.js';
import { settings as openSet } from './settings.js';
import { Pad, spot } from './pad.js';
import { clamp, fmt, mmss, easeIO, lerp } from './util.js';

const $ = id => document.getElementById(id), cv = $('cv'), ov = $('ov'), touch = matchMedia('(pointer:coarse)').matches; let R, A, g, P, mode = 'boot', scene = null, last = 0, dl = null, snap = null, clr = null, train = null, pads = 0;
// 放在一般網站上的版本：可以加到手機主畫面，存圖改用手機的分享選單。在 Claude 裡打開時不會有這些
const WEB = document.documentElement.hasAttribute('data-web'), INSTALLED = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true; let ask = null;
if (WEB) addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
const wait = s => new Promise(r => setTimeout(r, s * 1000)), show = (id, on = true) => $(id).classList.toggle('off', !on), copy = o => JSON.parse(JSON.stringify(o));

/* ---------- 回饋：震動、聲音、光一起給 ---------- */
// 每種事件有自己的節奏（毫秒：震、停、震…）與輕重；輕的不會打斷重的
const VB = { edge: [9], cut: [11], heavy: [16], grab: [14], jar: [22], pick: [16], ready: [12, 46, 12], deny: [9, 30, 9], beat: [16, 110, 16], dash: [24], dodge: [28], item: [18, 36, 24], eye: [24], level: [18, 44, 22], evo: [22, 40, 70], guard: [30, 30, 30], bomb: [34, 18, 120], hurt: [46, 26, 70], boss: [36, 60, 36, 60, 110], won: [60, 50, 60, 50, 160] };
const VP = { edge: 0, cut: 0, heavy: 0, grab: 0, jar: 1, pick: 1, ready: 1, deny: 1, beat: 1, dash: 2, dodge: 2, item: 2, eye: 2, level: 3, evo: 3, guard: 3, bomb: 3, hurt: 4, boss: 4, won: 5 }, SMALL = { edge: 160, cut: 110, heavy: 240, jar: 90 }, canVib = !!navigator.vibrate && touch; let vbT = 0, vbP = 0; const vbG = {};
function hap(k, force) {
  const s = store.d.set, lv = +s.vib || 0; if (!lv || !canVib) return; const now = performance.now(); if (SMALL[k]) { if (!s.viba || now < (vbG[k] || 0)) return; vbG[k] = now + SMALL[k]; } if (!force && now < vbT && VP[k] < vbP) return;
  const f = [0, .65, 1, 1.7][lv], L = VB[k].map((v, i) => i % 2 ? v : Math.max(8, Math.round(v * f))); vbT = now + L.reduce((a, b) => a + b, 0); vbP = VP[k]; try { navigator.vibrate(L); } catch { /* 不支援震動 */ }
}
const feel = k => { if (k !== 'drop') hap(k); if (store.d.set.ui) A?.feel(k); };
// 輕功：按得動就衝出去，還沒好就晃一下鈕
const dashGo = () => { const d = $('dash'), ok = g.dashGo(); d.classList.remove('hit', 'no', 'rdy'); void d.offsetWidth; d.classList.add(ok ? 'hit' : 'no'); ok ? hap('dash') : feel('deny'); return ok; };

/* ---------- 貼圖：景物與妖獸一頁、五隻首領一頁，換地圖才重畫 ---------- */
let QK = 1; const small = () => (QK = touch && store.d.set.q !== 'high' ? .75 : 1);
// 選地圖的時候就先在背景畫起來；改變主意時，舊的那一份馬上停手。一次只畫一份：先畫景物那一頁，再畫首領那一頁
const Pages = {
  cur: [null, null, null], id: null, n: 0, jobs: {}, p: 0,
  want(map) { if (this.id === map) return; this.id = map; const n = ++this.n, stop = () => { if (this.n !== n) throw 0; }, two = map !== 'title', mk = (id, a, b) => buildPage(id, q => { stop(); this.p = a + (b - a) * q; }, 4096, QK); this.p = 0; const one = this.cur[1] === map && !R.lost ? Promise.resolve(null) : mk(map, 0, two ? .45 : 1), boss = one.then(() => two && this.cur[2] !== map ? mk(map + '+', .45, 1) : null); this.jobs = { one: one.catch(e => { if (e === 0) return 0; throw e; }), boss: boss.catch(e => { if (e === 0) return 0; throw e; }) }; },
  async use(map) { for (;;) { this.want(map); const n = this.n, J = this.jobs, a = await J.one; if (this.n !== n) continue; if (a) { R.setPage(a, 1); this.cur[1] = map; J.one = Promise.resolve(null); } const b = await J.boss; if (this.n !== n) continue; if (map === 'title') { R.setPage(null, 2); this.cur[2] = null; } else if (b) { R.setPage(b, 2); this.cur[2] = map; J.boss = Promise.resolve(null); } this.id = null; return; } },
};
// 把這一局帶著的兵器，照著現在的樣子畫進貼圖的空位。四絕的大招會用到還沒拿到的那一件，也一起放
let held = []; function equip(all) {
  const r = g?.run; if (!r) return; if (all) held = []; const W = Object.keys(r.arms).sort((a, b) => !!r.fuse?.[a] - !!r.fuse?.[b]).map(k => armHeld(k, r.arms[k])); if (g.sets?.sijue > 2) for (const k of SETS.sijue.a) if (!r.arms[k]) W.push(armHeld(k)); const L = [], free = []; for (let i = 0; i < SLOTN; i++) if (!W.includes(held[i])) free.push(i); for (const n of W) if (!held.includes(n) && free.length) { const i = free.shift(); held[i] = n; L.push([i, n, paintSlot(n)]); } if (L.length) R.setSlots(L);
}

/* ---------- 面板堆疊 ---------- */
const stack = [];
function open(html, o = {}) { const d = document.createElement('div'); d.className = 'scr ' + (o.cls || ''); if (o.id) d.id = o.id; d.innerHTML = html; ov.append(d); const e = { d, onKey: o.onKey, close() { const i = stack.indexOf(e); if (i >= 0) stack.splice(i, 1); d.remove(); o.onClose?.(); } }; stack.push(e); d.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.x !== undefined) { A.tap(); e.close(); return; } o.on?.(b, e, ev); }); return e; }
const closeAll = () => { while (stack.length) stack[stack.length - 1].close(); };
const head = (t, s = '') => `<header><h2>${t}${s ? `<small>${s}</small>` : ''}</h2><button class="x" data-x>關閉</button></header>`;

/* ---------- 兵器譜 ---------- */
function book(tab = 'arm', id = null) {
  if (stack.some(s => s.d.id === 'book')) return; const live = g.run && mode !== 'title' && mode !== 'train' && g.p ? g : null, run = live?.run; let cur = tab, arm = tab === 'arm' ? id : null, mp = tab === 'foe' && id || run?.map || store.d.map, f = 'all', y0 = 0; A.page();
  const e = open(`<div class="pan">${head('兵器譜')}<nav class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</nav><div class="bd"></div></div>`, { id: 'book', cls: 'solid', onKey: k => { if (k === 'Escape' || k === 'b') { arm ? back() : e.close(); return true; } }, on: b => { const q = b.dataset; if (q.tab) { cur = q.tab; arm = null; A.page(); draw(); } else if (q.arm) { y0 = bd.scrollTop; arm = q.arm; A.page(); draw(); } else if (q.f) { f = f === q.f && f[0] === 'e' ? 'all' : q.f; A.tap(); draw(); } else if (q.mp) { mp = q.mp; A.page(); draw(); } else if (q.back !== undefined) back(); else if (q.try) { A.tap(); const k = q.try; closeAll(); startTrain(k); } } }), bd = e.d.querySelector('.bd');
  const back = () => { arm = null; A.page(); draw(y0); }, draw = (y = 0) => { e.d.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === cur)); bd.innerHTML = cur === 'arm' ? arm ? `<div class="ft" style="justify-content:space-between;padding:8px 0 0"><button class="btn" data-back>← 全部兵器</button>${live ? '' : `<button class="btn" data-try="${arm}">拿去試招</button>`}</div>${armPage(arm, live)}` : `<div class="chips">${FILTERS.map(([k, n]) => `<button data-f="${k}" aria-pressed="${f === k}">${n}</button>`).join('')}</div>${f === 'tab' ? '' : elChips(f)}${f === 'tab' ? armTable(run) : armGrid(run, f)}` : cur === 'art' ? artList(run) : cur === 'ink' ? inkPage(run, live?.m) : cur === 'set' ? setList(run) : cur === 'term' ? termList(run) : cur === 'item' ? itemList(run, live?.m) : cur === 'foe' ? foeList(run, mp) : howPage(); bd.scrollTop = y; const t = e.d.querySelector('[aria-selected=true]'); t?.scrollIntoView?.({ inline: 'center', block: 'nearest' }); }; draw(); return e;
}

/* ---------- 標題 ---------- */
async function toTitle(first) {
  mode = 'load'; await Pages.use('title'); mode = 'title'; lastPick = null; store.merge(); closeAll(); stick(0); show('hud', false); show('msg', false); show('intro', false); $('train')?.remove(); train = null; g.run = null; R.edge[3] = 0; night(0); scene = new Title(R, store.d.eyes); const r = store.d.run, S = r && stageAt(r), T = $('title');
  T.innerHTML = `<h1>破墨</h1><nav><button class="go" data-a="new">提筆</button>${r ? `<button data-a="cont">接著打<small>${MBY[r.map].n}・${r.shop ? '貨郎' : S.ord}${r.shop ? '' : `　${store.d.mid ? (store.d.mid.boss != null ? '首領戰' : '剩 ' + mmss(S.time - store.d.mid.t)) : `第 ${r.lv} 級`}`}</small></button>` : ''}<div><button data-a="book">兵器譜</button><button data-a="ups">書房</button><button data-a="train">試招</button><button data-a="set">設定</button></div>${canFull() ? '<button data-a="full">全螢幕</button>' : ''}${WEB ? touch && !INSTALLED ? '<button data-a="add">加到主畫面</button>' : '' : '<claude-share></claude-share>'}</nav>`; T.onclick = e => { const b = e.target.closest('button'); if (!b) return; A.unlock(); A.tap(); ({ new: chooseMap, cont: () => resume(), book: () => book(), train: () => { startTrain(store.d.first); }, ups: () => studio(), set: settings, full: fullscreen, add: addHome })[b.dataset.a]?.(); }; show('title'); A.title(); if (first) R.wipe = 0; else wipe(0);
}
// 加到主畫面：Android 直接跳出安裝視窗；iPhone 沒有這個功能，就把步驟寫清楚
function addHome() {
  if (ask) { const q = ask; ask = null; q.prompt(); q.userChoice?.then(r => { if (r.outcome === 'accepted') document.querySelector('#title [data-a=add]')?.remove(); }).catch(() => {}); return; }
  const ua = navigator.userAgent, ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger/i.test(ua);
  const L = ios ? ['按「分享」鈕。沒看到的話，先按網址列旁邊的「⋯」，裡面就有「分享」。', '往下找到「加入主畫面」。', '按「加入」。之後點主畫面上的「破墨」就能玩。'] : ['按瀏覽器右上角的「⋮」。', '選「新增至主畫面」，再選「安裝」。', '之後點主畫面上的「破墨」就能玩。']; if (inApp) L.unshift(`現在是在別的 App 裡面打開的。先從選單選「用${ios ? ' Safari ' : '瀏覽器'}開啟」。`);
  open(`<div class="pan">${head('加到主畫面')}<div class="bd"><p>從主畫面打開，就不會有網址列擋住畫面，沒有網路的時候也能玩。</p><ol class="stp">${L.map(t => `<li><span>${t}</span></li>`).join('')}</ol>${ios ? '<p class="note">從主畫面打開的進度，和在瀏覽器裡玩的是分開存的。建議先加到主畫面，再開始玩。</p>' : ''}</div></div>`, { cls: 'solid' });
}
// 存圖：手機用分享選單，可以直接存進相簿；其他裝置就下載
const saver = { async save({ filename, data }) { const f = new File([data], filename, { type: data.type || 'image/png' }); if (touch && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }); const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); } };

/* ---------- 出門：先選地圖，再選兵器 ---------- */
function chooseMap() {
  const D = store.d, e = open(`<div class="pan">${head('要去哪裡')}<div class="bd"><div class="strips"></div></div></div>`, { id: 'maps', cls: 'solid', on: b => { const m = b.dataset.map; if (m) { if (!store.open(m)) { A.block(); return; } A.stamp(); D.map = m; store.save(); chooseArm(m); } } });
  const say_ = i => `打倒${MAPS[i - 1].n}的第三隻首領後開啟`; e.d.querySelector('.strips').innerHTML = MAPS.map((m, i) => mapStrip(m, { best: D.maps[m.id]?.best || 0, lock: store.open(m.id) ? '' : say_(i) }, m.id === D.map)).join(''); if (store.open(D.map)) Pages.want(D.map);
}
const canStart = () => [...new Set([...STARTERS, ...ARM_IDS.filter(k => (store.d.hone[k] || 0) > 2)])];
function chooseArm(map) {
  Pages.want(map); const D = store.d, M = MBY[map], ST = canStart(); let k = D.first, df = D.diff; if (!ST.includes(k)) k = 'jian'; // 挑兵器的時候，先在背景把這張地圖畫好
  const e = open(`<div class="pan">${head(M.n, '挑一件兵器')}<div class="bd"></div><div class="ft"><button class="btn go" data-go>出發</button></div></div>`, { cls: 'solid', on: b => { const q = b.dataset; if (q.arm) { k = q.arm; A.tap(); draw(1); } else if (q.d) { df = q.d; A.tap(); draw(1); } else if (q.bks !== undefined) { studio('book', () => draw(1)); } else if (q.go !== undefined) { D.first = k; D.diff = df; if (D.run && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '放棄上一局，出發'; return; } A.stamp(); begin(k, df, map); } } }), bd = e.d.querySelector('.bd');
  const draw = keep => { const s = bd.scrollTop, a = ARMS[k], h = D.hone[k] || 0; bd.innerHTML = `<div class="two"><div><div class="chips big">${Object.entries(DIFF).map(([q, d]) => `<button data-d="${q}" aria-pressed="${q === df}">${d.n}</button>`).join('')}</div><p class="note" style="text-align:center">${DIFF[df].d}</p><div class="pickarm">${pic(k)}<div><h3>${a.n}</h3><div class="tg">${el(a.el)}<i class="tag">${TYPES[a.ty]}</i><i class="tag">${a.shape}</i>${h ? `<i class="tag">磨礪 ${h}</i>` : ''}</div><p>${a.d}</p><p class="sts">合招：${SETSOF[k].map(q => SETS[q].n).join('、')}</p></div></div>${D.own.length ? `<button class="btn wide" data-bks>帶的書：${D.books.map(q => BOOKS[q].n).join('、') || '還沒選'}</button>` : ''}</div><div class="grid arms">${ST.map(q => `<button class="it${q === k ? ' on' : ''}" data-arm="${q}">${el(ARMS[q].el)}${pic(q)}<b>${ARMS[q].n}</b></button>`).join('')}</div></div>`; bd.scrollTop = keep ? s : 0; }; draw();
}
function begin(arm, diff, map) { const D = store.d, run = newRun(diff, arm, { ups: D.ups, hone: D.hone, books: D.books }, (Math.random() * 2 ** 31) | 0, map); D.st.runs++; g.start(run); closeAll(); enter(0); }
function resume() { const m = store.d.mid, r = copy(m ? m.run : store.d.run); g.start(r); if (r.shop) { closeAll(); show('title', false); Pages.want(r.map); shop(1); return; } enter(r.stage, m ? { ...m, from: copy(store.d.run) } : null); }
// 玩到一半離開：記下時間、生命、升級與首領的血量，回來從同一個地方接著打
function saveMid(now) { if (!g?.run || !g.p || (g.mode !== 'wave' && g.mode !== 'boss') || g.train || !['play', 'pause', 'pick'].includes(mode) || !store.d.run) return; const r = copy(g.run); r.picks += mode === 'pick' && !r.picks ? 1 : 0; store.d.mid = { t: Math.min(g.t, g.S.time), hp: Math.max(1, Math.round(g.p.hp)), boss: g.mode === 'boss' && g.boss ? +(g.boss.hp / g.boss.mhp).toFixed(3) : null, run: r }; store.save(now); midT = 0; }
let midT = 0;

/* ---------- 一波 ---------- */
async function wipe(to, s = .42) { const a = R.wipe; return new Promise(r => { R.wt = { a, b: to, t: 0, T: s, r }; }); }
const seedOf = run => (Math.abs(run.seed || 7) + run.loop * 131) >>> 0;
// 開始這一波之前，把整局記下來：倒下之後重來、關掉再回來，都從這裡接
function keep(run, mid) { snap = JSON.stringify(mid?.from || { ...run, shop: 0, hp: Math.round(g.p.hp) }); store.d.run = JSON.parse(snap); if (!mid) store.d.mid = null; store.save(); }
async function enter(i, mid) {
  mode = 'load'; closeAll(); show('title', false); const run = g.run, S = stageAt(run, i), seed = seedOf(run); Pages.want(run.map); await wipe(1); scene = null; clr = null; PACE.ms = 45; const slow = setTimeout(() => show('grind'), 200), tick = setInterval(() => { $('grind').style.setProperty('--p', Pages.p); }, 80); await Pages.use(run.map); PACE.ms = 14; clearTimeout(slow); clearInterval(tick); run.stage = i; if (run.hp != null) g.p.hp = Math.min(g.m.hp, run.hp); keep(run, mid); run.hp = null;
  await wait(.03); const L = layout(S, seed); g.train = 0; g.god = 0; g.rain = 0; g.wind = null; g.enter(i, L.rocks); if (mid) { g.resumeAt(mid); const f = mid.from; g.k0 = f.kills; g.by0 = { ...f.by }; g.t0 = f.time; } g.decor = L.decor; P.scarf.length = 0; P.eyes = store.d.eyes; await stageLook(S, seed); night(MBY[run.map].dark); R.look(g.cam.x, g.cam.y); show('grind', false); equip(); A.stage(S.id, i); hudInit(); show('hud'); mode = 'play'; midT = 0; stick(1); tips = store.d.tut ? 9 : 0; waveTitle(S, 1); wipe(0, .6);
}
// 打完一波：同一張地圖，人留在原地，換下一波
function onward(i) { const run = g.run, S = stageAt(run, i); closeAll(); clr = null; run.shop = 0; run.stage = i; keep(run); g.onward(i); R.setSky(SKY[S.sky], 2.4); A.stage(S.id, i); hudInit(); show('hud'); mode = 'play'; midT = 0; stick(1); A.duck(0); last = performance.now(); waveTitle(S); }
function waveTitle(S, map) { const L = LORE.map[S.id], I = $('intro'), n = g.run.loop ? `第${NUM[g.run.loop] || g.run.loop + 1}輪　` : ''; I.innerHTML = `<div>${map ? `<h2>${S.n}</h2>${L?.q ? `<p>${L.q}</p><small>${L.s}</small>` : ''}` : `<h2 class="sm">${S.ord}</h2>`}${map ? `<p class="wv">${n}${S.ord}</p>` : ''}</div>`; show('intro'); clearTimeout(waveTitle.t); waveTitle.t = setTimeout(() => show('intro', false), map ? 3600 : 1900); }
async function stageLook(S, seed) { R.spot[3] = 0; R.setSky(SKY[S.sky], 0); await R.setLand({ w: S.w, h: S.h, round: 0, fleck: 0, weave: 0 }, S, seed); }
const night = on => { for (const k of ['hud', 'msg', 'stick']) $(k).classList.toggle('night', !!on); };

/* ---------- 戰鬥介面 ---------- */
let H = {}, tips = 0, msgT = 0, msgI = 0;
const say = (h, s = 2.6) => { const M = $('msg'); M.innerHTML = h; M.classList.toggle('bi', h.includes('class="bn"')); show('msg'); msgT = s; msgI = 0; };
function hudInit() {
  H = {}; const r = g.run, F = r.fuse || {}; $('aw').innerHTML = Object.keys(r.arms).filter(k => !F[k]).map(k => `<div class="sl${r.arms[k] > MAXLV + 1 ? ' evo top' : r.arms[k] > MAXLV ? ' evo' : ''}" data-k="${k}">${mine(r, k)}${Object.keys(F).filter(b => F[b] === k).map(b => `<i class="mate">${mine(r, b)}</i>`).join('')}<u>${lvTag(r.arms[k])}</u></div>`).join(''); $('pw').innerHTML = Object.keys(r.arts).map(k => `<span>${ARTS[k].g}<small>${r.arts[k]}</small></span>`).join(''); H.sl = [...$('aw').children]; $('bf').innerHTML = ''; show('bs', false); $('dash').style.display = touch || innerWidth < 700 ? '' : 'none'; padAt();
  $('wv').innerHTML = Array.from({ length: LAST }, (_, i) => `<i class="${i < r.stage ? 'won' : i === r.stage ? 'now' : ''}"></i>`).join('');
  // 合招：三件以上，一圈圈滿了就放大招
  const C = Object.keys(g.sets).filter(k => g.sets[k] > 1).sort((a, b) => g.sets[b] - g.sets[a]); $('cw').innerHTML = C.slice(0, 7).map(k => `<span data-k="${k}" class="${g.sets[k] > 2 ? 'big' : ''}${g.sets[k] > 3 ? ' full' : ''}">${SETS[k].g}</span>`).join(''); H.cw = [...$('cw').children].filter(e => g.sets[e.dataset.k] > 2);
}
function hud() {
  const p = g.p, r = g.run, set = (k, v, f) => { if (H[k] !== v) { H[k] = v; f(v); } }; const hp = Math.max(0, Math.ceil(p.hp)); set('hp', hp + '/' + Math.round(g.m.hp), v => { $('hp').lastChild.textContent = v; $('hp').firstChild.style.transform = `scaleX(${clamp(p.hp / g.m.hp, 0, 1)})`; }); set('xp', Math.round(r.xp / needXp(r.lv) * 200), v => { $('xp').firstChild.style.width = Math.min(100, v / 2) + '%'; }); set('lv', r.lv, v => { $('ls').textContent = `第 ${v} 級`; });
  set('tm', g.mode === 'wave' ? mmss(g.S.time - g.t) : g.mode === 'boss' ? '首領' : '', v => { $('tm').textContent = v; $('tm').style.fontFamily = g.mode === 'boss' ? 'Boku,Kai' : ''; }); set('cn', r.coin, v => { $('cn').textContent = v; }); for (const e of H.sl || []) { const k = e.dataset.k, w = g.w[k], s = g.s[k]; if (!w) continue; const q = s?.cd ? clamp(w.cd / s.cd, 0, 1) : 0, v = Math.round((w.on > 0 ? 0 : q) * 24) / 24; if (e.kk !== v) { e.kk = v; e.style.setProperty('--k', v); } }
  for (const e of H.cw || []) { const k = e.dataset.k, v = Math.round(clamp((g.set[k] ?? 0) / setCd(g, k), 0, 1) * 30) / 30; if (e.kk !== v) { e.kk = v; e.style.setProperty('--k', v); } }
  const dk = Math.round(clamp(p.dcd / 3.6, 0, 1) * 30) / 30; set('dk', dk, v => { $('dash').style.setProperty('--k', v); $('dash').classList.toggle('cd', v > 0); }); const b = g.boss; if (b && g.mode === 'boss') { set('bh', Math.max(0, Math.ceil(b.hp)), v => { const q = $('bs'); q.querySelector('i').style.transform = `scaleX(${clamp(b.hp / b.mhp, 0, 1)})`; q.lastChild.textContent = `${fmt(v)} / ${fmt(b.mhp)}`; }); }
  R.edge[3] = g.mode === 'over' ? .5 : p.hp / g.m.hp < .3 ? .32 + .12 * Math.sin(R.time * 6) : 0; if (store.d.set.low && g.mode !== 'over' && g.mode !== 'clear' && p.hp / g.m.hp < .3 && R.time - (H.bt || -9) > 1.15) { H.bt = R.time; hap('beat'); A.beat2?.(); }
  // 正在生效的道具：圖、剩下的秒數
  const L = Object.keys(g.bf).filter(k => g.bf[k] > 0); if (g.guard > 0) L.push('guard'); if (g.doll) L.push('doll'); set('bf', L.join(), () => { $('bf').innerHTML = L.map(k => `<span data-k="${k}">${icon(ITEMS[k].art, 0, 64) ? `<img src="${icon(ITEMS[k].art, 0, 64)}" alt="${ITEMS[k].n}">` : ''}<b></b></span>`).join(''); H.bl = [...$('bf').children]; for (const k in H) if (/^b_/.test(k)) delete H[k]; });
  for (const e of H.bl || []) { const k = e.dataset.k, T = ITEMS[k].dur, v = k === 'guard' ? g.guard : k === 'doll' ? g.doll ? g.doll.T - g.doll.t : 0 : g.bf[k] || 0; set('b_' + k, Math.ceil(v), n => { e.lastChild.textContent = k === 'guard' ? '×' + n : n; }); set('b_k' + k, k === 'guard' ? 1 : Math.round(v / T * 24) / 24, n => { e.style.setProperty('--k', n); e.classList.toggle('low', k !== 'guard' && v < 1.6); }); }
}
function teach() { // 第一次玩：三句話教完
  if (tips > 5 || g.mode !== 'wave') return; const t = g.t, D = touch ? ['推搖桿來移動，兵器會自己出招。<br>不順手的話，暫停後到「設定」改。', '按「輕功」：瞬間穿過敵人，<br>碰到的敵彈也會被打散。', '看到墨罈就走過去撞破它，<br>裡面都有道具。'] : ['用 WASD 或方向鍵移動。<br>兵器會自己朝準星出招。', '空白鍵是輕功：瞬間穿過敵人，<br>碰到的敵彈也會被打散。', '看到墨罈就走過去撞破它，<br>裡面都有道具。']; if (tips < 3 && t > [3.8, 12, 22][tips]) { say(D[tips], 5); tips++; if (tips === 3) { store.d.tut = 1; store.save(); } }
}

/* ---------- 三選一 ---------- */
let lastPick = null; // 這次選完之後要說的話：合招湊到幾件
const setSay = () => { const q = lastPick; lastPick = null; if (!q) return 0; const S = SETS[q[0]], n = q[1]; say(n === 2 ? `<b>${S.n}</b>${S.t2}` : n === 3 ? `<b>${S.t3[0]}</b>「${S.n}」湊到三件，每 ${S.t3[1]} 秒自動放一次大招` : `<b>${S.n}</b>${S.t4}`, 4.2); hap('evo'); A.item('seal'); return 1; };
function levelUp(title, then) {
  if (mode !== 'play' && mode !== 'clear' && mode !== 'shop') return; const back = mode; mode = 'pick'; g.in.mx = g.in.my = 0; padUp(); A.levelup(); hap('level'); const r = g.run; let L = g.offer(), ban = 0; const chest = g.chests > 0; if (chest) g.chests--;
  const e = open('<div class="pan"></div>', { id: 'pick', onKey: k => { if (/^[1-4]$/.test(k)) { choose(+k - 1); return true; } if (k === 'r') { roll(); return true; } if (k === 'b') { book(); return true; } }, on: b => { if (b.dataset.i) choose(+b.dataset.i); else if (b.dataset.r) roll(); else if (b.dataset.bn) { ban = ban ? 0 : 1; A.tap(); draw(1); } else if (b.dataset.bk) book(); else if (b.dataset.sk) { r.coin += 10; A.coin(); done(); } } });
  const draw = still => { e.d.classList.toggle('four', L.length > 3); e.d.firstChild.innerHTML = `<div class="hd">${title || (chest ? '寶匣' : '第 ' + r.lv + ' 級')}<small>${ban ? '點一張，這一局就不會再出現' : L.length > 3 ? '四選一' : '三選一'}</small></div><div class="cards">${L.map((o, i) => card(g, o, i)).join('')}</div><div class="ft"><button class="btn" data-r="1" ${r.rolls ? '' : 'disabled'}>重抽 ${r.rolls}</button><button class="btn" data-bn="1" ${r.bans ? '' : 'disabled'}>${ban ? '取消' : `剔除 ${r.bans}`}</button><button class="btn" data-bk="1">兵器譜</button><button class="btn" data-sk="1">跳過，拿 ${money(10)}</button></div>`; if (still) e.d.querySelectorAll('.card').forEach(c => { c.style.animation = 'none'; if (ban) c.classList.add('banning'); }); };
  const roll = () => { if (!r.rolls) return; r.rolls--; ban = 0; A.page(); L = g.offer(); draw(); }, choose = i => {
    const o = L[i]; if (!o) return; if (ban) { if (o.t !== 'arm' && o.t !== 'art' || o.lv > 1) { A.block(); e.d.querySelector('.hd small').textContent = '已經學會的不能剔除'; return; } r.bans--; r.out.push(o.id); ban = 0; A.page(); L = g.offer(); draw(); return; } take(o);
  }, take = o => { const d0 = new Set(g.duo || []); g.take(o); const big = o.t === 'evo' || o.t === 'fuse'; A.choose(big); hap(big ? 'evo' : 'pick'); const nd = (g.duo || []).filter(k => !d0.has(k)); if (o.t === 'fuse') { lastPick = null; say(`<b>${armName(o.id, TOPLV)}</b>「${armName(o.b, MAXLV + 1)}」融進「${ARMS[o.id].n}」，成了絕世`, 3.8); A.item('seal'); } else if (o.t === 'evo') say(`<b>${armName(o.id, o.lv)}</b>${ARMS[o.id].up[o.lv]}`, 3.4); else if (nd.length) { lastPick = null; say(nd.slice(0, 2).map(k => `<b>雙合・${duoName(k)}</b>${DUOS[k].map(duoText).join('；')}`).join('<br>'), 4.6); hap('evo'); A.item('seal'); } else setSay(); done(); }, done = () => { r.picks = Math.max(0, r.picks - 1); e.close(); mode = back; if (back === 'play') { equip(); hudInit(); } A.duck(0); last = performance.now(); if (r.picks > 0 && back !== 'play') levelUp(title, then); else then?.(); }; draw();
}

/* ---------- 打倒首領 ---------- */
// 墨錠：打倒第幾隻首領，拿幾錠；第一次走完一張地圖再加
const INKW = [5, 7, 10, 14, 22], FIRST = 40;
async function cleared() {
  mode = 'clear'; stick(0); show('msg', false); const r = g.run, D = store.d, S = g.S, m = D.maps[r.map] ||= { best: 0, wins: 0 }, was = store.open(MAP_IDS[MAP_IDS.indexOf(r.map) + 1] || r.map); r.ink = (r.ink || 0) + INKW[r.stage] * S.hard * DIFF[r.diff].ink * (r.loop ? .6 : 1); if (r.stage + 1 > m.best) m.best = r.stage + 1;
  const nx = MAP_IDS[MAP_IDS.indexOf(r.map) + 1]; if (nx && !was && store.open(nx)) r.nu = nx; g.p.hp = Math.min(g.m.hp, g.p.hp + g.m.hp * g.m.rest); equip();
  const go = () => { r.shop = r.stage < LAST - 1 ? 1 : 0; if (r.shop) { r.stage++; r.hp = Math.round(g.p.hp); D.run = copy(r); r.hp = null; D.mid = null; store.save(1); shop(); } else won(); }; if (r.picks > 0) levelUp('', go); else go();
}
const costOf = (r, l) => Math.round(TEMPER[l] * (r.books?.includes('kaogong') ? .7 : 1));
// 貨郎：詞條、淬鍊、補給。fresh：從標題接回來，地圖還沒畫好
function shop(fresh) {
  mode = 'shop'; A.rest(); const r = g.run, p = g.p, S = stageAt(r), B = BOSSES[S.boss]; r.buy = r.buy || {}; r.sold = {}; if (!r.wares) { r.wares = g.wares(); r.re = 0; } let tip = '';
  const cost = k => SHOP[k].c + SHOP[k].up * (r.buy[k] || 0), re = () => REFRESH[0] + REFRESH[1] * r.re, pay = c => { r.coin -= c; A.coin(); }, sync = () => { store.d.run = { ...copy(r), hp: Math.round(p.hp) }; store.save(); };
  const e = open('<div class="pan"></div>', { id: 'shop', cls: 'solid', on: b => { const q = b.dataset; if (q.t) { const c = TQ[TERMS[q.t].q].c; if (r.coin < c) return; pay(c); r.sold[q.t] = 1; g.take({ t: 'term', id: q.t }); hap('pick'); tip = ''; } else if (q.re) { if (r.coin < re()) return; pay(re()); r.re++; r.wares = g.wares(); r.sold = {}; } else if (q.up) { const k = q.up, l = r.arms[k], c = costOf(r, l); if (r.coin < c) return; pay(c); g.take(l < MAXLV ? { t: 'arm', id: k, lv: l + 1 } : { t: 'evo', id: k }); A.choose(l >= MAXLV); hap(l >= MAXLV ? 'evo' : 'pick'); tip = k; } else if (q.b) { const k = q.b, c = cost(k); if (r.coin < c) return; pay(c); r.buy[k] = (r.buy[k] || 0) + 1; if (k === 'heal') p.hp = Math.min(g.m.hp, p.hp + g.m.hp * .4); else if (k === 'roll') r.rolls += 2; else r.bans += 2; } else if (q.see) { A.tap(); tip = tip === q.see ? '' : q.see; } else if (q.bk) { book(); return; } else if (q.go !== undefined) { A.stamp(); lastPick = null; r.wares = null; r.sold = null; e.close(); if (fresh) { r.shop = 0; r.hp = Math.round(p.hp); enter(r.stage); } else { equip(); onward(r.stage); } return; } else return; sync(); draw(); } });
  const draw = () => { const y = e.d.querySelector('.bd')?.scrollTop || 0; e.d.firstChild.innerHTML = `<header><h2>貨郎</h2><span class="purse">${money(r.coin)}</span></header><div class="bd">
    <div class="sech"><h4>詞條</h4><button class="btn sm" data-re="1" ${r.coin < re() ? 'disabled' : ''}>換一批 ${money(re())}</button></div><div class="terms">${r.wares.map(k => { const T = TERMS[k], n = r.terms[k] || 0, c = TQ[T.q].c, no = r.sold[k]; return `<button class="term q${T.q}${no ? ' sold' : ''}" data-t="${k}" ${no || r.coin < c ? 'disabled' : ''}><span class="qn">${TQ[T.q].n}</span><b class="boku">${T.n}</b><p>${T.t(n + (no ? 0 : 1))}</p>${no ? '<em>買了</em>' : money(c)}</button>`; }).join('')}</div>
    <div class="sech"><h4>淬鍊兵器</h4><small>升一級</small></div><div class="temper">${Object.keys(r.arms).filter(k => !r.fuse?.[k]).map(k => { const l = r.arms[k], full = l > MAXLV, need = l >= MAXLV && !full && !g.canEvo(k), c = costOf(r, l); return `<div class="tp${tip === k ? ' on' : ''}"><button class="ti" data-see="${k}">${pic(k, l)}<span><b>${armName(k, l)}</b><small>${lvName(l)}</small></span></button>${full ? `<em>${l >= TOPLV ? '絕世' : '神兵'}</em>` : need ? `<em>要先學會「${ARTS[ARMS[k].need].n}」</em>` : `<button class="btn sm" data-up="${k}" ${r.coin < c ? 'disabled' : ''}>${money(c)}</button>`}${full ? '' : `<p>${l >= MAXLV ? `<b class="boku">${armName(k, l + 1)}</b>` : ''}${ARMS[k].up[l + 1]}</p>`}</div>`; }).join('')}</div>
    <div class="sech"><h4>補給</h4><small>生命 ${Math.ceil(p.hp)} / ${Math.round(g.m.hp)}　重抽 ${r.rolls}　剔除 ${r.bans}</small></div><div class="sup">${Object.entries(SHOP).map(([k, s]) => { const c = cost(k); return `<button data-b="${k}" ${r.coin < c || (k === 'heal' && p.hp >= g.m.hp) ? 'disabled' : ''}><b class="boku">${s.n}</b><p>${s.d}</p>${money(c)}</button>`; }).join('')}</div>
    <div class="nextb">${foePic(B.art, 0, 240)}<div><small>下一隻首領</small><b class="boku">${B.n}</b><p>${B.how}</p></div></div></div><div class="ft"><button class="btn" data-bk="1">兵器譜</button><button class="btn go" data-go>${S.ord}</button></div>`; e.d.querySelector('.bd').scrollTop = y; }; draw();
}
const loadout = r => `<div class="grid own">${Object.keys(r.arms).map(k => `<span class="it">${el(ARMS[k].el)}<u>${r.fuse?.[k] ? '融' : lvTag(r.arms[k])}</u>${mine(r, k)}<small>${armName(k, r.arms[k])}</small></span>`).join('')}</div>${Object.keys(r.arts).length ? `<p class="sts">心法：${Object.keys(r.arts).map(k => `${ARTS[k].n} ${r.arts[k]}`).join('、')}</p>` : ''}${Object.keys(r.terms || {}).length ? `<p class="sts">詞條：${Object.entries(r.terms).map(([k, n]) => `<i class="tq q${TERMS[k].q}">${TERMS[k].n}${n > 1 ? ' ' + n : ''}</i>`).join('')}</p>` : ''}${r.books?.length ? `<p class="sts">帶的書：${r.books.map(k => BOOKS[k].n).join('、')}</p>` : ''}`;
const duoBox = () => { const L = g.duo || []; if (!L.length) return ''; return `<div class="sec"><h4>生效中的雙合</h4>${L.map(k => `<p class="cb"><b class="gy">雙</b><span><b class="boku">${duoName(k)}</b><br>${DUOS[k].map(duoText).join('<br>')}</span></p>`).join('')}</div>`; };
const combos = () => { const L = Object.keys(g.sets).filter(k => g.sets[k] > 1).sort((a, b) => g.sets[b] - g.sets[a]); if (!L.length) return duoBox(); return duoBox() + `<div class="sec"><h4>生效中的合招</h4>${L.map(k => { const S = SETS[k], n = g.sets[k]; return `<p class="cb"><b class="gy">${S.g}</b><span><b class="boku">${S.n}</b>${n}/${S.a.length} 件・傷害 +${(n - 1) * 8}%<br>${S.t2}${n > 2 ? `<br>每 ${fmt(setCd(g, k), 1)} 秒放一次「${S.t3[0]}」。` : ''}${n > 3 ? `<br>${S.t4}` : ''}</span></p>`; }).join('')}</div>`; };

/* ---------- 倒下、走完、結算 ---------- */
function dead() {
  store.d.mid = null; store.save(); stick(0); const r = g.run, by = FOES[g.lastBy]?.n || BOSSES[g.lastBy]?.n || '妖獸', B = BOSSES[g.lastBy]; mode = 'dead'; show('hud', false);
  setTimeout(() => { if (mode !== 'dead') return; open(`<div class="pan"><header><h2>倒在${by}手上</h2></header><div class="bd"><div class="kv"><span>${MBY[r.map].n}<b>${g.S.ord}</b></span><span>等級<b>${r.lv}</b></span><span>擊倒<b>${fmt(r.kills)}</b></span><span>時間<b>${mmss(r.time)}</b></span></div>${B ? `<div class="nextb">${foePic(B.art, 0, 240)}<div><b class="boku">${B.n}</b><p>${B.how}</p></div></div>` : FOES[g.lastBy] ? `<div class="nextb">${foePic(g.lastBy)}<div><b class="boku">${by}</b><p>${FOES[g.lastBy].how}</p></div></div>` : ''}<div class="sec"><h4>這一局的傷害</h4>${damageBars(r.by, r.time, r)}</div><div class="sec"><h4>身上帶的</h4>${loadout(r)}</div></div><div class="ft">${r.retry > 0 ? `<button class="btn go" data-r>重打這一波</button>${r.retry < 50 ? `<span class="note">還可以 ${r.retry} 次</span>` : ''}` : ''}<button class="btn" data-e>結束這一局</button></div></div>`, { cls: 'solid', on: (b, e) => { if (b.dataset.r !== undefined) { const s = JSON.parse(snap); s.retry = r.retry - 1; s.hp = null; A.stamp(); e.close(); g.start(s); g.p.hp = g.m.hp; enter(s.stage); } else { e.close(); settle(0); } } }); }, 1300);
}
function won() {
  const r = g.run, D = store.d, m = D.maps[r.map]; if (!r.loop) { r.first1 = m.wins ? 0 : 1; if (r.first1) r.ink += FIRST; m.wins++; D.st.wins++; } D.mid = null; try { const big = R.painting(1200, q => { for (const o of [...g.rocks, ...(g.decor || [])].filter(o => o.art).sort((a, b) => a.y - b.y)) q.spr(o.art, o.f, o.x, o.y, { s: o.s, sx: o.fl, halo: .3 }); }), c = document.createElement('canvas'), k = 560 / Math.max(big.width, big.height); c.width = big.width * k; c.height = big.height * k; c.getContext('2d').drawImage(big, 0, 0, c.width, c.height); store.addPic({ id: Date.now(), map: r.map, diff: r.diff, lv: r.lv, first: r.first, time: Math.round(r.time), img: c.toDataURL('image/jpeg', .74) }); } catch { /* 存不成圖也不影響遊戲 */ }
  if (r.map === 'dahuang' && !r.loop) finale(); else settle(1);
}
// 這一局的墨錠現在才入帳；走完之後可以留在原地，繼續打更強的一輪
function settle(win) {
  mode = 'settle'; A.rest(); const r = g.run, D = store.d, v = Math.max(1, Math.round((r.ink || 0) + r.kills / 220 * DIFF[r.diff].ink)), n = r.stage + (win ? 1 : 0), M = MBY[r.map]; D.ink += v; D.st.kills += r.kills; D.st.time += r.time; r.ink = 0; D.run = null; D.mid = null; store.save(1); let used = 0;
  open(`<div class="pan"><header><h2>${win ? M.n + '走完了' : M.n}</h2></header><div class="bd"><div class="won5">${M.seg.map((G, i) => `<span class="${i < n || r.loop ? 'won' : ''}">${foePic(BOSSES[G.boss].art, 0, 160)}<small>${BOSSES[G.boss].n}</small></span>`).join('')}</div><div class="gainb"><span>得到</span>${inks('+' + v)}<small>墨錠${r.first1 ? `，其中 ${FIRST} 錠是第一次走完的獎勵` : ''}</small></div>${r.nu ? `<p class="nwm">新的地圖打開了：<b class="boku">${MBY[r.nu].n}</b></p>` : ''}<div class="kv"><span>難度<b>${DIFF[r.diff].n}</b></span><span>等級<b>${r.lv}</b></span><span>擊倒<b>${fmt(r.kills)}</b></span><span>破墨<b>${fmt(r.react)}</b></span><span>時間<b>${mmss(r.time)}</b></span></div><div class="sec"><h4>這一局的傷害</h4>${damageBars(r.by, r.time, r)}</div><div class="sec"><h4>身上帶的</h4>${loadout(r)}</div></div><div class="ft">${win ? '<button class="btn" data-m>再打一輪</button>' : ''}<button class="btn" data-u>書房</button><button class="btn go" data-t>回到標題</button></div></div>`, { cls: 'solid', on: (b, e) => { const q = b.dataset; if (q.m !== undefined) { if (used) return; used = 1; A.stamp(); r.loop++; r.kills = 0; r.by = {}; r.stage = 0; r.nu = r.first1 = 0; r.hp = Math.round(g.p.hp); e.close(); r.shop = 1; shop(1); } else if (q.u !== undefined) studio(); else { A.tap(); wipe(1).then(() => toTitle()); } } });
}
async function finale() {
  mode = 'finale'; show('hud', false); show('msg', false); show('intro', false); A.hush(); R.wipeC = [.06, .055, .06]; Pages.want('title'); await wipe(1, 1.1); const T = document.createElement('div'); T.className = 'tale dk'; ov.append(T); let skip = null; const tap = () => skip?.(); addEventListener('pointerdown', tap); const line = async (t, s = 3) => { T.style.opacity = 0; await wait(.5); T.innerHTML = t; T.style.opacity = 1; await new Promise(q => { skip = q; setTimeout(q, s * 1000); }); };
  await wait(.7); await line('燭陰閉上了眼睛。', 2.8); A.tone(0, .3); T.style.opacity = 0; await Promise.all([wait(.6), Pages.use('title')]); scene = new Finale(R); A.title(); await wipe(0, 1.6); T.className = 'tale'; if (innerWidth > innerHeight * 1.1) { T.style.justifyItems = 'end'; T.style.paddingRight = '7vw'; } else { T.style.alignItems = 'start'; T.style.paddingTop = '9vh'; } T.innerHTML = '你還沒有眼睛。<br>在他臉上點兩下。'; T.style.opacity = 1;
  await new Promise(q => { const f = ev => { const b = cv.getBoundingClientRect(), V = R.view(), x = V[0] + (ev.clientX - b.left) / b.width * V[2], y = V[1] + (ev.clientY - b.top) / b.height * V[3]; if (scene.dot(x, y)) { A.dotEye(scene.eyes.length - 1); hap('eye'); if (scene.eyes.length === 2) { cv.removeEventListener('pointerdown', f); q(); } } }; cv.addEventListener('pointerdown', f); });
  store.d.eyes = scene.eyes.slice(); store.save(); T.style.opacity = 0; await wait(.9); R.flash([1, .97, .88], .95, 1.1); R.shock(384, 590, 1.6, 420); A.revive(); scene.tz = Math.min(1, R.VH / 900); T.style.cssText += ';align-items:end;justify-items:center;padding:0 30px 9vh'; await line('張僧繇於金陵安樂寺畫四龍，不點眼睛。<br>人以為妄誕，固請點之。<br>須臾，雷電破壁，二龍乘雲騰去上天。', 6); T.style.opacity = 0; await wait(.8); T.remove(); removeEventListener('pointerdown', tap); R.wipeC = [.09, .085, .1];
  settle(1);
}

/* ---------- 暫停、設定 ---------- */
function pause() {
  if (mode !== 'play' || g.mode === 'over' || g.mode === 'clear') return; mode = 'pause'; saveMid(); padUp(); A.duck(1); A.tap(); const r = g.run, e = open(`<div class="pan"><header><h2>暫停<small>${MBY[r.map].n}　${g.S.ord}</small></h2></header><div class="bd"><div class="kv"><span>等級<b>${r.lv}</b></span><span>擊倒<b>${fmt(r.kills)}</b></span><span>破墨威力<b>${g.pw}</b></span><span>爆擊率<b>${fmt(g.m.crit * 100, 0)}%</b></span><span>傷害加成<b>+${fmt((g.m.dmg - 1) * 100, 0)}%</b></span></div><div class="sec"><h4>身上帶的</h4>${loadout(r)}</div>${combos()}${Object.keys(r.by).length ? `<div class="sec"><h4>到目前為止的傷害</h4>${damageBars(r.by, r.time, r)}</div>` : ''}</div><div class="ft"><button class="btn go" data-c>繼續</button><button class="btn" data-bk>兵器譜</button><button class="btn" data-s>設定</button><button class="btn" data-q>存檔，回到標題</button></div></div>`, { cls: 'solid', onKey: k => { if (k === 'Escape' || k === 'p') { go(); return true; } }, on: b => { if (b.dataset.c !== undefined) go(); else if (b.dataset.bk !== undefined) book(); else if (b.dataset.s !== undefined) settings(); else if (b.dataset.q !== undefined) { mode = 'pause'; saveMid(1); A.tap(); wipe(1).then(() => toTitle()); } } }), go = () => { e.close(); mode = 'play'; A.duck(0); last = performance.now(); };
}
const CTX = { open, head, store, get A() { return A; }, touch, canVib, hap, feel, apply: () => apply(), canFull: () => canFull(), fullscreen: () => fullscreen(), toTitle: () => toTitle() };
const settings = tab => openSet(CTX, tab);
function apply() {
  const s = store.d.set; A.setVol(s.m, s.s); Object.assign(P.opt, { nums: s.nums, ns: s.ns, fxa: s.fxa, fxd: s.fxd, bc: s.bc, dot: s.dot, ptr: s.ptr }); g.aimMode = s.aim; g.bd = s.bd; g.bv = s.bv; g.auto = s.ad; g.noStop = !s.stop; R.calm = !s.flash; R.shakeK = s.shake;
  const a = { near: 290000, std: 340000, far: 430000 }[s.cam] || 340000, far = R.area !== a; R.area = a; if (s.q !== Q.set) { Q.set = s.q; quality(s.q === 'low' ? 3 : 0, s.q); } else if (far) size(); padAt(); redraw = 1;
}

/* ---------- 書房：墨錠只在這裡用 ---------- */
function studio(tab = 'ups', then) {
  let cur = tab, f = 'all'; const D = store.d, e = open(`<div class="pan"><header><h2>書房</h2><span class="purse"></span><button class="x" data-x>關閉</button></header><nav class="tabs" role="tablist">${[['ups', '文房'], ['hone', '磨礪'], ['book', '書架'], ['pic', '畫卷']].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</nav><div class="bd"></div></div>`, { id: 'studio', cls: 'solid', onClose: () => then?.(), on: b => { const q = b.dataset, buy = c => { if (D.ink < c) return 0; D.ink -= c; A.stamp(); hap('pick'); return 1; }; if (q.tab) { cur = q.tab; A.page(); draw(0); return; } if (q.f) { f = f === q.f ? 'all' : q.f; A.tap(); } else if (q.u) { const l = D.ups[q.u]; if (l >= UPS[q.u].max || !buy(UPCOST[l])) return; D.ups[q.u]++; } else if (q.h) { const l = D.hone[q.h] || 0; if (l >= HONE.length || !buy(HONECOST[l])) return; D.hone[q.h] = l + 1; } else if (q.bk) { const k = q.bk; if (D.own.includes(k)) { if (D.books.includes(k)) D.books = D.books.filter(x => x !== k); else { if (D.books.length >= BOOKN) D.books.shift(); D.books.push(k); } A.tap(); } else { if (!buy(BOOKS[k].c)) return; D.own.push(k); if (D.books.length < BOOKN) D.books.push(k); } } else return; store.save(); draw(); } }), bd = e.d.querySelector('.bd');
  const PAGE = {
    ups: () => `<p>打倒首領會得到墨錠，這一局結束時帶回來。在書房換到的東西，每一局都有效。</p>${Object.entries(UPS).map(([k, u]) => { const l = D.ups[k], mx = l >= u.max; return `<div class="li up"><span class="gy">${u.g || u.n}</span><div><h4>${u.n}<small>${l} / ${u.max}</small></h4><p>${l ? u.t(l) : '還沒有加成'}${mx ? '' : `<br><s>下一級：${u.t(l + 1)}</s>`}</p></div>${mx ? '<em>滿了</em>' : `<button class="btn sm" data-u="${k}" ${D.ink < UPCOST[l] ? 'disabled' : ''}>${inks(UPCOST[l])}</button>`}</div>`; }).join('')}<p class="note">出過 ${D.st.runs} 次門，走完 ${D.st.wins} 次，一共擊倒 ${fmt(D.st.kills)} 隻。</p>`,
    hone: () => `<p>磨過的兵器，以後每一局拿到都比較強。</p><ol class="hn">${HONE.map((h, i) => `<li><i class="lvl">${i + 1} 級</i>${h.d}</li>`).join('')}</ol>${elChips(f)}<div class="hones">${ARM_IDS.filter(k => f === 'all' || ARMS[k].el === +f.slice(1)).map(k => { const l = D.hone[k] || 0, mx = l >= HONE.length; return `<div class="hoc">${pic(k)}<div><b class="boku">${ARMS[k].n}</b><span class="pips">${HONE.map((_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></div>${mx ? '<em>滿了</em>' : `<button class="btn sm" data-h="${k}" ${D.ink < HONECOST[l] ? 'disabled' : ''}>${inks(HONECOST[l])}</button>`}</div>`; }).join('')}</div>`,
    book: () => `<p>買下來的書會一直留著。每一局可以帶 ${BOOKN} 本，點一下就能換。</p>${Object.entries(BOOKS).map(([k, B]) => { const own = D.own.includes(k), on = D.books.includes(k); return `<div class="bkc${on ? ' on' : ''}${own ? '' : ' no'}"><span class="sp">${B.n}</span><div><p>${B.d}</p><blockquote>${B.q}<cite>${B.src}</cite></blockquote></div>${own ? `<button class="btn sm${on ? ' go2' : ''}" data-bk="${k}">${on ? '帶著' : '帶上'}</button>` : `<button class="btn sm" data-bk="${k}" ${D.ink < B.c ? 'disabled' : ''}>${inks(B.c)}</button>`}</div>`; }).join('')}`,
    pic: () => store.scroll.length ? `<div class="grid pics">${store.scroll.map(p => `<figure><img src="${p.img}" alt="${MBY[p.map]?.n || ''}"><figcaption>${MBY[p.map]?.n || ''}<small>${DIFF[p.diff]?.n || ''}・${p.lv} 級・${mmss(p.time || 0)}</small></figcaption></figure>`).join('')}</div>` : '<p>走完一張地圖，就會把那張地圖收在這裡。</p>',
  }, draw = y => { const s = y ?? bd.scrollTop; e.d.querySelector('.purse').innerHTML = inks(D.ink); e.d.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === cur)); bd.innerHTML = PAGE[cur](); bd.scrollTop = s; }; draw(0);
}

/* ---------- 試招 ---------- */
async function startTrain(id) {
  mode = 'load'; closeAll(); Pages.want('qingqiu'); await wipe(1); show('title', false); scene = null; const slow = setTimeout(() => show('grind'), 200); await Pages.use('qingqiu'); clearTimeout(slow); show('grind', false); const run = newRun('nong', ARMS[id] ? id : 'jian', {}, 5, 'qingqiu'); g.start(run); const S = stageAt(run, 1); g.enter(1, []); g.decor = layout(S, 12).decor; g.train = 1; g.god = 1; g.rain = 0; await stageLook(S, 12); night(0); g.jars.length = 0; train = { a: run.first, la: 1, set: null, n: 0, shoot: 0, it: 0, log: [], t: 0 }; dummies(); const t = document.createElement('div'); t.id = 'train'; document.body.append(t);
  t.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; A.tap(); const T = train, { c, l, x } = b.dataset, L = SETSOF[T.a];
    if (c) { T.a = ARM_IDS[(ARM_IDS.indexOf(T.a) + +c + ARM_IDS.length) % ARM_IDS.length]; T.set = null; } else if (l) T.la = +l; else if (x === 'set') { const i = L.indexOf(T.set) + 1; T.set = L[i] || null; } else if (x === 'q') { t.remove(); wipe(1).then(() => toTitle()); return; } else if (x === 's') T.shoot = !T.shoot; else if (x === 'it') { const k = Object.keys(ITEMS)[T.it++ % 12]; g.drop(k, g.p.x + (T.it % 2 ? 70 : -70), g.p.y + 34); return; }
    else if (x === 'bk') { t.style.display = 'none'; const e2 = book('arm', T.a), o = e2.close; mode = 'pause'; e2.close = () => { o(); t.style.display = ''; mode = 'train'; last = performance.now(); }; e2.d.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) { t.style.display = ''; mode = 'train'; } }); return; } retool();
  }; A.unlock(); retool(); mode = 'train'; A.rest(); wipe(0, .5);
}
function dummies() { const p = g.p; g.foes.length = 0; for (const [x, y] of [[0, -130], [34, -158], [-34, -158], [0, -190], [66, -132], [-66, -132], [0, -250], [-120, 20], [120, 30]]) { const e = g.spawn('dummy', p.x + x, p.y + y, { quiet: 1 }); e.rise = 0; e.hx = e.x; e.hy = e.y; } }
function retool() {
  const T = train, r = g.run, S = SETS[T.set]; r.arms = {}; r.first = T.a; r.arms[T.a] = T.la; if (S) for (const k of S.a) r.arms[k] = T.la; g.w = {}; g.set = {}; g.phan = 0; g.haste = {}; for (const k of ['shots', 'stones', 'lamps', 'bams', 'zones', 'tasks', 'binds']) g[k].length = 0; g.recalc(); equip(); T.log = []; for (const e of g.foes) { e.hp = e.mhp; e.mark = -1; e.poi = e.burn = e.rot = null; }
  $('train').innerHTML = `<div class="out">每秒傷害<b id="td">0</b>單一木人<b id="ts">0</b></div><div class="pk"><button data-c="-1" aria-label="上一件">◀</button><span>${pic(T.a, T.la)}${armName(T.a, T.la)}</span><button data-c="1" aria-label="下一件">▶</button></div><div class="r lv">${[1, 2, 3, 4, 5, 6, 7].map(i => `<button data-l="${i}" aria-pressed="${T.la === i}">${lvTag(i)}</button>`).join('')}</div>${S ? `<div class="r st">${S.a.map(k => `<span class="it">${pic(k, r.arms[k])}</span>`).join('')}<b class="boku">${S.n}</b></div>` : ''}<div class="r"><button class="btn" data-x="set">${S ? '換一套合招' : '整套合招'}</button><button class="btn" data-x="bk">數值</button><button class="btn" data-x="s">${T.shoot ? '停彈' : '敵彈'}</button><button class="btn" data-x="it">道具</button><button class="btn" data-x="q">離開</button></div>`;
}
function trainStep(dt) { const T = train; T.t += dt; T.st = (T.st || 0) + dt; for (const e of g.foes) { e.x = e.hx; e.y = e.hy; e.kx = e.ky = 0; e.tug = null; } /* 木人釘在地上，吸不走也推不動 */ if (T.shoot && T.st > 1.1) { T.st = 0; for (let i = -2; i <= 2; i++) g.ball(g.p.x + i * 34, g.p.y - 300, Math.PI / 2, 150, 0, { r: 5 }); } T.lt = (T.lt || 0) + dt; if (T.lt > .25) { T.lt = 0; const tot = Object.values(g.run.by).reduce((a, b) => a + b, 0), each = g.foes.map(e => e.mhp - e.hp); T.log.push([T.t, tot, each]); while (T.log.length > 2 && T.t - T.log[0][0] > 6) T.log.shift(); const a = T.log[0], b = T.log[T.log.length - 1], d = b[0] - a[0]; if (d > 1 && $('td')) { $('td').textContent = fmt((b[1] - a[1]) / d, 0); $('ts').textContent = fmt(Math.max(...b[2].map((v, i) => v - (a[2][i] || 0))) / d, 0); } } }

/* ---------- 輸入 ---------- */
const keys = new Set(); let mouse = null;
// 搖桿的規則都在 pad.js；這裡只負責把手指的位置交給它
// 試招的時候下半部被面板蓋住，搖桿改成手指碰到哪裡就在哪裡
const pad = new Pad({ box: cv, stick: $('stick'), set: () => mode === 'train' ? { ...store.d.set, stick: 'float' } : store.d.set, fb: feel, tap: () => { if (playing()) dashGo(); } });
const stick = on => pad.rest(!!on && touch), padAt = () => { const s = store.d.set, d = $('dash'), c = spot('dp', s, innerWidth, innerHeight); d.style.left = c.x + 'px'; d.style.top = c.y + 'px'; d.style.setProperty('--z', s.ds); if (pad.live && !pad.mv) pad.rest(); };
const padUp = () => { pad.clear(); keys.clear(); stick(mode === 'play' || mode === 'train'); if (g) { g.in.mx = g.in.my = 0; g.in.aim = null; } };
const playing = () => mode === 'play' || mode === 'train';
cv.addEventListener('pointerdown', e => {
  A?.unlock(); cv.focus({ preventScroll: true }); if (!playing()) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* 指標已經離開 */ }
  if (e.pointerType === 'mouse') { if (e.button === 2) { g.dashGo(); return; } mouse = { x: e.clientX, y: e.clientY, d: 1 }; return; } if (e.isPrimary) pad.clear(); pad.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
});
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (mouse) { mouse.x = e.clientX; mouse.y = e.clientY; } else mouse = { x: e.clientX, y: e.clientY, d: 0 }; return; } pad.move(e.pointerId, e.clientX, e.clientY); });
const up = e => { if (e.pointerType === 'mouse') { if (mouse) mouse.d = 0; return; } if (pad.P.has(e.pointerId)) { pad.up(e.pointerId, e.timeStamp, e.type === 'pointerup' && playing()); if (!playing()) stick(0); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', e => { if (pad.P.has(e.pointerId) && e.pointerType !== 'mouse') setTimeout(() => { if (pad.P.has(e.pointerId)) up(e); }, 60); });
// 手機瀏覽器的手勢：不要捲頁、縮放、選字、跳出選單；面板裡該捲的地方照樣能捲
const scr = t => t?.closest?.('.bd,.cards,.scroll,.roll,.sheet,nav.tabs,input'); cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', e => { if (e.cancelable && !scr(e.target)) e.preventDefault(); }, { passive: false }); for (const k of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'selectstart', 'dragstart', 'contextmenu']) document.addEventListener(k, e => { if (!e.target.closest?.('.roll')) e.preventDefault(); }, { passive: false });
// iPhone 只在手指離開的那一刻才准許出聲，所以每一種「碰完」都試一次
for (const k of ['pointerup', 'touchend', 'click']) addEventListener(k, () => A?.unlock(), { capture: true, passive: true });
const canFull = () => touch && !INSTALLED && !!document.fullscreenEnabled && !!document.documentElement.requestFullscreen, fullscreen = () => { try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }); p?.catch?.(() => {}); } catch { /* 這個瀏覽器不給全螢幕 */ } };
 cv.addEventListener('contextmenu', e => e.preventDefault()); $('dash').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); A.unlock(); if (playing()) dashGo(); });
$('bp').onclick = () => { A.unlock(); pause(); }; $('bb').onclick = () => { if (mode !== 'play') return; mode = 'pause'; padUp(); const e = book(); if (!e) { mode = 'play'; return; } new MutationObserver((_, o) => { if (!e.d.isConnected) { o.disconnect(); if (mode === 'pause') { mode = 'play'; last = performance.now(); } } }).observe(ov, { childList: true }); };
addEventListener('keydown', e => { A?.unlock(); const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, top = stack[stack.length - 1]; if (top) { if (top.onKey?.(k)) e.preventDefault(); else if (k === 'Escape' && top.d.querySelector('[data-x]')) top.close(); return; } if (mode === 'boot' || !g) return; if (playing()) { if (/^(Arrow|[wasd]$| $)/.test(k)) e.preventDefault(); if ((k === ' ' || k === 'Shift') && !e.repeat) g.dashGo(); if (k === 'Escape' || k === 'p') pause(); if (k === 'b' && mode === 'play') $('bb').click(); keys.add(k); } });
addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => { keys.clear(); }); const leave = () => { saveMid(1); store.push(); }; document.addEventListener('visibilitychange', () => { A?.suspend(document.hidden); if (document.hidden) { padUp(); if (mode === 'play' && g.mode !== 'clear' && g.mode !== 'over') pause(); leave(); } else { redraw = 1; const idle = () => mode === 'title' && !stack.length; if (idle()) store.refresh(idle).then(v => { if (v) toTitle(); }); } last = performance.now(); }); addEventListener('pagehide', leave);
function input() {
  const I = g.in; let x = 0, y = 0; if (keys.has('a') || keys.has('ArrowLeft')) x--; if (keys.has('d') || keys.has('ArrowRight')) x++; if (keys.has('w') || keys.has('ArrowUp')) y--; if (keys.has('s') || keys.has('ArrowDown')) y++; I.aim = null; const f = pad.read(); if (f.x || f.y) { x = f.x; y = f.y; } if (f.aim != null) I.aim = f.aim;
  if (mouse && (mouse.d || store.d.set.aim === 'mouse')) { const p = g.p, sx = (p.x - R.vx) * R.S, sy = (p.y - 8 - R.vy) * R.S; I.aim = Math.atan2(mouse.y - sy, mouse.x - sx); }
  const gp = navigator.getGamepads?.()?.[0]; if (gp) { const [a, b, c, d] = gp.axes; if (Math.hypot(a, b) > .22) { x = a; y = b; } if (Math.hypot(c || 0, d || 0) > .4) I.aim = Math.atan2(d, c); const bt = gp.buttons[0]?.pressed || gp.buttons[5]?.pressed || gp.buttons[7]?.pressed; if (bt && !pads) g.dashGo(); pads = bt; } I.mx = x; I.my = y;
}

/* ---------- 每一幀 ---------- */
// 畫質分四級，從清楚到省電。自動模式量每一幀花多久，跟不上就降一級；連降兩級都沒變快，代表是手機自己限速，就回到原來那一級
// 解析度不再往下壓到 1 倍：手機螢幕是 3 倍的，壓到 1 倍會像隔著毛玻璃。省電改成每秒只畫 30 張，畫面還是清楚的
let Q = { lv: 0, mode: 'auto', n: 0, s: 0, was: 0, base: 0, stop: 0, v: 0, f: 0 }; const DPR = [2, 2, 1.75, 1.6];
function quality(lv, md) { if (md) { Q.mode = md; Q.stop = Q.was = 0; } Q.lv = lv; const d = devicePixelRatio || 1; R.scale = 1; R.lowSim = lv >= 2; P.lite = lv >= 2; Q.cap = Q.mode === 'low' ? 1 / 30 : 0; size(Math.min(d, Q.mode === 'high' ? 3 : DPR[lv])); Q.n = Q.s = Q.v = 0; }
function pace(raw) {
  if (Q.mode !== 'auto' || raw > .2) return; Q.n++; Q.s += raw; if (raw > .0295 && raw < .0375) Q.v++; if (Q.n < 100) return; const a = Q.s / Q.n, locked = Q.v > 70; Q.n = Q.s = Q.v = 0;
  // 手機開了省電模式，系統會把畫面鎖在每秒 30 張：這時候降畫質也不會變快，只會變糊，所以不降
  if (locked) { Q.was = 0; return; } if (Q.stop) { if (a < Q.stop * 1.18) return; Q.stop = 0; }
  if (Q.was) { if (a <= .0215 || a < Q.was * .93) Q.was = 0; else if (Q.lv >= 3 || Q.lv - Q.base >= 2) { Q.stop = Q.was; Q.was = 0; quality(Q.base); return; } }
  if (a > .0215 && Q.lv < 3) { if (!Q.was) { Q.was = a; Q.base = Q.lv; } quality(Q.lv + 1); }
}
let dprNow = 1, dark = 0; function size(d = dprNow) { dprNow = d; dark = 0; const b = document.body; R.resize(b.clientWidth || innerWidth, b.clientHeight || innerHeight, d); if (g) { g.vw = R.VW; g.vh = R.VH; } }
addEventListener('resize', () => { if (R && mode !== 'boot') { size(); if (g?.run && $('dash')) $('dash').style.display = touch || innerWidth < 700 ? '' : 'none'; padAt(); if (mode === 'pause' || mode === 'pick') redraw = 1; } }); addEventListener('orientationchange', () => { padUp(); setTimeout(() => dispatchEvent(new Event('resize')), 260); });
let redraw = 0;
function frame(now) {
  requestAnimationFrame(frame); if (mode === 'boot' || document.hidden) return; if (Q.cap && now - last < Q.cap * 1000 - 5) return; const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); if (R.wt) { const w = R.wt; w.t += dt; const u = clamp(w.t / w.T, 0, 1); R.wipe = lerp(w.a, w.b, u); if (u >= 1) { R.wt = null; w.r(); } }
  if (msgT > 0 && mode !== 'pick' && (msgT -= dt) <= 0) show('msg', false); if (scene) { if (!(stack.length && mode === 'title' && !R.wt)) scene.frame(dt); return; } // 標題上蓋著選單時，後面的畫面先停著，手機才不會卡 if (!g.run || !g.p) return;
  if (playing() !== !!pad.live && touch) stick(playing()); const run = mode === 'play' || mode === 'train' || mode === 'clear' || mode === 'dead' || mode === 'load'; if (!run && !redraw && !R.wt) return; redraw = 0; if (mode === 'load' && R.wipe >= 1 && dark++) return; if (R.wipe < 1) dark = 0; // 全黑的時候不用一直重畫，把時間留給讀取
  if (run && mode !== 'load') { if (playing()) input(); let d = dt; while (d > 1e-4) { const s = Math.min(d, 1 / 40); if (mode === 'train') trainStep(s); g.update(s); d -= s; if (mode === 'pick') break; } }
  if (clr) { clr.t += dt; const S = g.S, u = easeIO(clamp(clr.t / 1.9, 0, 1)), wide = innerWidth > innerHeight * 1.1, z = wide ? Math.min(R.VW * .5 / (S.w + 70), R.VH / (S.h + 70)) * .96 : Math.min(R.VW / (S.w + 70), R.VH * .5 / (S.h + 70)) * .97; R.look(lerp(clr.x, S.w / 2 + (wide ? R.VW * .24 / z : 0), u), lerp(clr.y, S.h / 2 + (wide ? 0 : R.VH * .245 / z), u), Math.exp(lerp(0, Math.log(z), u))); } else if (mode === 'train') { const side = innerHeight <= 460 && innerWidth >= 640; R.look(g.cam.x + (side ? R.VW * .2 : 0), g.cam.y + (side ? -R.VH * .12 : R.VH * .12)); } else R.look(g.cam.x, g.cam.y);
  P.frame(g, R, dt); R.frame(run ? dt : 0); if (mode === 'play') { hud(); teach(); A.inten = clamp(g.t / g.S.time, 0, 1); if (g.mode === 'clear' && g.clearT > 2.7) cleared(); }
  if (mode === 'play') { pace(raw); if ((midT += dt) > 9) saveMid(); }
}
const EV = { ring: ['包圍', '四面都有，挑一邊衝出去'], riders: ['犬戎', '離開紅線'], rows: ['列陣', '成排的長矛壓過來了'], pairs: ['蠻蠻', '別碰到牠們中間的線'], flood: ['大水', '站到乾的地方'], rebirth: ['浴火重生', '生命回到三成五'], ding: ['銅鼎', '火從四周噴出來，別繞著牠走'], mian: ['縱目', '紅線亮了就橫著走開'] };
// 打不開的時候，把原因寫在畫面上，不要一直停在載入條
function fail(t, e) {
  if ($('nogl')) return; const m = String(e?.message || e || '').slice(0, 160).replace(/[<&]/g, ''); document.body.insertAdjacentHTML('beforeend', `<div id="nogl"><div><h2>沒有開成功</h2><p>${t}</p>${m ? `<p class="note">${m}</p>` : ''}<div class="ft"><button class="btn go" data-re>重新整理</button>${WEB && navigator.clipboard ? '<button class="btn" data-cp>複製網址</button>' : ''}</div></div></div>`);
  $('nogl').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.re !== undefined) location.reload(); else navigator.clipboard.writeText(location.href.split(/[?#]/)[0]).then(() => { b.textContent = '複製好了'; }).catch(() => {}); };
}
const NIGHT = { mul: [.40, .46, .78], add: [0, .004, .024], sat: .7, vig: [.02, .03, .10, .8], light: 1 }; // 燭陰閉上眼睛
async function boot(hot) {
  store.load(hot?.d); const linked = store.link().then(v => { if (v && mode === 'title' && !stack.length) toTitle(); }), bar = document.querySelector('#boot i'); try { await Promise.all([document.fonts.load('40px Boku', '破墨燎燼'), document.fonts.load('20px Kai', '破墨'), document.fonts.load('40px Num', '0123')]); } catch { /* 字型沒載到就用系統字 */ }
  try { R = new Renderer(cv); } catch (e) { fail(/no-webgl2/.test(e?.message) ? '這個瀏覽器沒有開啟 WebGL2，畫不出水墨。請改用 Safari 或 Chrome 打開。' : '這支手機的繪圖功能出了問題，畫不出水墨。請換一個瀏覽器，或更新系統後再試。', e); return; }
  // 手機的圖縮到四分之三：畫面上看不出差別，記憶體省一半
  small(); PACE.ms = 45; R.setup(await buildAtlas(p => { bar.style.width = 4 + p * 88 + '%'; }, 4096, QK)); await Pages.use('title'); PACE.ms = 14; bar.style.width = '96%'; R.rebuild = async () => { const [, a, c] = Pages.cur; return [await buildAtlas(null, 4096, QK), a && await buildPage(a, null, 4096, QK), c && await buildPage(c + '+', null, 4096, QK)]; }; R.ready = () => equip(1); A = new Sound(); P = new Painter(); g = new Game(R, A, { on: { level: () => { if (mode === 'play') levelUp(); }, dead, boss: (k, b) => { const B = BOSSES[k], q = $('bs'); q.querySelector('.n').textContent = B.n; H.bh = null; show('bs'); const L = LORE.boss[k]; say(`<b class="bn">${B.n}</b>${L?.q ? `<span class="bq">${L.q}</span><small>${L.s}</small>` : ''}`, 3.6); hap('boss'); }, bossDown: () => { show('bs', false); hap('won'); }, event: (k, f) => { const E = EV[k] || (k === 'nest' && EV[f]); if (E && (!(msgT > 0) || msgI)) say(`<b>${E[0]}</b>${E[1]}`, 2.4); }, set: (k, n) => { if (!lastPick || n > lastPick[1]) lastPick = [k, n]; }, setmove: k => { const e = $('cw').querySelector(`[data-k=${k}]`); if (e) { e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); } hap('eye'); },
    // 第一次破出某一種墨：說明它是什麼
    react: ch => { if (mode !== 'play' || store.d.seen[ch] || (msgT > 0 && !msgI) || g.t < 30 && !store.d.st.runs) return; store.d.seen[ch] = 1; const Q = REACT[ch]; say(`<em>${ch}</em>${el(Q.a)}生${el(Q.b)}　${Q.s}`, 2.6); msgI = 1; }, dusk: on => { R.setSky(on ? NIGHT : SKY[g.S.sky], .9); night(1); }, hurt: () => hap('hurt'), cut: () => hap('cut'), heavy: () => hap('heavy'), guard: () => hap('guard'), jar: () => hap('jar'), dodge: () => hap('dodge'), fade: () => A.fade(),
    ready: () => { const d = $('dash'); d.classList.remove('rdy'); void d.offsetWidth; d.classList.add('rdy'); if (mode === 'play') feel('ready'); },
    item: id => { hap(id === 'bomb' ? 'bomb' : 'item'); if (msgT > 0 && !msgI) return; say(`<em>${ITEMS[id].n}</em>${ITEMS[id].s}`, 1.9); msgI = 1; } } }); apply(); await Promise.race([linked, wait(2.2)]); apply(); last = performance.now(); mode = 'ready'; await toTitle(true); $('boot').classList.add('off'); requestAnimationFrame(frame); setTimeout(() => $('boot').remove(), 900);
  // 趁閒著的時候先把兵器的圖畫好，打開兵器譜就不用等
  let i = 0; const warm = () => { if (mode === 'play' && !stack.length) { setTimeout(warm, 1500); return; } if (stack.length) { setTimeout(warm, 600); return; } if (i < ARM_IDS.length) { icon('k_' + ARM_IDS[i++], 0, 208); idle(warm); } }, idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 900 }) : setTimeout(f, 120); setTimeout(warm, 1200); if (WEB) dl = saver; else window.claude?.use?.('downloads').then(d => { dl = d; }).catch(() => {}); window.claude?.hot?.snapshot?.(() => ({ d: store.d }));
}
window.__pomo = { equip, Pages, retool, get train() { return train; }, get g() { return g; }, get R() { return R; }, get P() { return P; }, get A() { return A; }, get mode() { return mode; }, get scene() { return scene; }, store, enter, onward, begin, book, stack, pad, settings, apply, startTrain, cleared, won, settle, finale, toTitle, levelUp, shop, dead, quality, chooseMap, chooseArm, studio, resume, get frame() { return frame; } };
const go = hot => boot(hot).catch(e => { console.error(e); fail('載入時出了問題，請重新整理再試一次。', e); });
if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data ?? {});
