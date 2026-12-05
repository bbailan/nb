/* =========================================================
   FENJIN · 前端設定檔
   檔案：assets/config.js
   ---------------------------------------------------------
   ⚠️ 這個檔案是「公開的」，會被推到 GitHub Pages。
      裡面只能放「設計上就該公開」的東西：
        - Supabase Project URL
        - Supabase publishable key（sb_publishable_...）
      絕對不可以放 service_role key / 密碼 / JWT secret。
   ========================================================= */

window.FENJIN_CONFIG = {
  supabase: {
    // 留空字串 = 自動降級為「純本機模式」（localStorage）
    url: 'https://uvrtwknwoodgvywvztgv.supabase.co',
    publishableKey: 'sb_publishable_vCdG6cedocRh4qxHr01UfQ_wBX_CuAl'
  },

  /* ---------- 同步設定 ---------- */
  sync: {
    enabled: true,          // 是否啟用雲端同步
    table: 'fenjin_app_data', // 雲端資料表名稱
    anonKeyLabel: 'publishable'
  },

  /* ---------- 存取控制 ---------- */
  access: {
    // 只允許這些 Email 註冊 / 登入（私用）
    // 留空陣列 = 不限制（公開）
    // 比對方式：完整 Email，不分大小寫
    allowedEmails: [
      'sowei@qq.com'
    ],

    // 是否允許在 App 內自行註冊新帳號
    // false = 只能登入既有帳號（由 Supabase Dashboard 建立）
    allowSignUp: true,

    // 固定帳號（快速登入用）
    // 點「快速登入」即可一鍵登入，不需輸入
    quickAccounts: [
      {
        email: 'sowei@qq.com',
        password: 'qq123123',
        label: '主帳號'
      }
    ]
  },

  /* ---------- 品牌 ---------- */
  brand: {
    name: '奮進',
    nameEn: 'FENJIN',
    mark: '奮',
    themeColor: '#0b1020',
    bgColor: '#070b18'
  }
};
