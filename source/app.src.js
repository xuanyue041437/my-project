import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, browserLocalPersistence, indexedDBLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, deleteUser } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, onSnapshot } from 'firebase/firestore';

const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const D = 'MTWRFSU', DN = '一二三四五六日', P = '1234n56789abcd';
const TM = ['08:00', '09:00', '10:10', '11:10', '12:10', '13:20', '14:20', '15:30', '16:30', '17:30', '18:30', '19:30', '20:30', '21:30'];
const HUE = ['#7440a3', '#c2571a', '#1f6fb2', '#b3266b', '#7a6a00', '#a33a2c', '#3c4aa8', '#00707a'];
const NAME = /^[a-z0-9_]{3,20}$/;

const show = n => { for (const i of ['v-load', 'v-login', 'v-setup']) $(i).hidden = i !== n; $('gate').hidden = !n; $('shell').hidden = !!n; document.body.classList.toggle('gated', !!n); };
const tell = (id, t) => { $(id).textContent = t; };
const ERR = {
  'auth/invalid-credential': '信箱或密碼不對。還沒有帳號的話，請按下面的「註冊新帳號」。',
  'auth/wrong-password': '信箱或密碼不對。', 'auth/user-not-found': '信箱或密碼不對。',
  'auth/email-already-in-use': '這個信箱已經有帳號了，請直接登入。',
  'auth/weak-password': '密碼至少要 8 個字。', 'auth/password-does-not-meet-requirements': '密碼強度不夠，請換長一點的。',
  'auth/invalid-email': '信箱格式不對。', 'auth/too-many-requests': '試太多次了，請過幾分鐘再試。',
  'auth/unauthorized-domain': '這個網址還沒加進 Firebase 的授權網域，請看設定步驟第 6 步。',
  'auth/operation-not-allowed': '這種登入方式還沒在 Firebase 開啟，請看設定步驟第 2 步。',
  'auth/network-request-failed': '連不上網路，請檢查後再試。', 'permission-denied': '沒有權限，請確認安全規則已經貼上並發布。', 'unavailable': '連不上資料庫，請檢查網路。'
};
const why = e => ERR[e?.code] ?? '沒有成功，請再試一次。（' + (e?.code || e?.message || '不明原因') + '）';

let auth, db, me, prof, links = [], busy = {}, subs = {}, S = null, YR = [], pick = new Set(), sent = null, timer;

/* ---------- 登入 ---------- */
const cfg = window.FIREBASE_CONFIG;
if (!cfg?.apiKey || /貼上/.test(cfg.apiKey)) { show('v-load'); tell('load', '這個網站還沒接上 Firebase。請照「設定步驟」把 config.js 填好。'); }
else queueMicrotask(start);

