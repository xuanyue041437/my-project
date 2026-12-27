// 設定頁：操作、回饋、畫面、敵彈、聲音，以及拖曳調整按鈕位置的畫面
import { Pad, spot, home, toSpot } from './pad.js';
import { SET } from './store.js';
import { ARMS, ARM_IDS } from './data.js';
import { pic } from './ui.js';
import { clamp } from './util.js';

const TABS = [['ctl', '操作'], ['fb', '回饋'], ['pic', '畫面'], ['bul', '敵彈'], ['snd', '聲音'], ['etc', '其他']];
const MODE = { fix: '底盤固定在原地。拇指往哪邊推，人就往哪邊走。', float: '手指碰到哪裡，搖桿就出現在哪裡，放開之前不會移動。', follow: '手指推出底盤時，底盤會跟著手指一起移動。' };
const pctOf = v => Math.round(v * 100) + '%';
// 每一頁有哪些項目會跟著「還原這一頁」回到預設
const KEYS = { ctl: ['stick', 'ss', 'so', 'sens', 'sp', 'dp', 'ds', 'tap', 'aim', 'aim2'], fb: ['vib', 'viba', 'ui', 'nums', 'ns', 'stop', 'shake', 'flash', 'low'], pic: ['q', 'cam', 'fxa', 'fxd', 'bc', 'dot', 'ptr'], bul: ['bd', 'bv', 'ad'], snd: ['m', 's'] };

