/**
 * LIN HOME 分享平台 — 連線設定檔（支援 本機 Node.js / Google Apps Script / GitHub Pages 靜態展示）
 *
 * 【Google 雲端資料庫模式】：
 *   將部署好的 Google Apps Script 網頁應用程式網址貼入下方，存檔推上 GitHub 後，
 *   全站立即切換為「Google 試算表 + Google 雲端硬碟」完整讀寫與上傳模式！
 *   範例：window.LIN_HOME_GAS_URL = 'https://script.google.com/macros/s/AKfycbxxxx/exec';
 */
window.LIN_HOME_GAS_URL = 'https://script.google.com/macros/s/AKfycbx7Be4xRXlCVQwALHBZsPJwceBmOrAIyuppDk57b-frm9y5Jy1Q2fXCRiU6GZSqRWXu/exec';

(function () {
  const GAS_URL = (window.LIN_HOME_GAS_URL || '').trim();
  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '';

  const origFetch = window.fetch.bind(window);

  function fakeJsonResponse(data, status = 200) {
    const httpStatus = data && data.status ? data.status : data && data.error ? 400 : status;
    return new Response(JSON.stringify(data), {
      status: httpStatus,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  // ==================== MODE 1: LOCAL NODE.JS SERVER ====================
  if (!GAS_URL && isLocal) {
    return; // 直接使用本機 /api/*
  }

  // ==================== MODE 2: GITHUB PAGES STATIC PREVIEW (NO GAS URL YET) ====================
  if (!GAS_URL && !isLocal) {
    let seedPromise = null;
    function loadSeed() {
      if (!seedPromise) {
        seedPromise = origFetch('./static-seed.json').then((r) => r.json());
      }
      return seedPromise;
    }

    window.fetch = async function (input, init = {}) {
      const urlStr = typeof input === 'string' ? input : input.url;
      if (!urlStr || !urlStr.startsWith('/api/')) return origFetch(input, init);

      const method = (init.method || 'GET').toUpperCase();
      const p = new URL(urlStr, window.location.origin).pathname;
      const seed = await loadSeed();

      if (p === '/api/overview' && method === 'GET') {
        return fakeJsonResponse({
          counts: {
            photoPrompts: seed.prompts.length,
            photoCategories: seed.categories.length,
            skills: seed.skills.length,
            education: seed.education.length,
            other: seed.other.length,
          },
          admin: { authenticated: false, username: null },
        });
      }
      if (p === '/api/prompts' && method === 'GET') {
        return fakeJsonResponse({ categories: seed.categories, prompts: seed.prompts });
      }
      if (p === '/api/skills' && method === 'GET') {
        window.__LIN_HOME_SKILL_ZIPS = {};
        seed.skills.forEach((s) => {
          if (s.zipPath) window.__LIN_HOME_SKILL_ZIPS[s.id] = s.zipPath;
        });
        return fakeJsonResponse({ skills: seed.skills });
      }
      let m;
      if ((m = p.match(/^\/api\/hub\/(education|other)$/)) && method === 'GET') {
        return fakeJsonResponse({ items: seed[m[1]] || [] });
      }
      if (p === '/api/admin/me' && method === 'GET') {
        return fakeJsonResponse({ authenticated: false, username: null });
      }
      if (p.endsWith('/copy') && method === 'POST') {
        return fakeJsonResponse({ ok: true, copies: 1 });
      }
      return fakeJsonResponse(
        {
          error:
            '目前為 GitHub Pages 靜態展示模式。請依 GOOGLE_DEPLOY_GUIDE.md 在 public/api-config.js 填入 Google Apps Script 網址，即可啟用線上新增、上傳與管理者後台！',
          status: 400,
        },
        400
      );
    };

    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="/api/skills/"][href$="/download"]');
      if (!a || !window.__LIN_HOME_SKILL_ZIPS) return;
      const m = a.getAttribute('href').match(/^\/api\/skills\/([^/]+)\/download$/);
      if (m && window.__LIN_HOME_SKILL_ZIPS[decodeURIComponent(m[1])]) {
        e.preventDefault();
        window.open(window.__LIN_HOME_SKILL_ZIPS[decodeURIComponent(m[1])], '_blank', 'noopener');
      }
    });
    return;
  }

  // ==================== MODE 3: GOOGLE SHEETS + GOOGLE DRIVE (APPS SCRIPT) ====================
  const TOKEN_KEY = 'lin_home_gas_admin_token';
  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  }
  function setToken(t) {
    try {
      if (t) sessionStorage.setItem(TOKEN_KEY, t);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  async function gasGet(params) {
    const u = new URL(GAS_URL);
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    const token = getToken();
    if (token) u.searchParams.set('token', token);
    const res = await origFetch(u.toString(), { method: 'GET' });
    return res.json();
  }

  async function gasPost(payload) {
    const body = { ...payload, token: getToken() };
    const res = await origFetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
    return res.json();
  }

  window.fetch = async function (input, init = {}) {
    const urlStr = typeof input === 'string' ? input : input.url;
    if (!urlStr || !urlStr.startsWith('/api/')) return origFetch(input, init);

    const method = (init.method || 'GET').toUpperCase();
    const p = new URL(urlStr, window.location.origin).pathname;
    let bodyObj = {};
    if (init.body && typeof init.body === 'string') {
      try { bodyObj = JSON.parse(init.body); } catch {}
    }

    if (p === '/api/overview' && method === 'GET') return fakeJsonResponse(await gasGet({ action: 'overview' }));
    if (p === '/api/prompts' && method === 'GET') return fakeJsonResponse(await gasGet({ action: 'prompts' }));
    if (p === '/api/prompts' && method === 'POST') return fakeJsonResponse(await gasPost({ action: 'prompt_create', ...bodyObj }), 201);
    let m;
    if ((m = p.match(/^\/api\/prompts\/([^/]+)\/copy$/)) && method === 'POST') return fakeJsonResponse(await gasPost({ action: 'prompt_copy', id: decodeURIComponent(m[1]) }));
    if ((m = p.match(/^\/api\/prompts\/([^/]+)$/)) && method === 'PUT') return fakeJsonResponse(await gasPost({ action: 'prompt_update', id: decodeURIComponent(m[1]), ...bodyObj }));
    if ((m = p.match(/^\/api\/prompts\/([^/]+)$/)) && method === 'DELETE') return fakeJsonResponse(await gasPost({ action: 'prompt_delete', id: decodeURIComponent(m[1]) }));
    if (p === '/api/categories' && method === 'POST') return fakeJsonResponse(await gasPost({ action: 'category_create', ...bodyObj }), 201);
    if ((m = p.match(/^\/api\/categories\/([^/]+)$/)) && method === 'DELETE') return fakeJsonResponse(await gasPost({ action: 'category_delete', id: decodeURIComponent(m[1]) }));
    if (p === '/api/skills' && method === 'GET') {
      const data = await gasGet({ action: 'skills' });
      window.__LIN_HOME_SKILL_ZIPS = {};
      (data.skills || []).forEach((s) => { if (s.zipUrl) window.__LIN_HOME_SKILL_ZIPS[s.id] = s.zipUrl; });
      return fakeJsonResponse(data);
    }
    if (p === '/api/skills' && method === 'POST') {
      const data = await gasPost({ action: 'skill_create', ...bodyObj });
      if (data.skill && data.skill.zipUrl) {
        window.__LIN_HOME_SKILL_ZIPS = window.__LIN_HOME_SKILL_ZIPS || {};
        window.__LIN_HOME_SKILL_ZIPS[data.skill.id] = data.skill.zipUrl;
      }
      return fakeJsonResponse(data, 201);
    }
    if ((m = p.match(/^\/api\/skills\/([^/]+)$/)) && method === 'DELETE') return fakeJsonResponse(await gasPost({ action: 'skill_delete', id: decodeURIComponent(m[1]) }));
    if ((m = p.match(/^\/api\/hub\/(education|other)$/)) && method === 'GET') return fakeJsonResponse(await gasGet({ action: 'hub', section: m[1] }));
    if ((m = p.match(/^\/api\/hub\/(education|other)$/)) && method === 'POST') return fakeJsonResponse(await gasPost({ action: 'hub_create', section: m[1], ...bodyObj }), 201);
    if ((m = p.match(/^\/api\/hub\/(education|other)\/([^/]+)\/copy$/)) && method === 'POST') return fakeJsonResponse(await gasPost({ action: 'hub_copy', section: m[1], id: decodeURIComponent(m[2]) }));
    if ((m = p.match(/^\/api\/hub\/(education|other)\/([^/]+)$/)) && method === 'DELETE') return fakeJsonResponse(await gasPost({ action: 'hub_delete', section: m[1], id: decodeURIComponent(m[2]) }));
    if (p === '/api/admin/me' && method === 'GET') return fakeJsonResponse(await gasGet({ action: 'admin_me' }));
    if (p === '/api/admin/login' && method === 'POST') {
      const data = await gasPost({ action: 'admin_login', ...bodyObj });
      if (data.authenticated && data.token) setToken(data.token);
      return fakeJsonResponse(data);
    }
    if (p === '/api/admin/logout' && method === 'POST') {
      const data = await gasPost({ action: 'admin_logout' });
      setToken('');
      return fakeJsonResponse(data);
    }
    if (p === '/api/admin/password' && method === 'PUT') return fakeJsonResponse(await gasPost({ action: 'admin_password', ...bodyObj }));

    return origFetch(input, init);
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="/api/skills/"][href$="/download"]');
    if (!a || !window.__LIN_HOME_SKILL_ZIPS) return;
    const m = a.getAttribute('href').match(/^\/api\/skills\/([^/]+)\/download$/);
    if (m && window.__LIN_HOME_SKILL_ZIPS[decodeURIComponent(m[1])]) {
      e.preventDefault();
      window.open(window.__LIN_HOME_SKILL_ZIPS[decodeURIComponent(m[1])], '_blank', 'noopener');
    }
  });
})();
