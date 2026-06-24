# Daily 習慣追蹤器 — 部署指南

這份程式碼已經幫你接好 `localStorage`，關掉瀏覽器、重新整理、甚至重開手機都不會掉資料。
跟著下面步驟，大概 15–20 分鐘就能在手機上裝成一個「假裝是原生 App」的東西。

---

## 前置需求

確認你的電腦已經安裝：

```bash
node --version   # 建議 v18 以上
npm --version
```

如果還沒有 Node.js，先到 https://nodejs.org 下載安裝（選 LTS 版本即可）。

---

## 第一步：把專案資料夾放到電腦上

把這整個 `habit-tracker-app` 資料夾複製到你電腦的任何位置，例如桌面。
資料夾裡應該有：

```
habit-tracker-app/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx
    ├── App.jsx        ← 主要程式碼都在這
    └── index.css
```

---

## 第二步：安裝套件

打開終端機（Terminal / 命令提示字元），切換到資料夾裡：

```bash
cd habit-tracker-app
npm install
```

這會自動安裝 React、lucide-react（圖示）、recharts（圖表）等套件，大概 1–2 分鐘。

---

## 第三步：本機測試

```bash
npm run dev
```

終端機會顯示一個網址，通常是：

```
http://localhost:5173
```

用瀏覽器打開，確認所有功能都正常（新增習慣、打勾、深色模式、統計頁……）。
打勾幾個習慣，重新整理頁面，確認資料還在——這就代表 localStorage 生效了。

按 `Ctrl + C` 可以停止本機伺服器。

---

## 第四步：部署到 Vercel（免費）

### 方法 A：用 Vercel CLI（最快）

```bash
npm install -g vercel
vercel
```

跟著畫面指示：
1. 第一次使用會要你登入（會開瀏覽器讓你用 GitHub / Google 帳號登入）
2. 一路按 Enter 用預設選項即可（Vercel 會自動偵測這是 Vite 專案）
3. 跑完之後會給你一個網址，例如：
   ```
   https://habit-tracker-xxxx.vercel.app
   ```

之後只要改了程式碼，重新執行一次 `vercel --prod` 就能更新正式版網址。

### 方法 B：用 GitHub + Vercel 網站（適合之後想常常更新）

1. 把專案資料夾上傳成一個 GitHub repository
2. 到 https://vercel.com 用 GitHub 帳號登入
3. 點「Add New Project」→ 選你剛上傳的 repository
4. Framework Preset 選「Vite」（通常會自動偵測），其他保持預設
5. 按「Deploy」，等 1 分鐘左右就會拿到網址

---

## 第五步：在手機上「安裝」成 App

拿到 Vercel 給你的網址後：

**iPhone（Safari）**
1. 用 Safari 打開那個網址
2. 點下方的「分享」按鈕（方框+箭頭）
3. 選「加入主畫面」
4. 之後手機桌面就會出現一個圖示，點開來是全螢幕，沒有瀏覽器網址列，跟原生 App 幾乎一樣

**Android（Chrome）**
1. 用 Chrome 打開那個網址
2. 點右上角選單（⋮）
3. 選「加到主畫面」或「安裝應用程式」
4. 同樣會出現桌面圖示

---

## 常見問題

**Q: `npm install` 跑出一堆紅字錯誤**
把完整錯誤訊息複製給 Claude Code，請它幫你看是缺什麼套件或版本問題。

**Q: 部署後資料還是會消失**
檢查瀏覽器是否開了「隱私瀏覽模式」，這種模式通常會限制或清空 localStorage。也要確認沒有清除瀏覽器資料的習慣（清除快取/Cookies 時，localStorage 通常也會被清掉）。

**Q: 想要真正的「推播提醒」**
目前這個版本沒有真的推播通知功能（瀏覽器網頁要做到這件事需要額外設定 Service Worker + 通知權限，且 iOS Safari 支援度有限）。如果想做，可以之後另外請 Claude Code 幫你加裝 Web Push。

**Q: 想換顏色 / 文字 / 邏輯**
直接打開 `src/App.jsx`，或請 Claude Code 幫你改，改完存檔，`npm run dev` 馬上就能看到結果。

---

祝你習慣養成順利 🌱