export function settings(C, tab = null) {
  const s = C.store.d.set, touch = C.touch; let cur = tab || settings.last || (touch ? 'ctl' : 'fb'), sure = 0, stop = null; const tabs = TABS.filter(([k]) => k !== 'ctl' || touch);
  const seg = (k, n, d, L) => `<div class="opt${L.length > 2 || L.some(q => q[1].length > 4) ? ' col' : ''}"><span>${n}${d ? `<small>${d}</small>` : ''}</span><div class="chips" role="group" aria-label="${n}">${L.map(([v, t, x]) => `<button data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${s[k] === v}">${x || ''}${t}</button>`).join('')}</div></div>`;
  const sw = (k, n, d) => `<div class="opt"><span>${n}${d ? `<small>${d}</small>` : ''}</span><button class="sw" role="switch" aria-checked="${!!s[k]}" aria-label="${n}" data-t="${k}"><i></i></button></div>`;
  const rng = (k, n, a, b, st, d = '') => `<div class="opt col"><span>${n}<b class="v" id="v_${k}">${pctOf(s[k])}</b>${d ? `<small>${d}</small>` : ''}</span><input type="range" data-r="${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}" aria-label="${n}"></div>`;
  const back = '<div class="ft" style="padding:16px 0 0"><button class="btn" data-def>這一頁還原成預設</button></div>';
  const PAGE = {
    ctl: () => `${seg('stick', '搖桿模式', MODE[s.stick], [['fix', '定點'], ['float', '浮動'], ['follow', '跟隨']])}
      <div class="try" id="try"><div class="stk"><u></u><i></i></div><b></b><span>在這裡推推看</span></div>
      ${rng('ss', '搖桿大小', .7, 1.5, .05)}${rng('so', '搖桿濃淡', .2, 1, .05)}${seg('sens', '推多遠才會全速', '', [[.55, '輕推'], [1, '標準'], [1.4, '推到底']])}${rng('ds', '輕功鈕大小', .7, 1.5, .05)}
      <div class="opt col"><span>用哪隻手推搖桿</span><div class="chips" role="group" aria-label="用哪隻手推搖桿">${[['l', '左手'], ['r', '右手']].map(([v, t]) => `<button data-side="${v}" aria-pressed="${(s.sp?.e || 'l') === v}">${t}</button>`).join('')}</div></div>
      <div class="opt"><span>按鈕位置<small>把搖桿和輕功鈕拖到最順手的地方。</small></span><button class="btn" data-lay>拖曳調整</button></div>
      ${sw('tap', '點一下畫面也是輕功', '關掉之後，只有按「輕功」鈕才會閃避。')}${sw('aim2', '第二根手指瞄準', '推搖桿的同時，用另一根手指拖曳，可以自己決定出招方向。')}
      ${seg('aim', '自動瞄準', '', [['auto', '最近的敵人'], ['move', '移動方向']])}${back}`,
    fb: () => `${!touch ? '' : seg('vib', '手機震動', C.canVib ? '沒有感覺的話，先檢查手機的震動或觸覺回饋有沒有打開。' : '這台裝置的瀏覽器不開放網頁震動，所以只會用聲音和光來提示。', [[0, '關'], [1, '弱'], [2, '標準'], [3, '強']])}
      ${C.canVib ? '<div class="opt"><span>試震一下<small>輕功、受傷、打倒首領各有不同的節奏。</small></span><button class="btn" data-buzz>震一下</button></div>' : ''}${C.canVib ? sw('viba', '小動作也震動', '斬落敵彈、重擊、推到底的時候，也輕輕震一下。') : ''}${sw('ui', '操作音', touch ? '握住搖桿、輕功好了的時候，有輕輕的一聲。' : '輕功好了的時候，有輕輕的一聲。')}
      ${seg('nums', '傷害數字', '', [[2, '全部'], [1, '只有爆擊與破墨'], [0, '關閉']])}${seg('ns', '數字大小', '', [[.82, '小'], [1, '標準'], [1.28, '大']])}
      ${sw('stop', '命中停頓', '重擊命中時畫面停一瞬間，打起來更有力。')}${rng('shake', '畫面晃動', 0, 1, .1)}${sw('flash', '閃光', '關掉之後，亮度變化會小很多。')}${sw('low', '低血量提醒', C.canVib ? '生命低於三成時，會有心跳聲和震動。' : '生命低於三成時，會聽到心跳聲。')}${back}`,
    pic: () => `${seg('q', '畫質', '自動會依照手機的速度調整。會發燙的話，選省電：每秒少畫一半，畫面一樣清楚。', [['auto', '自動'], ['high', '高'], ['low', '省電']])}
      ${seg('cam', '鏡頭遠近', '拉遠可以更早看到敵人和敵彈，但人物會小一點。', [['near', '近'], ['std', '標準'], ['far', '遠']])}
      ${seg('fxa', '自己的特效', '自己的招式一律畫在敵人底下。還是覺得太滿的話，可以再調淡。', [[1, '標準'], [.6, '淡'], [.35, '很淡'], [.14, '最淡']])}
      ${sw('fxd', '後期自動變淡', '兵器和神兵越多，自己的特效就越淡；首領出現時再淡一點。')}
      ${seg('bc', '敵彈顏色', '', [[0, '朱紅', '<em class="bl" style="background:#b80a1a;border-color:#fff2e0"></em>'], [1, '紫', '<em class="bl" style="background:#701a9e;border-color:#fcedff"></em>'], [2, '亮黃', '<em class="bl" style="background:#ffd129;border-color:#1f1712"></em>']])}
      ${sw('dot', '判定點', '敵彈靠近時，標出身上真正會被打中的那一點。')}${sw('ptr', '道具方向', '在畫面邊緣，指出道具和最近的墨罈在哪裡。')}${C.canFull() ? '<div class="opt"><span>全螢幕</span><button class="btn" data-full>切換</button></div>' : ''}${back}`,
    bul: () => `${seg('bd', '敵彈數量', '小怪和首領都會照比例增減。', [[.5, '少'], [1, '標準'], [1.6, '多']])}${seg('bv', '敵彈速度', '', [[.78, '慢'], [1, '標準'], [1.2, '快']])}
      ${sw('ad', '自動閃避', '快要被打中、輕功也好了的時候，會自動閃一次。')}<p class="note" style="margin-top:10px">這一頁隨時可以改，不影響得到的墨錠。</p>
      <div class="sec" style="margin-top:14px"><h4>怎麼把敵彈消掉</h4><p>按輕功穿過去，碰到的敵彈會被打散。打倒射手，牠射出來的也會跟著熄滅。油紙傘沒有上限，首領帶刺圈的重彈也擋得住。其他幾件每一招能斬落的枚數有限，也斬不掉重彈。每斬落三枚，會化成一滴墨飛回你身上。</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(82px,1fr))">${ARM_IDS.filter(k => ARMS[k].cut).map(k => `<span class="it">${pic(k)}<small>${ARMS[k].n}</small></span>`).join('')}</div></div>${back}`,
    snd: () => `${rng('m', '音樂', 0, 1, .05)}${rng('s', '音效', 0, 1, .05)}<p class="note" style="margin-top:12px">沒有聲音的時候，先檢查手機側邊的靜音鍵和音量。</p>${back}`,
    etc: () => `<div class="sec" style="border:0"><h4>操作</h4><p>${touch ? '推搖桿移動，兵器會自己出招。按「輕功」會往正在走的方向閃開，過程中不會受傷。推搖桿的同時，用另一根手指拖曳，可以自己決定出招方向。' : 'WASD 或方向鍵移動，空白鍵是輕功，按住滑鼠左鍵可以自己瞄準，B 開兵器譜，P 暫停。三選一可以按 1、2、3，重抽按 R。也支援手把。'}</p></div><div class="sec" style="margin-top:12px"><h4>存檔</h4><p>${C.store.ref ? '進度會同步到你的 Claude 帳號，換手機或電腦都能接著玩。畫卷的圖只留在這台裝置。' : '進度存在這台裝置的瀏覽器裡。'}</p></div>
      <div class="opt" style="margin-top:12px"><span>清除所有紀錄<small>包含書房、畫卷與進行中的一局。</small></span><button class="btn" data-w>清除</button></div>`,
  };
  const e = C.open(`<div class="pan">${C.head('設定')}<nav class="tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</nav><div class="bd"></div></div>`, {
    id: 'set', cls: 'solid', onKey: k => { if (k === 'Escape') { e.close(); return true; } }, onClose: () => stop?.(), on: b => {
      const { tab: t, k, v, t: g, side } = b.dataset; if (t) { cur = settings.last = t; C.A.page(); draw(); return; }
      if (k) { s[k] = JSON.parse(v); done(k); if (k === 'vib') C.hap('dash', 1); } else if (g) { s[g] = !s[g]; done(g); if (g === 'ui' && s.ui) C.A.feel('ready'); }
      else if (side) { for (const q of ['sp', 'dp']) { const h = s[q] || home(q, innerWidth, innerHeight), l = (q === 'sp') === (side === 'l'); s[q] = { ...h, e: l ? 'l' : 'r' }; } done(); }
      else if (b.dataset.lay !== undefined) { C.A.tap(); layout(C, () => draw()); } else if (b.dataset.buzz !== undefined) { C.hap(['dash', 'hurt', 'won'][settings.bz = ((settings.bz ?? -1) + 1) % 3], 1); C.A.tap(); } else if (b.dataset.full !== undefined) C.fullscreen();
      else if (b.dataset.def !== undefined) { for (const q of KEYS[cur]) s[q] = SET[q]; done(); C.A.stamp(); } else if (b.dataset.w !== undefined) { if (!sure) { sure = 1; b.textContent = '再按一次，全部清除'; } else { C.store.wipe(); C.apply(); e.close(); C.toTitle(); } }
    },
  }), bd = e.d.querySelector('.bd'), done = () => { C.apply(); C.store.save(); C.A.tap(); draw(1); };
  const draw = keep => {
    stop?.(); stop = null; const y = keep ? bd.scrollTop : 0; e.d.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === cur)); bd.innerHTML = PAGE[cur](); bd.scrollTop = y;
    bd.querySelectorAll('input[data-r]').forEach(q => { const k = q.dataset.r; q.oninput = () => { s[k] = +q.value; document.getElementById('v_' + k).textContent = pctOf(s[k]); C.apply(); T?.pad.rest(1); }; q.onchange = () => { C.store.save(); C.A.tap(); }; }); const T = cur === 'ctl' ? trial(C, bd.querySelector('#try')) : null; if (T) stop = T.stop;
  }; draw(); return e;
}

