// 把 source/ 打包成可以直接放上網的版本，輸出到上一層資料夾
// 用法：在這個資料夾執行 npm install，再執行 npm run build
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SITE = 'https://xuanyue041437.github.io/my-project/pomo/'; // 搬到別的網址時改這裡（只影響分享時的預覽圖）
const NAME = '破墨', DESC = '水墨風格的類肉鴿生存遊戲。六張《山海經》地圖、三十隻首領、三十六件兵器、二十六套會互相融合的合招、四十三對雙合，手機打開就能玩。';
const SRC = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(SRC, '..');
const hash = b => createHash('sha256').update(b).digest('hex').slice(0, 10), read = f => fs.readFileSync(path.join(OUT, f)), put = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('index.html 裡找不到（或不只一個）：' + a); return s.replace(a, () => b); };

// 1. 程式：全部合成一個檔，檔名帶指紋，改版後不會讀到舊的
const js = (await build({ entryPoints: [path.join(SRC, 'js/main.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome95', 'firefox100'], charset: 'utf8', legalComments: 'none', write: false })).outputFiles[0].contents, app = `pomo.${hash(js)}.js`;
// 上一版先留著：剛改版的幾分鐘裡，有人手上的首頁還是舊的
const old = fs.readdirSync(OUT).filter(f => /^pomo\.[0-9a-f]{10}\.js$/.test(f) && f !== app).sort((a, b) => fs.statSync(path.join(OUT, b)).mtimeMs - fs.statSync(path.join(OUT, a)).mtimeMs); for (const f of old.slice(1)) fs.unlinkSync(path.join(OUT, f));
put(app, js);
fs.mkdirSync(path.join(OUT, 'img'), { recursive: true }); const pics = fs.readdirSync(path.join(SRC, 'img')).filter(f => f.endsWith('.jpg')); for (const f of pics) fs.copyFileSync(path.join(SRC, 'img', f), path.join(OUT, 'img', f));

// 2. 首頁
const font = n => `fonts/${n}.woff2?v=${hash(read(`fonts/${n}.woff2`))}`;
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8').replace(/fonts\/(boku|kai|num)\.woff2/g, (_, n) => font(n));
html = swap(html, '<html lang="zh-Hant-TW">', '<html lang="zh-Hant-TW" data-web>');
html = html.replace(/<link rel="artifact-thumbnail"[^>]*>\n/, '').replace(/<meta name="claude:search"[^>]*>/, () => `<meta name="description" content="${DESC}">
<link rel="canonical" href="${SITE}">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_TW">
<meta property="og:title" content="${NAME}">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}thumb.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="48x48" href="icons/favicon-48.png">
<link rel="apple-touch-icon" href="icons/apple-180.png">
<meta name="apple-mobile-web-app-title" content="${NAME}">`);
html = swap(html, '<script type="module" src="js/main.js"></script>', `<noscript><p style="position:fixed;inset:0;z-index:30;margin:0;display:grid;place-items:center;background:#f0e9d9">請先開啟瀏覽器的 JavaScript，才能玩《${NAME}》。</p></noscript>
<script type="module" src="${app}" onerror="document.querySelector('#boot span').textContent='沒有載入成功，請重新整理'"></script>
<script>if('serviceWorker'in navigator&&isSecureContext)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script>`);
put('index.html', html);

// 3. 加到主畫面用的資料
put('manifest.webmanifest', JSON.stringify({ name: NAME, short_name: NAME, description: DESC, lang: 'zh-Hant-TW', start_url: './', scope: './', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], background_color: '#f0e9d9', theme_color: '#ece5d5', categories: ['games'], icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2) + '\n');

// 4. 離線也能玩：首頁先問網路，問不到才用存起來的；其他檔案檔名或網址都帶指紋，直接用存起來的
const files = ['./', app, font('boku'), font('kai'), font('num'), 'manifest.webmanifest', 'icons/icon-192.png', ...pics.map(f => 'img/' + f)], ver = hash(html + js + pics.map(f => hash(read('img/' + f))).join());
put('sw.js', `const V='pomo-${ver}',FILES=${JSON.stringify(files)},HOME=new URL('./',self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('pomo-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const home=async r=>{const saved=()=>caches.match(HOME);try{const net=fetch(r.url,{cache:'no-cache'}).then(q=>{if(q.ok){const c=q.clone();caches.open(V).then(k=>k.put(HOME,c));}return q;});net.catch(()=>{});const slow=new Promise(z=>setTimeout(z,4000)).then(saved).then(q=>q||net);return await Promise.race([net,slow]);}catch{return await saved()||Response.error();}};
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(HOME))return;const u=r.url.split('#')[0];if(r.mode==='navigate'){if(u.split('?')[0]===HOME||u.split('?')[0]===HOME+'index.html')e.respondWith(home(r));return;}if(FILES.some(f=>new URL(f,HOME).href===u))e.respondWith(caches.match(u).then(q=>q||fetch(r)));});
`);
console.log(app, (js.length / 1024).toFixed(0) + ' KB', '版本', ver);
