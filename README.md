# 奮進 FENJIN

> 刺青 · 素描 · 運動 —— 三模式整合工具箱

以 [`30ta2/ap/apple.html`](https://30ta2.github.io/ap/apple.html) 的源代碼為基礎重製的
行動端網頁 App，保留原本的框架邏輯與資料模型，重新設計視覺層。

## 特色

- **三模式切換器**：右上角以 pill 形 UI 提供「刺青 / 素描 / 運動」切換，
  切換後主標籤列與底部導航同步換名。
- **各模式資料獨立**：三種模式各自擁有獨立的分類與項目資料（localStorage 分鍵儲存）。
- **應用工具區**：整合原有 apple.html 的工具清單，以大圓角卡片呈現。
- **底部抽屜**：工具以全螢幕 Bottom Sheet + iframe 開啟，支援下拉手勢關閉。
- **雲端同步（Supabase）**：登入後可將三種模式的分類與項目同步到雲端，跨裝置使用。
- **帳號系統**：Email + 密碼登入，**免郵箱驗證、免機器人驗證**。
- **私用白名單**：只有 `assets/config.js` 中 `access.allowedEmails` 列出的信箱能註冊／登入。
- **PWA**：可加入主畫面，支援獨立啟動模式。

## 資料流

```
使用者操作
    ↓
localStorage（本地，永遠先讀）  ←→  assets/sync.js  →  Supabase Auth + Postgres
    ↓                                    （登入後自動 push / pull）
renderIntegrate / renderTattooCategories
```

- 讀取永遠先讀 localStorage，未登入／離線也能完整使用。
- 登入後：`syncPull()` 拉雲端資料合併回本地 → 每次 `saveAllData()` 觸發 1.2 秒防抖 `syncPush()`。
- 合併策略：同分類以雲端為基準、補齊本地獨有分類與項目，本地資料不會被莫名清空。

## 技術

| 項目 | 說明 |
| --- | --- |
| 前端 | 原生 HTML / CSS / JS（單一 `index.html` + `assets/`） |
| 儲存 | localStorage（主） + Supabase Postgres（選配同步） |
| 後端 | Supabase Auth（email/password）+ REST + RLS |
| 部署 | GitHub Pages |

## 檔案結構

```
nb/
├── index.html              # 主應用（單檔，含 CSS 與 JS）
├── manifest.webmanifest    # PWA manifest
├── assets/
│   ├── config.js           # Supabase URL / publishable key / 品牌設定
│   ├── sync.js             # Supabase 同步模組（不依賴 SDK）
│   ├── logo-1024.png       # 品牌 Logo 原始檔
│   ├── icon-512.png
│   ├── icon-192.png
│   └── apple-touch-icon.png
└── sql/
    └── 001_fenjin_app_data.sql   # 雲端同步資料表 + RLS
```

## 本機預覽

```bash
python3 -m http.server 8899
# 開啟 http://localhost:8899/
```

> 需透過 HTTP 伺服器開啟（不要用 `file://`），否則 localStorage 與 fetch 會受限。

## 部署到 GitHub Pages

```bash
git init -b main
git add .
git commit -m "feat: 奮進 FENJIN v1"
git remote add origin https://github.com/bbailan/nb.git
git push -u origin main

# 啟用 Pages
gh api -X POST repos/bbailan/nb/pages \
  -f source[branch]=main -f source[path]=/ --jq '.html_url'
```

## 部署 Supabase

```bash
export SUPABASE_ACCESS_TOKEN=<你的 Personal Access Token>

# 套用資料表
curl -X POST "https://api.supabase.com/v1/projects/<PROJECT_REF>/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"query\": $(jq -Rs . < sql/001_fenjin_app_data.sql)}"
```

建立使用者後即可在 App 內登入同步。

### 關閉郵箱驗證（私用必做）

```bash
curl -X PATCH "https://api.supabase.com/v1/projects/<PROJECT_REF>/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
        "mailer_autoconfirm": true,
        "site_url": "https://bbailan.github.io/nb/",
        "uri_allow_list": "https://bbailan.github.io/nb/"
      }'
```

`mailer_autoconfirm: true` = 註冊後自動確認、不寄驗證信。
Supabase Auth 本身不需要 Turnstile／reCAPTCHA，驗證碼是本專案自行加上的，此專案未啟用。

### 帳號白名單

在 `assets/config.js`：

```js
access: {
  allowedEmails: ['sowei@qq.com'],  // 只有這些信箱能註冊／登入
  allowSignUp: true                 // false = 只能登入既有帳號
}
```

### 重設既有帳號密碼

```bash
curl -X POST "https://api.supabase.com/v1/projects/<PROJECT_REF>/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"query\": \"update auth.users set encrypted_password = crypt('新密碼', gen_salt('bf')) where email = 'sowei@qq.com';\"}"
```

## 品牌

- 名稱：**奮進**（FENJIN）
- 意涵：積極向上、奮力前行
- Logo：上升箭頭 × 山峰，深藍紫 → 青藍漸層
- 主色：`#4c5bd4`（靛藍）／`#8b5cf6`（紫）／`#22d3ee`（青）

## 版權

框架邏輯源自 `30ta2/ap` 專案，視覺層與品牌為 FENJIN 重新設計。