// 試用框：跟戰鬥中同一套搖桿，推的時候小人會跟著走
function trial(C, box) {
  const dot = box.querySelector('b'), say = box.querySelector('span'), st = box.querySelector('.stk'); let raf = 0, last = 0, x = 0, y = 0, live = 1; const W = () => box.clientWidth, H = () => box.clientHeight, s = () => C.store.d.set; x = W() * ((s().sp?.e || 'l') === 'l' ? .72 : .28); y = H() * .5;
  const pad = new Pad({ box, stick: st, set: s, fb: C.feel, tap: () => { say.textContent = '輕功！'; C.hap('dash'); dot.classList.remove('pop'); void dot.offsetWidth; dot.classList.add('pop'); setTimeout(() => { say.textContent = '在這裡推推看'; }, 700); } }); pad.rest(1);
  const at = e => { const r = box.getBoundingClientRect(); return [e.pointerId, e.clientX - r.left, e.clientY - r.top, e.timeStamp]; }; box.onpointerdown = e => { e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch { /* 指標已經離開 */ } pad.down(...at(e)); }; box.onpointermove = e => pad.move(...at(e)); const up = ok => e => pad.up(e.pointerId, e.timeStamp, ok); box.onpointerup = up(1); box.onpointercancel = up(0);
  const go = t => { if (!live) return; raf = requestAnimationFrame(go); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const q = pad.read(); x = clamp(x + q.x * 150 * dt, 12, W() - 12); y = clamp(y + q.y * 150 * dt, 12, H() - 12); dot.style.transform = `translate(${x}px,${y}px)`; dot.style.setProperty('--a', q.x || q.y ? Math.atan2(q.y, q.x) + 'rad' : '0rad'); dot.classList.toggle('go', !!(q.x || q.y)); }; raf = requestAnimationFrame(go);
  return { pad, stop() { live = 0; cancelAnimationFrame(raf); } };
}

