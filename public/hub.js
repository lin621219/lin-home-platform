(() => {
  const section = document.body.dataset.section; // 'education' | 'other'
  const $ = (id) => document.getElementById(id);
  let items = [];
  let selectedCat = 'all';
  let query = '';
  let stagedMediaData = null;

  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  let tmr;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(tmr);
    tmr = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function openModal(id) {
    $(id).classList.add('open');
    $(id).setAttribute('aria-hidden', 'false');
  }
  function closeModal(id) {
    $(id).classList.remove('open');
    $(id).setAttribute('aria-hidden', 'true');
  }

  async function copyPrompt(id, btn) {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(item.promptText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = item.promptText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      toast(`已複製「${item.title}」的提示詞！`);
      if (btn) {
        const orig = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = '✓ 已複製提示詞';
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = orig;
        }, 1600);
      }
      const res = await fetch(`/api/hub/${section}/${encodeURIComponent(id)}/copy`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) item.copies = data.copies;
    } catch {
      toast('複製失敗，請手動選取複製');
    }
  }

  function renderMediaThumb(item) {
    if (item.mediaType === 'video' && item.mediaUrl) {
      return `
        <div class="hub-media-wrap" data-detail="${esc(item.id)}">
          <video src="${esc(item.mediaUrl)}" muted playsinline preload="metadata" class="hub-video"></video>
          <span class="media-badge">🎬 影片範例</span>
        </div>
      `;
    }
    if (item.mediaType === 'image' && item.mediaUrl) {
      return `
        <div class="hub-media-wrap" data-detail="${esc(item.id)}">
          <img src="${esc(item.mediaUrl)}" alt="${esc(item.title)}" loading="lazy" />
          <span class="media-badge">🖼️ 圖片範例</span>
        </div>
      `;
    }
    return `
      <div class="hub-media-wrap hub-media-text" data-detail="${esc(item.id)}">
        <div class="hub-media-placeholder-cat">${esc(item.category)}</div>
        <div class="hub-media-placeholder-title">${esc(item.title)}</div>
      </div>
    `;
  }

  function renderCats() {
    const cats = ['all', ...new Set(items.map((x) => x.category || '未分類'))];
    $('hubCatPills').innerHTML = cats
      .map(
        (c) => `
      <button class="cat-pill ${selectedCat === c ? 'active' : ''}" data-cat="${esc(c)}">
        ${c === 'all' ? '全部分類' : esc(c)}
      </button>
    `
      )
      .join('');
  }

  function render() {
    renderCats();
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedCat !== 'all' && item.category !== selectedCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q) ||
        item.promptText.toLowerCase().includes(q) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });

    if (!list.length) {
      $('hubGrid').innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-state-icon">✨</div><h3>目前尚無符合條件的分享</h3><p>歡迎點擊右上角按鈕，上傳圖片或影片搭配提示詞與大家分享！</p></div>`;
      return;
    }

    $('hubGrid').innerHTML = list
      .map(
        (item) => `
      <article class="prompt-card">
        ${renderMediaThumb(item)}
        <div class="card-body">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;color:var(--muted);">
            <span class="skill-cat">${esc(item.category)}</span>
            <span>已複製 ${item.copies || 0} 次</span>
          </div>
          <h3 class="card-title" data-detail="${esc(item.id)}">${esc(item.title)}</h3>
          <p class="card-summary">${esc(item.summary)}</p>
          <div class="card-prompt-preview" data-detail="${esc(item.id)}">${esc(item.promptText)}</div>
          <div class="card-footer">
            <button class="btn-copy-card" data-copy="${esc(item.id)}">📋 複製提示詞</button>
            <button class="btn-detail-card" data-detail="${esc(item.id)}">詳情</button>
          </div>
        </div>
      </article>
    `
      )
      .join('');
  }

  function openDetail(id) {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    let mediaHtml = '';
    if (item.mediaType === 'video' && item.mediaUrl) {
      mediaHtml = `<video src="${esc(item.mediaUrl)}" controls playsinline style="width:100%;max-height:360px;border-radius:12px;background:#000;margin-bottom:16px;"></video>`;
    } else if (item.mediaType === 'image' && item.mediaUrl) {
      mediaHtml = `<img src="${esc(item.mediaUrl)}" alt="${esc(item.title)}" style="width:100%;max-height:360px;object-fit:contain;border-radius:12px;background:#f2f0ea;margin-bottom:16px;" />`;
    }

    $('hubDetailBody').innerHTML = `
      <span class="skill-cat">${esc(item.category)}</span>
      <h2 class="modal-title serif" style="margin-top:8px;">${esc(item.title)}</h2>
      <p class="modal-subtitle">分享者：${esc(item.author || '社群分享')} · 已複製 ${item.copies || 0} 次</p>
      ${mediaHtml}
      <p style="font-size:14px;color:var(--navy-soft);margin-bottom:14px;">${esc(item.summary)}</p>
      <div class="prompt-box-wrap" style="margin-bottom:14px;">
        <div class="prompt-box-header">
          <span>完整提示詞內容（Prompt）</span>
          <button class="btn btn-primary btn-sm" id="hubDetailCopyBtn">📋 複製完整提示詞</button>
        </div>
        <pre class="prompt-box-text">${esc(item.promptText)}</pre>
      </div>
      ${
        item.tips
          ? `<div class="tips-box"><div class="tips-title">💡 使用小技巧</div><p>${esc(item.tips)}</p></div>`
          : ''
      }
    `;
    $('hubDetailCopyBtn').addEventListener('click', () => copyPrompt(item.id, $('hubDetailCopyBtn')));
    openModal('hubDetailModal');
  }

  function handleMediaFile(file) {
    if (!file) return;
    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/');
    if (!isImg && !isVid) {
      $('hubError').textContent = '請上傳圖片（PNG/JPG/WebP/GIF）或影片（MP4/WebM/MOV）';
      $('hubError').classList.remove('hidden');
      return;
    }
    if (file.size > 55 * 1024 * 1024) {
      $('hubError').textContent = '檔案超過 55MB 上限，請壓縮後再上傳';
      $('hubError').classList.remove('hidden');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      stagedMediaData = e.target.result;
      $('hubError').classList.add('hidden');
      $('hubMediaPlaceholder').classList.add('hidden');
      const wrap = $('hubMediaPreview');
      wrap.classList.remove('hidden');
      wrap.innerHTML = isVid
        ? `<video src="${stagedMediaData}" controls style="max-height:200px;max-width:100%;border-radius:10px;"></video>
           <button type="button" class="btn btn-outline btn-sm" id="clearMediaBtn">更換檔案</button>`
        : `<img src="${stagedMediaData}" alt="預覽" style="max-height:200px;max-width:100%;border-radius:10px;" />
           <button type="button" class="btn btn-outline btn-sm" id="clearMediaBtn">更換檔案</button>`;
      $('clearMediaBtn').addEventListener('click', (ev) => {
        ev.stopPropagation();
        $('hubMediaInput').click();
      });
    };
    reader.readAsDataURL(file);
  }

  async function load() {
    const res = await fetch(`/api/hub/${section}`);
    const data = await res.json();
    items = data.items || [];
    render();
  }

  // Events
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
  document.querySelectorAll('.modal-backdrop').forEach((m) =>
    m.addEventListener('click', (e) => {
      if (e.target === m) closeModal(m.id);
    })
  );

  $('openHubAddBtn').addEventListener('click', () => {
    $('hubForm').reset();
    stagedMediaData = null;
    $('hubMediaPlaceholder').classList.remove('hidden');
    $('hubMediaPreview').classList.add('hidden');
    $('hubMediaPreview').innerHTML = '';
    $('hubError').classList.add('hidden');
    openModal('hubAddModal');
  });

  $('hubDropzone').addEventListener('click', (e) => {
    if (e.target.closest('#hubMediaPlaceholder')) $('hubMediaInput').click();
  });
  $('hubMediaInput').addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) handleMediaFile(e.target.files[0]);
  });
  $('hubDropzone').addEventListener('dragover', (e) => {
    e.preventDefault();
    $('hubDropzone').classList.add('dragover');
  });
  $('hubDropzone').addEventListener('dragleave', () => $('hubDropzone').classList.remove('dragover'));
  $('hubDropzone').addEventListener('drop', (e) => {
    e.preventDefault();
    $('hubDropzone').classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleMediaFile(e.dataTransfer.files[0]);
  });

  $('hubSearch').addEventListener('input', (e) => {
    query = e.target.value;
    render();
  });
  $('hubCatPills').addEventListener('click', (e) => {
    const b = e.target.closest('.cat-pill');
    if (b) {
      selectedCat = b.dataset.cat;
      render();
    }
  });

  $('hubGrid').addEventListener('click', (e) => {
    const cp = e.target.closest('[data-copy]');
    if (cp) {
      e.stopPropagation();
      copyPrompt(cp.dataset.copy, cp);
      return;
    }
    const dt = e.target.closest('[data-detail]');
    if (dt) openDetail(dt.dataset.detail);
  });

  $('hubForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('hubError').classList.add('hidden');
    const btn = $('hubSubmitBtn');
    btn.disabled = true;
    btn.textContent = '上傳發布中...';
    try {
      const payload = {
        title: $('hubTitle').value.trim(),
        category: $('hubCategory').value,
        summary: $('hubSummary').value.trim(),
        promptText: $('hubPrompt').value.trim(),
        tips: $('hubTips').value.trim(),
        author: $('hubAuthor').value.trim() || '社群分享',
        tags: $('hubTags').value,
      };
      if (stagedMediaData) payload.mediaData = stagedMediaData;
      const res = await fetch(`/api/hub/${section}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '發布失敗');
      items.unshift(data.item);
      closeModal('hubAddModal');
      render();
      toast('已成功發布分享！');
    } catch (err) {
      $('hubError').textContent = err.message;
      $('hubError').classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = '儲存並發布';
    }
  });

  load();
})();
