# 奮進 FENJIN

> 刺青 · 素描 · 運動 · 作戰室 —— 獨立 Web App 工具箱

以 [`30ta2/ap/apple.html`](https://30ta2.github.io/ap/apple.html) 的源代碼為基礎重製的
行動端網頁 App，保留原本的框架邏輯與資料模型，重新設計視覺層。

## 特色

- **獨立 Web App 架構**：刺青 / 素描 / 運動 / 作戰室 各自是**獨立的 Web App**，
  有自己的分類、自己的工具、自己的儲存鍵，**不與底部導航連動**。
  從左上角「奮進」點擊 → 底部抽屜 → 選擇要進入的 App。
- **奮進 App 抽屜**：點擊標題「奮進」開啟底部抽屜，內含所有 Web App 清單，
  之後新增 App 只需在 `DEFAULT_APP_LIST` 加一筆。
- **兩種 App 類型**：
  - `type: 'builtin'` —— 內建 App（刺青/素描/運動），由母體渲染內容。
  - `type: 'page'` —— 頁面型 App（作戰室），自帶完整介面，以 iframe 嵌入。
- **作戰室 App**（`apps/war-room/`）：由 SwiftUI 版本轉換的 Web App，
  含每日作戰、專注模式計時、軍規、目標、戰報四大模組，
  資料同樣納入整體雲端同步。
- **各 App 資料獨立**：每個 App 擁有獨立的分類、項目與工具清單（localStorage 分鍵儲存）。
- **應用工具區**：每個 App 內可自行新增工具，工具以全螢幕 Bottom Sheet + iframe 開啟。
- **搜尋圖示**：搜尋欄預設收起，點擊搜尋圖示才展開（圖示位於登入鈕旁）。
- **雲端同步（Supabase）**：登入後所有 App 的資料一併同步，跨裝置使用。
- **快速登入**：登入抽屜提供固定帳號一鍵登入。
- **私用白名單**：只有 `assets/config.js` 中 `access.allowedEmails` 列出的信箱能註冊／登入。
- **PWA**：可加入主畫面，支援獨立啟動模式。

## 介面結構

```
┌──────────────────────────────────────┐
│ 奮進 FENJIN          🔍  登入        │  ← 標題點擊開 App 抽屜
├──────────────────────────────────────┤
│ [搜尋欄 — 點擊 🔍 才展開]              │
├──────────────────────────────────────┤
│ 能量   紀錄                           │  ← 主標籤
├──────────────────────────────────────┤
│                                       │
│              內容區                    │
│                                       │
├──────────────────────────────────────┤
│           ⚡能量   📝紀錄              │  ← 底部導航（不含刺青/素描/運動/作戰室）
└──────────────────────────────────────┘

進入獨立 App 後（底部導航自動隱藏）：
┌──────────────────────────────────────┐
│ ‹  刺青                          🔍   │  ← 返回鍵 / 該 App 的搜尋
├──────────────────────────────────────┤
│ 計數器   統計                         │  ← 該 App 自己的分類
├──────────────────────────────────────┤
│              該 App 的內容             │
│ 應用工具 (N)                          │  ← 該 App 自己的工具
└──────────────────────────────────────┘

頁面型 App（作戰室）以 iframe 嵌入，保留自己的完整介面：
┌──────────────────────────────────────┐
│ ‹  作戰室                        🔍   │  ← 母體的返回鍵與標題
├──────────────────────────────────────┤
│  ┌────────────────────────────────┐  │
│  │  作戰室 iframe（自帶底部導航）   │  │
│  └────────────────────────────────┘  │
└──────────────────────────────────────┘
```

## 資料流

```
使用者操作
    ↓
localStorage（本地，永遠先讀）  ←→  assets/sync.js  →  Supabase Auth + Postgres
    ↓                                    （登入後自動 push / pull）
renderAppView / renderEnergyCategories / renderAppsList
```

- 讀取永遠先讀 localStorage，未登入／離線也能完整使用。
- 登入後：`syncPull()` 拉雲端資料合併回本地 → 每次 `saveAllData()` 觸發 1.2 秒防抖 `syncPush()`。
- 合併策略：同分類以雲端為基準、補齊本地獨有分類與項目，本地資料不會被莫名清空。

### 頁面型 App 的同步橋接

頁面型 App（作戰室）以 iframe 嵌入，透過 `postMessage` 與母體溝通：

```
iframe (作戰室)                      母體 (FENJIN)
  ├─ 狀態變更 → postMessage ───────→  mergePageAppState()
  │                                   → 寫回 localStorage
  │                                   → 觸發 syncPush()
  ├─ ready / request-state ←───────  送出雲端狀態
  │                                   → mergePageAppState()
  └─ set-state ←──────────────────  套用雲端狀態並重繪
```

- 打卡紀錄（`completedDays`）、軍規完成紀錄（`ruleLog`）、復盤（`reviews`）
  合併時**取聯集**，避免同步後紀錄被清空。
- 合併函式：`mergePageAppState()`。

## 儲存鍵對照

| 鍵 | 內容 |
| --- | --- |
| `integrateTool_toolsList` | 通用工具清單 |
| `integrateTool_tattooCategories` | 刺青 App 的分類與項目 |
| `fenjin_sketchCategories` | 素描 App 的分類與項目 |
| `fenjin_sportCategories` | 運動 App 的分類與項目 |
| `fenjin_tattoo_tools` | 刺青 App 的工具清單 |
| `fenjin_sketch_tools` | 素描 App 的工具清單 |
| `fenjin_sport_tools` | 運動 App 的工具清單 |
| `integrateTool_energyCategories` | 能量分類 |
| `fenjin_appsList` | 奮進 App 清單（抽屜內容） |
| `fenjin_war_room_v1` | 作戰室的時間塊、目標、軍規、復盤 |

## 技術

| 項目 | 說明 |
| --- | --- |
| 前端 | 原生 HTML / CSS / JS（單一 `index.html` + `assets/` + `apps/`） |
| 儲存 | localStorage（主） + Supabase Postgres（選配同步） |
| 後端 | Supabase Auth（email/password）+ REST + RLS |
| 部署 | GitHub Pages |

## 檔案結構

```
nb/
├── index.html              # 主應用（單檔，含 CSS 與 JS）
├── manifest.webmanifest    # PWA manifest
├── assets/
│   ├── config.js           # Supabase URL / publishable key / 品牌設定 / 固定帳號
│   ├── sync.js             # Supabase 同步模組（不依賴 SDK）
│   ├── logo-1024.png       # 品牌 Logo 原始檔
│   ├── icon-512.png
│   ├── icon-192.png
│   └── apple-touch-icon.png
├── apps/
│   └── war-room/
│       └── index.html      # 作戰室（頁面型獨立 Web App，繁體中文）
└── sql/
    └── 001_fenjin_app_data.sql   # 雲端同步資料表 + RLS
```

## 新增一個頁面型 Web App

1. 在 `apps/<你的app>/index.html` 建立自帶完整介面的頁面。
2. 於 `DEFAULT_APP_LIST` 加一筆：

```js
{
  id: 'app_myapp',
  type: 'page',
  name: '我的 App',
  desc: '一句話說明',
  icon: '🎯',
  color: '#6d7cf5',
  path: 'apps/myapp/index.html',   // 相對於 index.html 的路徑
  storageKey: 'fenjin_myapp_v1'    // 該 App 的 localStorage 鍵
}
```

3. 完成。母體會自動：嵌入 iframe、提供返回鍵、把該鍵的資料納入雲端同步。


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

### 帳號白名單與固定帳號

在 `assets/config.js`：

```js
access: {
  allowedEmails: ['sowei@qq.com'],  // 只有這些信箱能註冊／登入
  allowSignUp: true,                 // false = 只能登入既有帳號
  quickAccounts: [                   // 登入抽屜的「快速登入」清單
    { email: 'sowei@qq.com', password: 'qq123123', label: '主帳號' }
  ]
}
```

> ⚠️ `quickAccounts` 內的密碼會隨前端程式碼一起公開到 GitHub Pages。
> 這只適合「單人私用」的快速登入；若要多人共用，請改用每個人各自的帳號密碼手動輸入，
> 或改接 Supabase 的 OTP／Magic Link（密碼不落地）。

### 重設既有帳號密碼

```bash
# 用 Admin API（需 service_role key）
curl -X PUT "https://<PROJECT_REF>.supabase.co/auth/v1/admin/users/<USER_UUID>" \
  -H "apikey: <SERVICE_ROLE_KEY>" \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"password": "新密碼", "email_confirm": true}'
```

或用 SQL（需要 Dashboard 的 SQL 權限）：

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
