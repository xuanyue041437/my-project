# 破墨

水墨風格的類肉鴿生存遊戲，手機打開就能玩：
https://xuanyue041437.github.io/my-project/pomo/

## 這個資料夾裡有什麼

- `index.html`、`pomo.*.js`、`img/`、`sw.js`、`manifest.webmanifest`：打包好的遊戲，網站讀的就是這些檔案，不要直接改。
- `source/`：原始碼。兵器與合招的數值在 `source/js/arsenal.js`，破墨在 `elements.js`，地圖在 `maps.js`，妖獸、首領、道具與書房在 `data.js`，典故在 `lore.js`。
- `fonts/`：只保留用到的字。改了遊戲裡的文字，沒收進來的字會改用手機內建的字型顯示。
- `icons/`、`thumb.jpg`：主畫面圖示與分享連結時的預覽圖。

## 修改之後重新打包

需要 Node.js 18 以上。

```
cd pomo/source
npm install
npm run build
```

打包結果會寫到上一層，把整個 `pomo` 資料夾提交上去，大約一分鐘後網站就會更新。

## 字型授權

Yuji Boku、LXGW WenKai TC、Noto Serif TC，皆為 SIL Open Font License 1.1，全文在 `fonts/OFL.txt`。

## 典故的出處

遊戲裡引用的原文出自《山海經》、《封神演義》、《西遊記》、歷代正史與筆記，都是公有領域的古籍，每一則旁邊都標了書名。