function start() {
  show('v-load');
  const app = initializeApp(cfg);
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  auth.languageCode = 'zh-TW';
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (window.__emu) connectAuthEmulator(auth, window.__emu, { disableWarnings: true });
  let seen = false;
  onAuthStateChanged(auth, async u => {
    if (seen && !u) return location.reload();
    if (!u) return location.hash === '#try' ? guest() : show('v-login');
    if (guestOn) return location.reload();
    if (seen) return; seen = true; me = u; $('l-pass').value = ''; $('login').remove(); show('v-load'); tell('load', '登入成功，正在讀取你的課表…'); at('#plan', '已登入');
    try {
      const s = await getDoc(doc(db, 'users', u.uid));
      if (s.exists()) { prof = s.data(); enter(); } else { show('v-setup'); if (old()) { $('s-tl').hidden = true; $('s-guest').hidden = false; } }
    } catch (e) { tell('load', why(e)); }
  });
}
/* 網址與標題跟著狀態變，使用者和工具都看得出目前在哪一步 */
function at(hash, t) { try { history.replaceState(null, '', location.pathname + location.search + hash); } catch { } document.title = (t ? t + '｜' : '') + '八學期課表規劃'; }
let isNew = false;
const old = () => { try { const k = JSON.parse(localStorage.getItem('plan8')); return k?.length === 8 && k.some(l => l.length); } catch { return false; } };
const note = (t, bad) => { $('m-login').className = bad ? 'say err' : 'say'; tell('m-login', t); };
$('mode').onclick = () => {
  isNew = !isNew; $('l-h').textContent = isNew ? '註冊新帳號' : '登入'; $('in').textContent = isNew ? '註冊' : '登入';
  $('mode').textContent = isNew ? '已經有帳號？登入' : '第一次使用？註冊新帳號'; $('l-rule').hidden = !isNew; $('forgot').hidden = isNew;
  $('l-pass').autocomplete = isNew ? 'new-password' : 'current-password'; note('');
};
$('l-see').onchange = () => { $('l-pass').type = $('l-see').checked ? 'text' : 'password'; };
$('login').onsubmit = async e => {
  e.preventDefault(); const m = $('l-mail').value.trim(), p = $('l-pass').value;
  if (!m || !p) return note('請填信箱和密碼。', 1);
  if (isNew) {
    if (p.length < 8) return note('密碼至少要 8 個字。', 1);
    const low = p.toLowerCase(), id = m.toLowerCase();
    if (low === id || low === id.split('@')[0]) return note('密碼不能和信箱或信箱前面的帳號相同，請換一組。', 1);
    if (/^(\d)\1+$|^1?1[01]\d{7}$|^12345678\d*$/.test(p)) return note('這組密碼像學號或太好猜，請換一組。', 1);
  }
  note(isNew ? '註冊中…' : '登入中…'); $('in').disabled = true;
  try { await (isNew ? createUserWithEmailAndPassword(auth, m, p) : signInWithEmailAndPassword(auth, m, p)); }
  catch (x) { note((isNew ? '註冊沒有成功：' : '登入沒有成功：') + why(x), 1); $('in').disabled = false; $('l-pass').focus(); }
};
/* 免登入試用：課表存在瀏覽器，註冊後自動帶進帳號 */
let guestOn = false;
function guest() {
  if (guestOn) return; guestOn = true; show(''); at('#try', '試用中'); tell('who', '試用中，課表只存在這個瀏覽器'); $('soc').hidden = true; $('out').textContent = '登入或註冊';
  $('out').onclick = () => { at('', ''); location.reload(); };
  window.GUEST = true; window.CFG = { start: 114, tpl: false }; window.claude = undefined; save(); window.boot();
}
$('try').onclick = guest;
if (old()) { tell('t-note', '這個瀏覽器有你上次試用排的課表，可以接著用，或登入後帶進帳號。'); $('try').textContent = '繼續試用'; }

$('forgot').onclick = async () => {
  const m = $('l-mail').value.trim(); if (!m) return note('先在上面填信箱，再按一次。', 1);
  try { await sendPasswordResetEmail(auth, m); note('如果這個信箱有帳號，重設密碼的信已經寄出。'); } catch (e) { note(why(e), 1); }
};
$('out0').onclick = $('out').onclick = () => signOut(auth);

/* ---------- 第一次使用 ---------- */
$('setup').onsubmit = async e => {
  e.preventDefault(); const name = $('s-name').value.trim().toLowerCase(), startY = +$('s-year').value, tpl = $('s-tpl').value === 'pme';
  if (!NAME.test(name)) return tell('m-setup', '使用者名稱要 3 到 20 個字，只能用英文字母、數字和底線。');
  if (!Number.isInteger(startY) || startY < 90 || startY > 150) return tell('m-setup', '入學學年請填民國年，例如 114。');
  tell('m-setup', '建立中…');
  try {
    if ((await getDoc(doc(db, 'names', name))).exists()) return tell('m-setup', '這個名稱已經有人用了，換一個吧。');
    const b = writeBatch(db); prof = { name, start: startY, tpl };
    b.set(doc(db, 'names', name), { uid: me.uid }); b.set(doc(db, 'users', me.uid), prof); await b.commit(); enter();
  } catch (x) { tell('m-setup', x?.code === 'permission-denied' ? '這個名稱剛被用走了，或安全規則還沒發布。' : why(x)); }
};

