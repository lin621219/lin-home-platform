(() => {
  const state = {
    categories: [],
    prompts: [],
    selectedCategory: 'all',
    searchQuery: '',
    viewMode: 'grouped', // 'grouped' | 'grid'
    admin: { authenticated: false, username: null },
    currentDetailId: null,
    uploadedImageData: null,
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `請求失敗 (${res.status})`);
    }
    return data;
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
  }

  function getCategoryById(id) {
    return state.categories.find((c) => c.id === id) || { id, name: '未分類', icon: '🏷️', description: '' };
  }

  function getFilteredPrompts() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.prompts.filter((p) => {
      if (state.selectedCategory !== 'all' && p.categoryId !== state.selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        p.promptText.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }

  // --- Rendering ---
  function renderStats() {
    $('statPrompts').textContent = state.prompts.length;
    $('statCategories').textContent = state.categories.length;
    const totalCopies = state.prompts.reduce((sum, p) => sum + (p.copies || 0), 0);
    $('statCopies').textContent = totalCopies.toLocaleString();
  }

  function renderAdminButton() {
    const btn = $('adminEntryBtn');
    const icon = $('adminBtnIcon');
    const label = $('adminBtnLabel');
    if (state.admin.authenticated) {
      btn.classList.add('btn-admin-active');
      icon.textContent = '🛡️';
      label.textContent = `管理後台 (${state.admin.username})`;
    } else {
      btn.classList.remove('btn-admin-active');
      icon.textContent = '🔐';
      label.textContent = '管理者登入';
    }
  }

  function renderCategoryPills() {
    const container = $('categoryPills');
    const counts = {};
    state.prompts.forEach((p) => {
      counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
    });

    const allPill = `
      <button class="cat-pill ${state.selectedCategory === 'all' ? 'active' : ''}" data-cat="all">
        <span>🌈</span> 全部風格 <span class="pill-count">${state.prompts.length}</span>
      </button>
    `;

    const pills = state.categories
      .map(
        (cat) => `
        <button class="cat-pill ${state.selectedCategory === cat.id ? 'active' : ''}" data-cat="${escapeHtml(cat.id)}">
          <span>${escapeHtml(cat.icon || '🏷️')}</span>
          ${escapeHtml(cat.name)}
          <span class="pill-count">${counts[cat.id] || 0}</span>
        </button>
      `
      )
      .join('');

    container.innerHTML = allPill + pills;
  }

  function renderCardHtml(item) {
    const cat = getCategoryById(item.categoryId);
    const citationHtml = item.sourceUrl
      ? `<div class="card-citation">
           <span>📷 圖片引用：${escapeHtml(item.sourceName || '原網站')}</span>
           <a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">原文出處 ↗</a>
         </div>`
      : '';
    return `
      <article class="prompt-card" data-id="${escapeHtml(item.id)}">
        <div class="card-thumb-wrap" data-action="detail" data-id="${escapeHtml(item.id)}">
          <img class="card-thumb" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" referrerpolicy="no-referrer" />
          <div class="card-badges">
            <span class="badge">${escapeHtml(cat.icon)} ${escapeHtml(cat.name)}</span>
            <span class="badge badge-dark">${escapeHtml(item.aspectRatio || '3:4')}</span>
          </div>
          <div class="card-overlay-hint">
            <span class="overlay-pill">點擊查看完整提示詞 →</span>
          </div>
        </div>
        <div class="card-body">
          <h3 class="card-title" data-action="detail" data-id="${escapeHtml(item.id)}">${escapeHtml(item.title)}</h3>
          <p class="card-summary">${escapeHtml(item.summary)}</p>
          ${citationHtml}
          <div class="card-prompt-preview" data-action="detail" data-id="${escapeHtml(item.id)}" title="點擊展開完整提示詞">
            ${escapeHtml(item.promptText)}
          </div>
          <div class="card-footer">
            <button class="btn-copy-card" data-action="copy" data-id="${escapeHtml(item.id)}">
              📋 複製提示詞
            </button>
            <button class="btn-detail-card" data-action="detail" data-id="${escapeHtml(item.id)}">
              詳情
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderGallery() {
    const root = $('galleryRoot');
    const items = getFilteredPrompts();

    if (!items.length) {
      root.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <h3>找不到符合條件的風格提示詞</h3>
          <p style="margin-top:6px;">試試切換其他分類、清除搜尋關鍵字，或點右上角「新增提示詞風格」分享新玩法！</p>
        </div>
      `;
      return;
    }

    const shouldGroup = state.viewMode === 'grouped' && state.selectedCategory === 'all' && !state.searchQuery.trim();

    if (!shouldGroup) {
      root.innerHTML = `<div class="prompt-grid">${items.map(renderCardHtml).join('')}</div>`;
      return;
    }

    const sectionsHtml = state.categories
      .map((cat) => {
        const catItems = items.filter((p) => p.categoryId === cat.id);
        if (!catItems.length) return '';
        return `
          <section class="category-section" id="cat-${escapeHtml(cat.id)}">
            <div class="section-header">
              <div>
                <div class="section-title-group">
                  <span class="section-icon">${escapeHtml(cat.icon || '🏷️')}</span>
                  <h2 class="section-title">${escapeHtml(cat.name)}</h2>
                </div>
                ${cat.description ? `<p class="section-desc">${escapeHtml(cat.description)}</p>` : ''}
              </div>
              <span class="section-count">共 ${catItems.length} 款風格</span>
            </div>
            <div class="prompt-grid">
              ${catItems.map(renderCardHtml).join('')}
            </div>
          </section>
        `;
      })
      .join('');

    root.innerHTML = sectionsHtml;
  }

  function populateCategorySelect() {
    const sel = $('inputCategory');
    sel.innerHTML = state.categories
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`)
      .join('');
  }

  function renderAdminDashboard() {
    if (!state.admin.authenticated) return;
    $('adminCurrentUser').textContent = state.admin.username;

    // Prompts table
    const tbody = $('adminPromptsTbody');
    tbody.innerHTML = state.prompts
      .map((p) => {
        const cat = getCategoryById(p.categoryId);
        return `
          <tr>
            <td><img class="admin-thumb" src="${escapeHtml(p.imageUrl)}" alt="" referrerpolicy="no-referrer" /></td>
            <td>
              <strong>${escapeHtml(p.title)}</strong>
              <div style="font-size:12px;color:var(--text-light);">${escapeHtml(p.author || '社群分享')}</div>
            </td>
            <td>${escapeHtml(cat.icon)} ${escapeHtml(cat.name)}</td>
            <td>${p.copies || 0}</td>
            <td>
              <div class="admin-row-actions">
                <button class="btn btn-outline btn-sm" data-admin-action="edit" data-id="${escapeHtml(p.id)}">編輯</button>
                <button class="btn btn-danger btn-sm" data-admin-action="delete" data-id="${escapeHtml(p.id)}">刪除</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    // Categories list
    const catList = $('adminCategoryList');
    catList.innerHTML = state.categories
      .map((c) => {
        const count = state.prompts.filter((p) => p.categoryId === c.id).length;
        return `
          <div class="admin-cat-item">
            <div class="admin-cat-info">
              <span style="font-size:20px;">${escapeHtml(c.icon || '🏷️')}</span>
              <div>
                <strong>${escapeHtml(c.name)}</strong>
                <span style="font-size:12px;color:var(--text-light);margin-left:6px;">(${count} 款風格)</span>
                ${c.description ? `<div style="font-size:12px;color:var(--text-muted);">${escapeHtml(c.description)}</div>` : ''}
              </div>
            </div>
            <button class="btn btn-danger btn-sm" data-cat-delete="${escapeHtml(c.id)}">刪除</button>
          </div>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderStats();
    renderAdminButton();
    renderCategoryPills();
    renderGallery();
    populateCategorySelect();
    if (state.admin.authenticated) {
      renderAdminDashboard();
    }
  }

  // --- Actions ---
  async function loadData() {
    const [promptData, meData] = await Promise.all([
      apiFetch('/api/prompts'),
      apiFetch('/api/admin/me'),
    ]);
    state.categories = promptData.categories || [];
    state.prompts = promptData.prompts || [];
    state.admin = meData;
    renderAll();
  }

  async function handleCopyPrompt(id, triggerBtn) {
    const item = state.prompts.find((p) => p.id === id);
    if (!item) return;
    try {
      await copyToClipboard(item.promptText);
      showToast(`已複製「${item.title}」的提示詞！`);
      if (triggerBtn) {
        const prev = triggerBtn.innerHTML;
        triggerBtn.classList.add('copied');
        triggerBtn.innerHTML = '✓ 已複製提示詞';
        setTimeout(() => {
          triggerBtn.classList.remove('copied');
          triggerBtn.innerHTML = prev;
        }, 1600);
      }
      // Increment counter on server
      const res = await apiFetch(`/api/prompts/${encodeURIComponent(id)}/copy`, { method: 'POST' });
      item.copies = res.copies;
      renderStats();
      if (state.currentDetailId === id) {
        $('detailCopies').textContent = `已複製 ${item.copies} 次`;
      }
    } catch {
      showToast('複製失敗，請手動選取文字複製');
    }
  }

  function openDetailModal(id) {
    const item = state.prompts.find((p) => p.id === id);
    if (!item) return;
    state.currentDetailId = id;
    const cat = getCategoryById(item.categoryId);

    $('detailImage').src = item.imageUrl;
    $('detailImage').alt = item.title;
    $('detailCategoryBadge').textContent = `${cat.icon} ${cat.name}`;
    $('detailRatioBadge').textContent = `建議比例 ${item.aspectRatio || '3:4'}`;
    $('detailAuthor').textContent = `分享者：${item.author || '社群分享'}`;
    $('detailCopies').textContent = `已複製 ${item.copies || 0} 次`;
    $('detailTitle').textContent = item.title;
    $('detailSummary').textContent = item.summary || '';
    $('detailPromptText').textContent = item.promptText;

    $('detailTags').innerHTML = (item.tags || [])
      .map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`)
      .join('');

    if (item.tips) {
      $('detailTips').textContent = item.tips;
      $('detailTipsBox').classList.remove('hidden');
    } else {
      $('detailTipsBox').classList.add('hidden');
    }

    if (item.imageCredit) {
      $('detailMediaCredit').textContent = `📷 ${item.imageCredit}`;
      $('detailMediaCredit').classList.remove('hidden');
    } else {
      $('detailMediaCredit').classList.add('hidden');
    }

    if (item.sourceUrl) {
      $('detailSourceText').textContent = `${item.imageCredit || '內容引用自原網站'} · 文章：《${item.sourceTitle || item.sourceName || '數位時代 BusinessNext'}》`;
      $('detailSourceLink').href = item.sourceUrl;
      $('detailSourceBox').classList.remove('hidden');
    } else {
      $('detailSourceBox').classList.add('hidden');
    }

    if (state.admin.authenticated) {
      $('detailAdminBar').classList.remove('hidden');
    } else {
      $('detailAdminBar').classList.add('hidden');
    }

    openModal('detailModal');
  }

  function resetPromptForm() {
    $('promptForm').reset();
    $('editPromptId').value = '';
    state.uploadedImageData = null;
    $('uploadPreviewImg').src = '';
    $('uploadPreviewWrap').classList.add('hidden');
    $('uploadPlaceholder').classList.remove('hidden');
    $('promptFormError').classList.add('hidden');
  }

  function openAddPromptModal() {
    resetPromptForm();
    $('formModalTitle').textContent = '新增提示詞風格';
    $('formModalSubtitle').textContent = '上傳範例縮圖並填寫提示詞內容，立刻與大家分享你的創意風格。';
    $('promptSubmitBtn').textContent = '儲存並發布風格';
    openModal('promptFormModal');
  }

  function openEditPromptModal(id) {
    const item = state.prompts.find((p) => p.id === id);
    if (!item) return;
    resetPromptForm();
    $('editPromptId').value = item.id;
    $('formModalTitle').textContent = '編輯提示詞風格';
    $('formModalSubtitle').textContent = '修改此風格的內容或上傳新的範例縮圖。';
    $('promptSubmitBtn').textContent = '儲存變更';

    $('inputTitle').value = item.title;
    $('inputCategory').value = item.categoryId;
    $('inputSummary').value = item.summary || '';
    $('inputPromptText').value = item.promptText;
    $('inputRatio').value = item.aspectRatio || '3:4';
    $('inputAuthor').value = item.author || '';
    $('inputTags').value = (item.tags || []).join(', ');
    $('inputTips').value = item.tips || '';

    $('uploadPreviewImg').src = item.imageUrl;
    $('uploadPlaceholder').classList.add('hidden');
    $('uploadPreviewWrap').classList.remove('hidden');

    closeModal('detailModal');
    closeModal('adminPanelModal');
    openModal('promptFormModal');
  }

  function handleSelectedFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showFormError('請選擇圖片檔案（PNG / JPG / WebP / GIF）');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showFormError('圖片檔案超過 10MB，請壓縮後再上傳');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      state.uploadedImageData = e.target.result;
      $('uploadPreviewImg').src = state.uploadedImageData;
      $('uploadPlaceholder').classList.add('hidden');
      $('uploadPreviewWrap').classList.remove('hidden');
      $('promptFormError').classList.add('hidden');
    };
    reader.readAsDataURL(file);
  }

  function showFormError(msg) {
    const el = $('promptFormError');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  async function handleDeletePrompt(id) {
    const item = state.prompts.find((p) => p.id === id);
    if (!item) return;
    if (!confirm(`確定要刪除「${item.title}」嗎？此動作無法復原。`)) return;
    try {
      await apiFetch(`/api/prompts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.prompts = state.prompts.filter((p) => p.id !== id);
      closeModal('detailModal');
      renderAll();
      showToast('已刪除該提示詞風格');
    } catch (err) {
      showToast(err.message);
    }
  }

  // --- Event Listeners ---
  function bindEvents() {
    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach((m) => closeModal(m.id));
      }
    });

    // Brand reset (only if present)
    if ($('brandHomeBtn')) {
      $('brandHomeBtn').addEventListener('click', (e) => {
        e.preventDefault();
        state.selectedCategory = 'all';
        state.searchQuery = '';
        $('searchInput').value = '';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Search
    $('searchInput').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderGallery();
    });

    // Category filter pills
    $('categoryPills').addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-pill');
      if (!btn) return;
      state.selectedCategory = btn.dataset.cat;
      renderCategoryPills();
      renderGallery();
    });

    // View mode toggle
    $('viewGroupedBtn').addEventListener('click', () => {
      state.viewMode = 'grouped';
      $('viewGroupedBtn').classList.add('active');
      $('viewGridBtn').classList.remove('active');
      renderGallery();
    });
    $('viewGridBtn').addEventListener('click', () => {
      state.viewMode = 'grid';
      $('viewGridBtn').classList.add('active');
      $('viewGroupedBtn').classList.remove('active');
      renderGallery();
    });

    // Gallery card actions (copy / detail)
    $('galleryRoot').addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const { action, id } = target.dataset;
      if (action === 'copy') {
        e.stopPropagation();
        handleCopyPrompt(id, target);
      } else if (action === 'detail') {
        openDetailModal(id);
      }
    });

    // Detail modal buttons
    $('detailCopyBtn').addEventListener('click', () => {
      if (state.currentDetailId) {
        handleCopyPrompt(state.currentDetailId, $('detailCopyBtn'));
      }
    });
    $('detailEditBtn').addEventListener('click', () => {
      if (state.currentDetailId) openEditPromptModal(state.currentDetailId);
    });
    $('detailDeleteBtn').addEventListener('click', () => {
      if (state.currentDetailId) handleDeletePrompt(state.currentDetailId);
    });

    // Open Add Modal
    $('openAddModalBtn').addEventListener('click', openAddPromptModal);
    $('adminAddPromptBtn').addEventListener('click', () => {
      closeModal('adminPanelModal');
      openAddPromptModal();
    });

    // Upload Dropzone
    const dropzone = $('uploadDropzone');
    const fileInput = $('imageFileInput');
    dropzone.addEventListener('click', (e) => {
      if (e.target.id === 'changeImageBtn' || e.target.closest('.upload-placeholder')) {
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleSelectedFile(e.target.files[0]);
      }
    });
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleSelectedFile(e.dataTransfer.files[0]);
      }
    });

    // Submit Add / Edit Prompt Form
    $('promptForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('promptFormError').classList.add('hidden');
      const editId = $('editPromptId').value;
      const payload = {
        title: $('inputTitle').value.trim(),
        categoryId: $('inputCategory').value,
        summary: $('inputSummary').value.trim(),
        promptText: $('inputPromptText').value.trim(),
        aspectRatio: $('inputRatio').value,
        author: $('inputAuthor').value.trim() || (state.admin.authenticated ? '管理者' : '社群分享'),
        tags: $('inputTags').value,
        tips: $('inputTips').value.trim(),
      };
      if (state.uploadedImageData) {
        payload.imageData = state.uploadedImageData;
      }

      if (!editId && !payload.imageData) {
        showFormError('請先上傳一張範例縮圖圖片');
        return;
      }

      const submitBtn = $('promptSubmitBtn');
      submitBtn.disabled = true;
      try {
        if (editId) {
          const res = await apiFetch(`/api/prompts/${encodeURIComponent(editId)}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          const idx = state.prompts.findIndex((p) => p.id === editId);
          if (idx !== -1) state.prompts[idx] = res.prompt;
          showToast('風格提示詞已更新！');
        } else {
          const res = await apiFetch('/api/prompts', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.prompts.unshift(res.prompt);
          showToast('新風格提示詞已成功發布！');
        }
        closeModal('promptFormModal');
        renderAll();
      } catch (err) {
        showFormError(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    });

    // Admin Entry Button
    $('adminEntryBtn').addEventListener('click', () => {
      if (state.admin.authenticated) {
        renderAdminDashboard();
        openModal('adminPanelModal');
      } else {
        $('adminLoginForm').reset();
        $('loginError').classList.add('hidden');
        openModal('adminLoginModal');
      }
    });

    // Admin Login Submit
    $('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('loginError').classList.add('hidden');
      try {
        const res = await apiFetch('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            username: $('loginUsername').value.trim(),
            password: $('loginPassword').value,
          }),
        });
        state.admin = res;
        closeModal('adminLoginModal');
        renderAll();
        openModal('adminPanelModal');
        showToast(`歡迎回來，管理者 ${res.username}！`);
      } catch (err) {
        $('loginError').textContent = err.message;
        $('loginError').classList.remove('hidden');
      }
    });

    // Admin Logout
    $('adminLogoutBtn').addEventListener('click', async () => {
      await apiFetch('/api/admin/logout', { method: 'POST' });
      state.admin = { authenticated: false, username: null };
      closeModal('adminPanelModal');
      renderAll();
      showToast('已登出管理者帳號');
    });

    // Admin Tabs
    document.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.admin-tab-pane').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        $(`tab-${tab.dataset.tab}`).classList.add('active');
      });
    });

    // Admin Prompts Table Actions
    $('adminPromptsTbody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-admin-action]');
      if (!btn) return;
      const { adminAction, id } = btn.dataset;
      if (adminAction === 'edit') {
        openEditPromptModal(id);
      } else if (adminAction === 'delete') {
        handleDeletePrompt(id);
      }
    });

    // Admin Add Category
    $('addCategoryForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('newCatName').value.trim();
      const icon = $('newCatIcon').value.trim() || '🏷️';
      const description = $('newCatDesc').value.trim();
      if (!name) return;
      try {
        const res = await apiFetch('/api/categories', {
          method: 'POST',
          body: JSON.stringify({ name, icon, description }),
        });
        state.categories.push(res.category);
        $('addCategoryForm').reset();
        renderAll();
        showToast(`已新增分類「${name}」`);
      } catch (err) {
        showToast(err.message);
      }
    });

    // Admin Delete Category
    $('adminCategoryList').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-cat-delete]');
      if (!btn) return;
      const id = btn.dataset.catDelete;
      const cat = getCategoryById(id);
      if (!confirm(`確定要刪除分類「${cat.name}」嗎？該分類下的提示詞將移至預設分類。`)) return;
      try {
        const res = await apiFetch(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
        state.categories = state.categories.filter((c) => c.id !== id);
        state.prompts.forEach((p) => {
          if (p.categoryId === id) p.categoryId = res.fallbackId;
        });
        if (state.selectedCategory === id) state.selectedCategory = 'all';
        renderAll();
        showToast(`已刪除分類「${cat.name}」`);
      } catch (err) {
        showToast(err.message);
      }
    });

    // Admin Change Password
    $('changePasswordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('passwordError').classList.add('hidden');
      $('passwordSuccess').classList.add('hidden');
      try {
        await apiFetch('/api/admin/password', {
          method: 'PUT',
          body: JSON.stringify({
            currentPassword: $('currentPassword').value,
            newPassword: $('newPassword').value,
          }),
        });
        $('changePasswordForm').reset();
        $('passwordSuccess').textContent = '管理者密碼已成功更新！';
        $('passwordSuccess').classList.remove('hidden');
      } catch (err) {
        $('passwordError').textContent = err.message;
        $('passwordError').classList.remove('hidden');
      }
    });
  }

  // Init
  bindEvents();
  loadData().catch((err) => {
    $('galleryRoot').innerHTML = `<div class="empty-state">載入資料失敗：${escapeHtml(err.message)}</div>`;
  });
})();