// 拖曳調整：直接在畫面上擺搖桿和輕功鈕
export function layout(C, then) {
  const s = C.store.d.set, keep = JSON.stringify([s.sp, s.dp, s.ss, s.ds]); let sel = 'sp', drag = null;
  const e = C.open(`<div class="lay"><header><h2>按鈕位置</h2><p>把搖桿和輕功鈕拖到順手的地方。</p><div class="opt col"><span id="ln"></span><input type="range" min=".7" max="1.5" step=".05" aria-label="大小"></div><div class="ft"><button class="btn" data-sw>左右對調</button><button class="btn" data-df>還原</button><button class="btn go" data-ok>完成</button></div></header><div class="stk demo" data-p="sp"><u></u><i></i></div><div class="dsh demo" data-p="dp">輕<br>功</div></div>`, { id: 'lay', cls: 'edit', onClose: () => document.body.classList.remove('laying'), onKey: k => { if (k === 'Escape') { [s.sp, s.dp, s.ss, s.ds] = JSON.parse(keep); C.apply(); e.close(); then?.(); return true; } }, on: b => {
    if (b.dataset.sw !== undefined) { for (const k of ['sp', 'dp']) { const q = s[k] || home(k, innerWidth, innerHeight); s[k] = { ...q, e: q.e === 'l' ? 'r' : 'l' }; } C.A.tap(); } else if (b.dataset.df !== undefined) { s.sp = s.dp = null; s.ss = s.ds = 1; C.A.tap(); } else if (b.dataset.ok !== undefined) { C.A.stamp(); C.store.save(); C.apply(); e.close(); then?.(); return; } put();
  } }), L = e.d.querySelector('.lay'), E = { sp: L.querySelector('.stk'), dp: L.querySelector('.dsh') }, r = L.querySelector('input');
  document.body.classList.add('laying'); const put = () => { for (const k in E) { const c = spot(k, s, innerWidth, innerHeight); E[k].style.left = c.x + 'px'; E[k].style.top = c.y + 'px'; E[k].style.setProperty('--z', k === 'sp' ? s.ss : s.ds); E[k].classList.toggle('sel', sel === k); } L.querySelector('#ln').innerHTML = `${sel === 'sp' ? '搖桿' : '輕功鈕'}大小<b class="v">${pctOf(sel === 'sp' ? s.ss : s.ds)}</b>`; r.value = sel === 'sp' ? s.ss : s.ds; };
  r.oninput = () => { s[sel === 'sp' ? 'ss' : 'ds'] = +r.value; put(); }; L.addEventListener('pointerdown', ev => { const q = ev.target.closest('.demo'); if (!q) return; ev.preventDefault(); sel = q.dataset.p; const c = spot(sel, s, innerWidth, innerHeight); drag = { id: ev.pointerId, dx: c.x - ev.clientX, dy: c.y - ev.clientY }; try { L.setPointerCapture(ev.pointerId); } catch { /* 指標已經離開 */ } C.feel('grab'); put(); });
  L.addEventListener('pointermove', ev => { if (!drag || drag.id !== ev.pointerId) return; s[sel] = toSpot(ev.clientX + drag.dx, ev.clientY + drag.dy, innerWidth, innerHeight); put(); }); const up = () => { if (drag) { drag = null; const c = spot(sel, s, innerWidth, innerHeight); s[sel] = toSpot(c.x, c.y, innerWidth, innerHeight); C.feel('edge'); } }; L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up); addEventListener('resize', () => { if (e.d.isConnected) put(); }); put(); return e;
}
