/* =========================================================
   FENJIN · Supabase 雲端同步模組
   檔案：assets/sync.js
   ---------------------------------------------------------
   設計原則：
     1. 不破壞原有 localStorage 框架 —— localStorage 永遠是
        本地的主資料來源，讀取永遠先讀本地。
     2. 雲端同步是「疊加層」：登入後把本地資料推上去，
        並在啟動時把雲端資料拉回來合併（以 updated_at 較新者為準）。
     3. 未登入 / 網路失敗 / 設定未填 → 靜默降級為純本機模式，
        絕不讓核心功能壞掉。
   ========================================================= */

(function (global) {
  'use strict';

  var CFG = global.FENJIN_CONFIG || {};
  var sbCfg = CFG.supabase || {};
  var syncCfg = CFG.sync || {};
  var accessCfg = CFG.access || {};

  function normalizeEmail(e) {
    return String(e || '').trim().toLowerCase();
  }

  /* 是否允許此 Email 使用（私用白名單） */
  function isEmailAllowed(email) {
    var list = accessCfg.allowedEmails;
    if (!list || !list.length) return true;      // 未設定 = 不限制
    var e = normalizeEmail(email);
    for (var i = 0; i < list.length; i++) {
      if (normalizeEmail(list[i]) === e) return true;
    }
    return false;
  }

  function canSignUp() {
    return accessCfg.allowSignUp !== false;
  }

  var SUPABASE_URL = sbCfg.url || '';
  var SUPABASE_KEY = sbCfg.publishableKey || '';
  var TABLE = syncCfg.table || 'fenjin_app_data';

  var client = null;
  var session = null;
  var ready = false;
  var listeners = [];

  function emit(type, payload) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](type, payload); } catch (e) { /* ignore */ }
    }
  }

  function log(...args) {
    if (global.console && console.debug) console.debug('[fenjin.sync]', ...args);
  }

  /* ---------- Supabase REST 客戶端（不依賴 SDK）---------- */
  function initClient() {
    if (ready) return client;
    ready = true;

    if (!SUPABASE_URL || !SUPABASE_KEY) {
      log('未設定 Supabase，進入純本機模式');
      return null;
    }

    client = {
      url: SUPABASE_URL,
      key: SUPABASE_KEY,
      headers: function (extra) {
        var h = {
          'apikey': SUPABASE_KEY,
          'Authorization': 'Bearer ' + (session ? session.access_token : SUPABASE_KEY),
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        };
        if (extra) {
          for (var k in extra) h[k] = extra[k];
        }
        return h;
      }
    };
    return client;
  }

  function req(path, options) {
    var c = initClient();
    if (!c) return Promise.reject(new Error('supabase-not-configured'));

    var opts = options || {};
    var url = c.url + '/rest/v1/' + path;

    return fetch(url, {
      method: opts.method || 'GET',
      headers: c.headers(opts.headers),
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error('HTTP ' + res.status + ' · ' + t.slice(0, 200));
        });
      }
      if (res.status === 204) return null;
      return res.json();
    });
  }

  /* ---------- 認證 ---------- */
  function loadSession() {
    try {
      var raw = global.localStorage.getItem('fenjin_session');
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (s && s.access_token && s.expires_at && s.expires_at > Date.now() / 1000) {
        session = s;
        return s;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function saveSession(s) {
    session = s;
    try {
      if (s) global.localStorage.setItem('fenjin_session', JSON.stringify(s));
      else global.localStorage.removeItem('fenjin_session');
    } catch (e) { /* ignore */ }
  }

  function clearSession() {
    saveSession(null);
    emit('signed-out');
  }

  /**
   * 登入：email + password
   * 回傳 { ok: true, user } 或 { ok: false, error }
   */
  function signIn(email, password) {
    var c = initClient();
    if (!c) return Promise.resolve({ ok: false, error: 'Supabase 未設定' });

    if (!isEmailAllowed(email)) {
      return Promise.resolve({ ok: false, error: '此帳號未獲授權使用' });
    }

    return fetch(c.url + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) {
          return { ok: false, error: data.msg || data.error_description || data.error || '登入失敗' };
        }
        var s = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: data.expires_at || (Date.now() / 1000 + (data.expires_in || 3600)),
          user: data.user ? { id: data.user.id, email: data.user.email } : null
        };
        saveSession(s);
        emit('signed-in', s.user);
        return { ok: true, user: s.user };
      });
    }).catch(function (e) {
      return { ok: false, error: e.message };
    });
  }

  function signUp(email, password) {
    var c = initClient();
    if (!c) return Promise.resolve({ ok: false, error: 'Supabase 未設定' });

    if (!canSignUp()) {
      return Promise.resolve({ ok: false, error: '目前未開放註冊' });
    }
    if (!isEmailAllowed(email)) {
      return Promise.resolve({ ok: false, error: '此 Email 未獲授權註冊' });
    }

    return fetch(c.url + '/auth/v1/signup', {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) {
          return { ok: false, error: data.msg || data.error_description || data.error || '註冊失敗' };
        }
        return { ok: true, user: data.user ? { id: data.user.id, email: data.user.email } : null };
      });
    }).catch(function (e) {
      return { ok: false, error: e.message };
    });
  }

  function isSignedIn() {
    if (!session) loadSession();
    return !!(session && session.access_token);
  }

  function currentUser() {
    if (!session) loadSession();
    return session ? session.user : null;
  }

  /* ---------- 資料同步 ---------- */

  /**
   * 拉取雲端資料
   * 回傳 { ok, data } —— data 為 { key, payload, updated_at } 或 null
   */
  function pull(userId) {
    if (!isSignedIn()) return Promise.resolve({ ok: false, error: 'not-signed-in' });
    var uid = userId || (currentUser() || {}).id;
    if (!uid) return Promise.resolve({ ok: false, error: 'no-user' });

    return req(
      TABLE + '?user_id=eq.' + encodeURIComponent(uid) + '&order=updated_at.desc&limit=1',
      { method: 'GET' }
    ).then(function (rows) {
      if (!rows || !rows.length) return { ok: true, data: null };
      return { ok: true, data: rows[0] };
    }).catch(function (e) {
      return { ok: false, error: e.message };
    });
  }

  /**
   * 推送到雲端（upsert）
   * payload 為任意 JSON 物件
   */
  function push(payload, userId) {
    if (!isSignedIn()) return Promise.resolve({ ok: false, error: 'not-signed-in' });
    var uid = userId || (currentUser() || {}).id;
    if (!uid) return Promise.resolve({ ok: false, error: 'no-user' });

    // 以 (user_id, key) 為衝突目標做 upsert：
    // 必須在 URL 指定 on_conflict，否則 PostgREST 會回 409。
    return req(TABLE + '?on_conflict=user_id,key', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
      body: {
        user_id: uid,
        key: 'fenjin_state',
        payload: payload,
        updated_at: new Date().toISOString()
      }
    }).then(function (rows) {
      return { ok: true, data: rows && rows.length ? rows[0] : null };
    }).catch(function (e) {
      return { ok: false, error: e.message };
    });
  }

  /* ---------- 對外 API ---------- */
  global.FenjinSync = {
    isConfigured: function () { return !!(SUPABASE_URL && SUPABASE_KEY); },
    isEmailAllowed: isEmailAllowed,
    canSignUp: canSignUp,
    isSignedIn: isSignedIn,
    currentUser: currentUser,
    signIn: signIn,
    signUp: signUp,
    signOut: clearSession,
    pull: pull,
    push: push,
    on: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    TABLE: TABLE
  };

  // 啟動時恢復 session
  loadSession();
})(window);