/* ---------- 進入課表 ---------- */
function save() { window.saveFile = async (n, t) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); }; }
function enter() {
  show(''); at('#plan', prof.name); tell('who', prof.name + '，已登入'); window.CFG = { start: prof.start, tpl: prof.tpl };
  window.claude = { use: async n => n !== 'db' ? null : {
    collection: () => ({ onSnapshot: (ok, bad) => onSnapshot(collection(db, 'users', me.uid, 'sem'), { includeMetadataChanges: true }, q => ok({ metadata: q.metadata, docs: q.docs.map(d => ({ id: d.id, data: () => d.data() })) }), bad) }),
    doc: p => ({ set: v => setDoc(doc(db, 'users', me.uid, 'sem', p.split('/')[1]), v) })
  } };
  save();
  getDoc(doc(db, 'busy', me.uid)).then(s => { sent = JSON.stringify(s.data()?.t || {}); push(); }).catch(() => { });
  window.onPlan = (s, y) => { S = s; YR = y; clearTimeout(timer); timer = setTimeout(push, 1200); if (document.body.classList.contains('soc')) paint(); };
  window.boot();
  onSnapshot(query(collection(db, 'friends'), where('u', 'array-contains', me.uid)), { includeMetadataChanges: true }, q => { links = q.docs.map(d => ({ id: d.id, ...d.data(), p: d.metadata.hasPendingWrites })); watch(); paint(); }, e => tell('m-soc', why(e)));
}
const slotsOf = l => new Set(l.flatMap(c => String(c.slots || '').match(/[MTWRFSU][1-9nabcd]/g) || []));
const mine = () => Object.fromEntries((S || []).map((l, i) => [YR[i], [...slotsOf(l)].sort().join('')]));
async function push() { if (sent === null || !S) return; const t = mine(), j = JSON.stringify(t); if (j === sent) return; const old = sent; sent = j; try { await setDoc(doc(db, 'busy', me.uid), { t }); } catch { sent = old; } }

/* ---------- 好友 ---------- */
const other = l => l.u.find(x => x !== me.uid);
function watch() {
  const ok = new Set(links.filter(l => l.ok && !l.p).map(other));
  for (const id in subs) if (!ok.has(id)) { subs[id](); delete subs[id]; delete busy[id]; pick.delete(id); }
  for (const id of ok) if (!subs[id]) { pick.add(id); subs[id] = onSnapshot(doc(db, 'busy', id), s => { busy[id] = s.data()?.t || {}; paint(); }, () => { busy[id] = {}; paint(); }); }
}
$('find').onsubmit = async e => {
  e.preventDefault(); const n = $('f-user').value.trim().toLowerCase().replace(/^@/, '');
  if (!NAME.test(n)) return tell('m-soc', '請輸入完整的使用者名稱。'); if (n === prof.name) return tell('m-soc', '這是你自己。');
  tell('m-soc', '尋找中…');
  try {
    const s = await getDoc(doc(db, 'names', n)); if (!s.exists()) return tell('m-soc', `找不到「${n}」。名稱要完全一樣才找得到。`);
    const id = s.data().uid, has = links.find(l => other(l) === id);
    if (has?.ok) return tell('m-soc', `你和 ${n} 已經是好友了。`);
    if (has) { if (has.from === me.uid) return tell('m-soc', `邀請已經送出，等 ${n} 接受。`); await updateDoc(doc(db, 'friends', has.id), { ok: true }); }
    else { const u = [me.uid, id].sort(); await setDoc(doc(db, 'friends', u.join('_')), { u, from: me.uid, ok: false, n: { [me.uid]: prof.name, [id]: n } }); }
    $('f-user').value = ''; tell('m-soc', has ? `已和 ${n} 成為好友。` : `邀請已送給 ${n}，對方接受後就能比對空堂。`);
  } catch (x) { tell('m-soc', why(x)); }
};
$('people').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const l = links.find(x => x.id === b.dataset.id); if (!l) return;
  if (b.dataset.a === 'drop' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = l.ok ? '確定移除？' : '確定？'; return; }
  try { if (b.dataset.a === 'ok') await updateDoc(doc(db, 'friends', l.id), { ok: true }); else await deleteDoc(doc(db, 'friends', l.id)); } catch (x) { tell('m-soc', why(x)); }
};
$('people').onchange = e => { const id = e.target.dataset.p; if (id) { e.target.checked ? pick.add(id) : pick.delete(id); paint(); } };
$('term').onchange = () => paint();
$('soc').onclick = () => { const on = document.body.classList.toggle('soc'); $('social').hidden = !on; $('soc').textContent = on ? '回到課表' : '好友與空堂'; if (on) paint(); else dispatchEvent(new Event('resize')); };

function paint() {
  const wait = links.filter(l => !l.ok && l.from !== me.uid).length; $('soc').dataset.n = wait || '';
  if ($('social').hidden || !YR.length) return;
  if ($('term').options.length !== YR.length) { const d = new Date(), m = d.getMonth(), cur = d.getFullYear() - 1911 - (m < 7 ? 1 : 0) + '-' + (m > 0 && m < 7 ? 2 : 1); $('term').innerHTML = YR.map(y => `<option ${y === cur ? 'selected' : ''}>${y}</option>`).join(''); }
  const fr = links.filter(l => l.ok), term = $('term').value;
  $('people').innerHTML = (links.length ? '' : '<li>還沒有好友。輸入對方的使用者名稱送出邀請。</li>') + links.map(l => {
    const id = other(l), nm = esc(l.n[id]), i = fr.indexOf(l);
    return `<li>${l.ok ? `<label><input type="checkbox" data-p="${esc(id)}" ${pick.has(id) ? 'checked' : ''}><i style="background:${HUE[(i + 1) % HUE.length]}"></i>${nm}</label>${busy[id] && !busy[id][term] ? '<small>這學期沒有課表</small>' : ''}` : `<span>${nm}</span><small>${l.from === me.uid ? '等對方接受' : '想加你好友'}</small>`}
    ${!l.ok && l.from !== me.uid ? `<button data-a="ok" data-id="${esc(l.id)}" class="pri">接受</button>` : ''}<button data-a="drop" data-id="${esc(l.id)}">${l.ok ? '移除' : l.from === me.uid ? '收回' : '拒絕'}</button></li>`;
  }).join('');
  const all = [{ n: '我', c: HUE[0], s: mine()[term] }, ...fr.map((l, i) => ({ id: other(l), n: l.n[other(l)], c: HUE[(i + 1) % HUE.length], s: busy[other(l)]?.[term] })).filter(x => pick.has(x.id))];
  const on = all.filter(x => x.s).map(x => ({ ...x, set: new Set(x.s.match(/../g)) })), no = all.filter(x => !x.s).map(x => x.n);
  const free = (d, p) => on.length > 0 && !on.some(x => x.set.has(D[d] + P[p]));
  $('cmp').innerHTML = `<div class="ch"></div>${[...DN].map(x => `<div class="ch">${x}</div>`).join('')}` + [...P].map((p, i) => `<div class="cp"><b>${p}</b>${TM[i]}</div>` + [...D].map((k, d) => {
    const b = on.filter(x => x.set.has(k + p)); return `<div class="cc${free(d, i) ? ' fr' : ''}" title="${b.length ? esc(b.map(x => x.n).join('、')) + ' 有課' : '都有空'}">${b.map(x => `<i style="background:${x.c}"></i>`).join('')}</div>`;
  }).join('')).join('');
  const end = i => { const [h, m] = TM[i].split(':').map(Number), t = h * 60 + m + 50; return String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  $('gaps').innerHTML = on.length ? [0, 1, 2, 3, 4].map(d => { const o = []; for (let i = 0; i < 10; i++) if (free(d, i)) { const l = o.at(-1); if (l && l[1] === i - 1) l[1] = i; else o.push([i, i]); } return `<li><b>週${DN[d]}</b>${o.length ? o.map(([a, z]) => `${TM[a]}–${end(z)}`).join('、') : '白天沒有共同空堂'}</li>`; }).join('') : '';
  tell('cap', on.length > 1 ? `${on.map(x => x.n).join('、')}在 ${term} 的共同空堂` : on.length ? `目前只有你在 ${term} 的空堂` : `${term} 沒有課表可以比對`);
  tell('nodata', no.length ? `${no.join('、')}在這學期沒有課表，沒有算進來。` : '');
}

/* ---------- 刪除帳號 ---------- */
$('kill').onclick = async () => {
  if ($('kill').dataset.sure !== '1') { $('kill').dataset.sure = '1'; $('kill').textContent = '再按一次就永久刪除'; return; }
  if (Date.now() - Date.parse(me.metadata.lastSignInTime) > 24e4) return tell('m-soc', '為了安全，請先登出再重新登入，然後在 4 分鐘內刪除。');
  tell('m-soc', '刪除中…');
  try {
    for (const l of links) await deleteDoc(doc(db, 'friends', l.id));
    for (const d of (await getDocs(collection(db, 'users', me.uid, 'sem'))).docs) await deleteDoc(d.ref);
    const b = writeBatch(db); b.delete(doc(db, 'busy', me.uid)); b.delete(doc(db, 'names', prof.name)); b.delete(doc(db, 'users', me.uid)); await b.commit();
    sent = null; await deleteUser(me);
  } catch (x) { tell('m-soc', why(x)); }
};
