const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createZipBuffer } = require('./lib/zip');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const SKILLS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'skills');
const MEDIA_UPLOAD_DIR = path.join(UPLOADS_DIR, 'media');
const DB_PATH = path.join(DATA_DIR, 'db.json');

// Ensure directories exist
[PUBLIC_DIR, DATA_DIR, UPLOADS_DIR, SKILLS_UPLOAD_DIR, MEDIA_UPLOAD_DIR, path.join(PUBLIC_DIR, 'samples')].forEach(
  (dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
);

// Session store (in-memory token -> { username, createdAt })
const sessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function ensureStarterSkillZip() {
  const sampleZipPath = path.join(SKILLS_UPLOAD_DIR, 'starter-teaching-skill.zip');
  if (!fs.existsSync(sampleZipPath)) {
    const skillMd = `---
name: lesson-plan-assistant
description: 協助教師快速設計符合 108 課綱素養導向的教學單元教案與學習單
---

# 素養導向教案設計 Skill

## 適用情境
當使用者提供「科目、年級、單元主題、節數」時，依以下結構輸出完整教案：
1. 學習重點（學習表現與學習內容）
2. 單元核心問題（Essential Questions）
3. 教學活動流程（引起動機 → 探究實作 → 統整評量）
4. 差異化評量規準（Rubrics）與延伸學習單題目
`;
    const readmeTxt = `LIN HOME AI SKILL 範例套件\n將 SKILL.md 放入你的 AI Agent skills 目錄即可啟用！\n`;
    const zipBuf = createZipBuffer([
      { name: 'lesson-plan-assistant/SKILL.md', data: Buffer.from(skillMd, 'utf8') },
      { name: 'lesson-plan-assistant/README.txt', data: Buffer.from(readmeTxt, 'utf8') },
    ]);
    fs.writeFileSync(sampleZipPath, zipBuf);
  }
  const stat = fs.statSync(sampleZipPath);
  return { zipPath: '/uploads/skills/starter-teaching-skill.zip', zipSize: stat.size };
}

function getDefaultExtraSections() {
  const starterZip = ensureStarterSkillZip();
  return {
    skills: [
      {
        id: 'skill-starter-1',
        title: '素養導向教案設計 Skill 範本',
        category: '教學與研究',
        summary: '開箱即用的 AI Agent Skill 套件，包含 SKILL.md 與說明檔，可直接下載 ZIP 匯入使用。',
        promptText:
          '請依據我提供的科目、年級、單元主題與節數，套用素養導向教案設計 Skill，輸出學習重點、核心問題、教學活動流程與評量規準。',
        author: 'LIN HOME 精選',
        tags: ['SKILL.md', '教案設計', 'Agent技能'],
        files: [
          { name: 'lesson-plan-assistant/SKILL.md', size: 420 },
          { name: 'lesson-plan-assistant/README.txt', size: 88 },
        ],
        zipPath: starterZip.zipPath,
        zipSize: starterZip.zipSize,
        downloads: 12,
        createdAt: '2026-11-30T00:00:00.000Z',
      },
    ],
    education: [
      {
        id: 'edu-starter-1',
        title: '互動式視覺概念圖解教材生成',
        category: '課堂簡報與圖解',
        summary: '將複雜課本原理轉換為學生一眼看懂的分步驟圖解說明與互動提問。',
        promptText:
          '請扮演資深高中自然科教師，針對「光合作用的光反應與碳反應」設計一份圖文並茂的課堂解說教材。包含：1. 生活化類比開場 2. 三步驟核心機制對照表 3. 常見迷思概念澄清（2題） 4. 課堂即時互動選擇題（3題附詳解）。語氣親切清楚，適合投影教學使用。',
        tips: '可將主題替換成任何學科單元，並指定學生年級（如國小高年級、國中八年級）調整難度。',
        mediaType: 'image',
        mediaUrl: '/samples/jp-watercolor.jpg',
        author: 'LIN HOME 教育精選',
        tags: ['教材設計', '概念圖解', '課堂互動'],
        copies: 18,
        createdAt: '2026-11-30T00:00:00.000Z',
      },
      {
        id: 'edu-starter-2',
        title: '素養導向閱讀理解命題與評量規準',
        category: '評量與學習單',
        summary: '依據文章或教材段落，自動產出不同認知層次的閱讀理解題與評分標準。',
        promptText:
          '請根據我貼上的課文段落，設計一份素養導向閱讀理解學習單：包含 2 題擷取訊息題、2 題統整解釋題、1 題省思評鑑開放題，並為開放題撰寫 A/B/C 三等級的評量規準（Rubric）與教師引導回饋範例。',
        tips: '貼上課文原文或新聞時事文章，即可在 30 秒內產出可直接列印的差異化學習單。',
        mediaType: 'none',
        mediaUrl: '',
        author: 'LIN HOME 教育精選',
        tags: ['素養命題', '學習單', '評量規準'],
        copies: 24,
        createdAt: '2026-11-30T00:10:00.000Z',
      },
    ],
    other: [
      {
        id: 'other-starter-1',
        title: '會議錄音逐字稿轉行動清單與決議摘要',
        category: '辦公效率與自動化',
        summary: '快速從冗長會議紀錄中提煉重點決議、待辦事項、負責人與截止日表格。',
        promptText:
          '請幫我整理以下會議紀錄，並輸出為結構化 Markdown 會議摘要：\n1. 會議核心結論（3點以內）\n2. 決議事項列表\n3. 行動項目表格（欄位：待辦事項｜負責人｜預計完成日｜優先度）\n4. 待釐清與下次追蹤議題。語氣精簡專業，直接條列重點。',
        tips: '搭配語音轉文字工具使用，開完會 1 分鐘就能寄出清楚的會議紀要。',
        mediaType: 'none',
        mediaUrl: '',
        author: 'LIN HOME 精選',
        tags: ['會議摘要', '辦公效率', '工作流'],
        copies: 31,
        createdAt: '2026-11-30T00:00:00.000Z',
      },
      {
        id: 'other-starter-2',
        title: '短影音分鏡腳本與旁白節奏企劃',
        category: '影音與內容創作',
        summary: '將任意主題快速拆解為 60 秒短影音分鏡表，包含吸睛開頭鉤子與畫面提示。',
        promptText:
          '請針對主題「【填入主題】」，撰寫一份 60 秒直式短影音分鏡腳本。請以表格呈現：秒數區間｜畫面構圖與運鏡｜口播旁白（口語自然）｜螢幕大字重點。前 3 秒必須設計強烈懸念或反差鉤子，結尾加上自然的互動提問 CTA。',
        tips: '可於本區上傳成品影片範例，搭配腳本提示詞分享給大家參考！',
        mediaType: 'none',
        mediaUrl: '',
        author: 'LIN HOME 精選',
        tags: ['短影音腳本', '分鏡企劃', '內容創作'],
        copies: 19,
        createdAt: '2026-11-30T00:10:00.000Z',
      },
    ],
  };
}

function createInitialDb() {
  const salt = crypto.randomBytes(16).toString('hex');
  const seedData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'seed-data.json'), 'utf8'));
  const extras = getDefaultExtraSections();
  return {
    admin: {
      username: 'admin',
      salt,
      passwordHash: hashPassword('admin12345', salt),
    },
    categories: seedData.categories,
    prompts: seedData.prompts,
    skills: extras.skills,
    education: extras.education,
    other: extras.other,
  };
}

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    const db = createInitialDb();
    saveDb(db);
    return db;
  }
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let dirty = false;
  const extras = getDefaultExtraSections();
  if (!Array.isArray(db.skills)) {
    db.skills = extras.skills;
    dirty = true;
  }
  if (!Array.isArray(db.education)) {
    db.education = extras.education;
    dirty = true;
  }
  if (!Array.isArray(db.other)) {
    db.other = extras.other;
    dirty = true;
  }
  if (dirty) saveDb(db);
  return db;
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[key] = val;
    }
  });
  return cookies;
}

function getAdminSession(req) {
  const cookies = parseCookies(req);
  const token = cookies.prompt_admin_session;
  if (!token || !sessions.has(token)) return null;
  const session = sessions.get(token);
  if (Date.now() - session.createdAt > SESSION_TTL_MS) {
    sessions.delete(token);
    return null;
  }
  return { token, ...session };
}

function readJsonBody(req, maxBytes = 80 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function saveBase64Image(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return null;
  let ext = match[1].toLowerCase();
  if (ext === 'jpeg') ext = 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 15 * 1024 * 1024) {
    throw new Error('IMAGE_TOO_LARGE');
  }
  const filename = `prompt-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `/uploads/${filename}`;
}

function saveBase64Media(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return { mediaType: 'none', mediaUrl: '' };
  const imgMatch = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (imgMatch) {
    let ext = imgMatch[1].toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    const buffer = Buffer.from(imgMatch[2], 'base64');
    if (buffer.length > 20 * 1024 * 1024) throw new Error('MEDIA_TOO_LARGE');
    const filename = `media-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(MEDIA_UPLOAD_DIR, filename), buffer);
    return { mediaType: 'image', mediaUrl: `/uploads/media/${filename}` };
  }
  const vidMatch = dataUrl.match(/^data:video\/(mp4|webm|ogg|quicktime);base64,(.+)$/i);
  if (vidMatch) {
    let ext = vidMatch[1].toLowerCase();
    if (ext === 'quicktime') ext = 'mov';
    const buffer = Buffer.from(vidMatch[2], 'base64');
    if (buffer.length > 55 * 1024 * 1024) throw new Error('MEDIA_TOO_LARGE');
    const filename = `media-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(MEDIA_UPLOAD_DIR, filename), buffer);
    return { mediaType: 'video', mediaUrl: `/uploads/media/${filename}` };
  }
  throw new Error('UNSUPPORTED_MEDIA');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.mov': 'video/quicktime',
  '.zip': 'application/zip',
};

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  const normalized = path.normalize(filePath).replace(/^(\.\.[\/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, normalized);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(fullPath);

  // Support Range requests for smooth video playback
  if (req.headers.range && (ext === '.mp4' || ext === '.webm' || ext === '.mov' || ext === '.ogg')) {
    const range = req.headers.range;
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(fullPath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
  });
  fs.createReadStream(fullPath).pipe(res);
}

function parseTags(raw, fallback) {
  const tags = Array.isArray(raw)
    ? raw.map((t) => String(t).trim()).filter(Boolean)
    : String(raw || '')
        .split(/[,，、\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
  return tags.length ? tags : [fallback];
}

function safeUnlinkPublic(relUrl) {
  if (!relUrl || !relUrl.startsWith('/uploads/')) return;
  const full = path.join(PUBLIC_DIR, relUrl);
  if (full.startsWith(UPLOADS_DIR) && fs.existsSync(full)) {
    try {
      fs.unlinkSync(full);
    } catch {}
  }
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;
  const session = getAdminSession(req);

  // --- Overview counts for LIN HOME portal ---
  if (pathname === '/api/overview' && method === 'GET') {
    const db = loadDb();
    return sendJson(res, 200, {
      counts: {
        photoPrompts: db.prompts.length,
        photoCategories: db.categories.length,
        skills: db.skills.length,
        education: db.education.length,
        other: db.other.length,
      },
      admin: {
        authenticated: Boolean(session),
        username: session ? session.username : null,
      },
    });
  }

  // ==================== PHOTO PROMPTS ====================
  if (pathname === '/api/prompts' && method === 'GET') {
    const db = loadDb();
    const category = urlObj.searchParams.get('category');
    const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
    let list = [...db.prompts];
    if (category && category !== 'all') {
      list = list.filter((p) => p.categoryId === category);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.summary || '').toLowerCase().includes(q) ||
          p.promptText.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    return sendJson(res, 200, { categories: db.categories, prompts: list });
  }

  const copyMatch = pathname.match(/^\/api\/prompts\/([^/]+)\/copy$/);
  if (copyMatch && method === 'POST') {
    const id = decodeURIComponent(copyMatch[1]);
    const db = loadDb();
    const item = db.prompts.find((p) => p.id === id);
    if (!item) return sendJson(res, 404, { error: '找不到此提示詞' });
    item.copies = (item.copies || 0) + 1;
    saveDb(db);
    return sendJson(res, 200, { id: item.id, copies: item.copies });
  }

  if (pathname === '/api/prompts' && method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const title = (body.title || '').trim();
      const categoryId = (body.categoryId || '').trim();
      const summary = (body.summary || '').trim();
      const promptText = (body.promptText || '').trim();
      const tips = (body.tips || '').trim();
      const aspectRatio = (body.aspectRatio || '3:4').trim();
      const author = (body.author || '社群分享').trim();
      if (!title || !promptText) {
        return sendJson(res, 400, { error: '請填寫「風格名稱」與「提示詞內容」' });
      }
      const db = loadDb();
      const validCat = db.categories.find((c) => c.id === categoryId) || db.categories[0];

      let imageUrl = '';
      if (body.imageData && body.imageData.startsWith('data:image/')) {
        imageUrl = saveBase64Image(body.imageData);
      } else if (body.imageUrl && typeof body.imageUrl === 'string') {
        imageUrl = body.imageUrl.trim();
      } else {
        return sendJson(res, 400, { error: '請上傳範例縮圖圖片' });
      }

      const newPrompt = {
        id: `style-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title,
        categoryId: validCat.id,
        summary: summary || promptText.slice(0, 56) + (promptText.length > 56 ? '…' : ''),
        promptText,
        tips: tips || '建議上傳正面清晰、光線均勻的人物照片，效果最佳。',
        aspectRatio,
        tags: parseTags(body.tags, validCat.name),
        imageUrl,
        author,
        copies: 0,
        featured: Boolean(session && body.featured),
        createdAt: new Date().toISOString(),
      };
      db.prompts.unshift(newPrompt);
      saveDb(db);
      return sendJson(res, 201, { prompt: newPrompt });
    } catch (err) {
      if (err.message === 'PAYLOAD_TOO_LARGE' || err.message === 'IMAGE_TOO_LARGE') {
        return sendJson(res, 413, { error: '圖片檔案過大，請上傳小於 15MB 的圖片' });
      }
      return sendJson(res, 400, { error: '請求格式錯誤，請再試一次' });
    }
  }

  const promptItemMatch = pathname.match(/^\/api\/prompts\/([^/]+)$/);
  if (promptItemMatch && method === 'PUT') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    const id = decodeURIComponent(promptItemMatch[1]);
    try {
      const body = await readJsonBody(req);
      const db = loadDb();
      const idx = db.prompts.findIndex((p) => p.id === id);
      if (idx === -1) return sendJson(res, 404, { error: '找不到此提示詞' });
      const existing = db.prompts[idx];
      let imageUrl = existing.imageUrl;
      if (body.imageData && body.imageData.startsWith('data:image/')) {
        imageUrl = saveBase64Image(body.imageData);
      }
      db.prompts[idx] = {
        ...existing,
        title: body.title !== undefined ? String(body.title).trim() : existing.title,
        categoryId: body.categoryId || existing.categoryId,
        summary: body.summary !== undefined ? String(body.summary).trim() : existing.summary,
        promptText: body.promptText !== undefined ? String(body.promptText).trim() : existing.promptText,
        tips: body.tips !== undefined ? String(body.tips).trim() : existing.tips,
        aspectRatio: body.aspectRatio !== undefined ? String(body.aspectRatio).trim() : existing.aspectRatio,
        author: body.author !== undefined ? String(body.author).trim() : existing.author,
        tags: body.tags !== undefined ? parseTags(body.tags, '提示詞') : existing.tags,
        imageUrl,
        updatedAt: new Date().toISOString(),
      };
      saveDb(db);
      return sendJson(res, 200, { prompt: db.prompts[idx] });
    } catch {
      return sendJson(res, 400, { error: '更新失敗，請檢查輸入內容' });
    }
  }

  if (promptItemMatch && method === 'DELETE') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    const id = decodeURIComponent(promptItemMatch[1]);
    const db = loadDb();
    const idx = db.prompts.findIndex((p) => p.id === id);
    if (idx === -1) return sendJson(res, 404, { error: '找不到此提示詞' });
    const [removed] = db.prompts.splice(idx, 1);
    saveDb(db);
    safeUnlinkPublic(removed.imageUrl);
    return sendJson(res, 200, { deleted: id });
  }

  // ==================== AI SKILLS (UPLOAD FILES & DOWNLOAD ZIP) ====================
  if (pathname === '/api/skills' && method === 'GET') {
    const db = loadDb();
    return sendJson(res, 200, { skills: db.skills });
  }

  if (pathname === '/api/skills' && method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim();
      const category = String(body.category || '通用技能').trim();
      const summary = String(body.summary || '').trim();
      const promptText = String(body.promptText || '').trim();
      const author = String(body.author || '社群分享').trim();
      const files = Array.isArray(body.files) ? body.files : [];

      if (!title) return sendJson(res, 400, { error: '請填寫技能名稱' });
      if (!files.length) return sendJson(res, 400, { error: '請至少上傳一個技能檔案或 ZIP 檔' });

      const id = `skill-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const zipFileName = `${id}.zip`;
      const zipFullPath = path.join(SKILLS_UPLOAD_DIR, zipFileName);

      const fileMeta = [];
      let zipBuffer;

      // If user uploaded a single .zip file, keep it directly as the downloadable zip
      if (files.length === 1 && /\.zip$/i.test(files[0].name || '')) {
        const b64 = String(files[0].dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
        zipBuffer = Buffer.from(b64, 'base64');
        fileMeta.push({ name: files[0].name, size: zipBuffer.length });
      } else {
        const entries = files.map((f, idx) => {
          const b64 = String(f.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
          const data = Buffer.from(b64, 'base64');
          const cleanName = String(f.name || `file-${idx + 1}.txt`).replace(/^\.+[/\\]/, '');
          fileMeta.push({ name: cleanName, size: data.length });
          return { name: cleanName, data };
        });
        zipBuffer = createZipBuffer(entries);
      }

      fs.writeFileSync(zipFullPath, zipBuffer);

      const db = loadDb();
      const newSkill = {
        id,
        title,
        category,
        summary: summary || `包含 ${fileMeta.length} 個檔案的 AI SKILL 套件`,
        promptText,
        author,
        tags: parseTags(body.tags, category),
        files: fileMeta,
        zipPath: `/uploads/skills/${zipFileName}`,
        zipSize: zipBuffer.length,
        downloads: 0,
        createdAt: new Date().toISOString(),
      };
      db.skills.unshift(newSkill);
      saveDb(db);
      return sendJson(res, 201, { skill: newSkill });
    } catch (err) {
      if (err.message === 'PAYLOAD_TOO_LARGE') {
        return sendJson(res, 413, { error: '上傳檔案總大小過大（上限約 50MB）' });
      }
      return sendJson(res, 400, { error: '上傳技能檔案失敗，請確認檔案格式' });
    }
  }

  const skillDownloadMatch = pathname.match(/^\/api\/skills\/([^/]+)\/download$/);
  if (skillDownloadMatch && method === 'GET') {
    const id = decodeURIComponent(skillDownloadMatch[1]);
    const db = loadDb();
    const skill = db.skills.find((s) => s.id === id);
    if (!skill || !skill.zipPath) return sendJson(res, 404, { error: '找不到該技能 ZIP 檔' });
    const fullZip = path.join(PUBLIC_DIR, skill.zipPath);
    if (!fs.existsSync(fullZip)) return sendJson(res, 404, { error: 'ZIP 檔案遺失' });

    skill.downloads = (skill.downloads || 0) + 1;
    saveDb(db);

    const downloadName = `${skill.title.replace(/[\\/:*?"<>|]/g, '_')}.zip`;
    const stat = fs.statSync(fullZip);
    res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Length': stat.size,
      'Content-Disposition': `attachment; filename="skill.zip"; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
    });
    fs.createReadStream(fullZip).pipe(res);
    return;
  }

  const skillItemMatch = pathname.match(/^\/api\/skills\/([^/]+)$/);
  if (skillItemMatch && method === 'DELETE') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    const id = decodeURIComponent(skillItemMatch[1]);
    const db = loadDb();
    const idx = db.skills.findIndex((s) => s.id === id);
    if (idx === -1) return sendJson(res, 404, { error: '找不到此技能' });
    const [removed] = db.skills.splice(idx, 1);
    saveDb(db);
    safeUnlinkPublic(removed.zipPath);
    return sendJson(res, 200, { deleted: id });
  }

  // ==================== HUB SECTIONS (EDUCATION & OTHER: IMAGE/VIDEO + PROMPT COPY) ====================
  const hubListMatch = pathname.match(/^\/api\/hub\/(education|other)$/);
  if (hubListMatch && method === 'GET') {
    const section = hubListMatch[1];
    const db = loadDb();
    return sendJson(res, 200, { items: db[section] || [] });
  }

  if (hubListMatch && method === 'POST') {
    const section = hubListMatch[1];
    try {
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim();
      const category = String(body.category || (section === 'education' ? '課堂教材' : '綜合應用')).trim();
      const summary = String(body.summary || '').trim();
      const promptText = String(body.promptText || '').trim();
      const tips = String(body.tips || '').trim();
      const author = String(body.author || '社群分享').trim();

      if (!title || !promptText) {
        return sendJson(res, 400, { error: '請填寫「標題」與「提示詞內容」' });
      }

      let media = { mediaType: 'none', mediaUrl: '' };
      if (body.mediaData) {
        media = saveBase64Media(body.mediaData);
      }

      const db = loadDb();
      const newItem = {
        id: `${section}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title,
        category,
        summary: summary || promptText.slice(0, 68) + (promptText.length > 68 ? '…' : ''),
        promptText,
        tips,
        mediaType: media.mediaType,
        mediaUrl: media.mediaUrl,
        author,
        tags: parseTags(body.tags, category),
        copies: 0,
        createdAt: new Date().toISOString(),
      };
      db[section].unshift(newItem);
      saveDb(db);
      return sendJson(res, 201, { item: newItem });
    } catch (err) {
      if (err.message === 'PAYLOAD_TOO_LARGE' || err.message === 'MEDIA_TOO_LARGE') {
        return sendJson(res, 413, { error: '圖片或影片檔案過大（圖片上限 20MB、影片上限 55MB）' });
      }
      if (err.message === 'UNSUPPORTED_MEDIA') {
        return sendJson(res, 400, { error: '不支援的媒體格式，請上傳 PNG/JPG/WebP/GIF 或 MP4/WebM/MOV 影片' });
      }
      return sendJson(res, 400, { error: '發布失敗，請檢查輸入內容' });
    }
  }

  const hubCopyMatch = pathname.match(/^\/api\/hub\/(education|other)\/([^/]+)\/copy$/);
  if (hubCopyMatch && method === 'POST') {
    const [, section, rawId] = hubCopyMatch;
    const id = decodeURIComponent(rawId);
    const db = loadDb();
    const item = (db[section] || []).find((i) => i.id === id);
    if (!item) return sendJson(res, 404, { error: '找不到此項目' });
    item.copies = (item.copies || 0) + 1;
    saveDb(db);
    return sendJson(res, 200, { id: item.id, copies: item.copies });
  }

  const hubItemMatch = pathname.match(/^\/api\/hub\/(education|other)\/([^/]+)$/);
  if (hubItemMatch && method === 'DELETE') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    const [, section, rawId] = hubItemMatch;
    const id = decodeURIComponent(rawId);
    const db = loadDb();
    const idx = (db[section] || []).findIndex((i) => i.id === id);
    if (idx === -1) return sendJson(res, 404, { error: '找不到此項目' });
    const [removed] = db[section].splice(idx, 1);
    saveDb(db);
    safeUnlinkPublic(removed.mediaUrl);
    return sendJson(res, 200, { deleted: id });
  }

  // ==================== ADMIN AUTH & CATEGORIES ====================
  if (pathname === '/api/admin/me' && method === 'GET') {
    return sendJson(res, 200, {
      authenticated: Boolean(session),
      username: session ? session.username : null,
    });
  }

  if (pathname === '/api/admin/login' && method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      const db = loadDb();
      const computed = hashPassword(password, db.admin.salt);
      const validUser = username === db.admin.username;
      const validPass = crypto.timingSafeEqual(
        Buffer.from(computed, 'hex'),
        Buffer.from(db.admin.passwordHash, 'hex')
      );
      if (!validUser || !validPass) {
        return sendJson(res, 401, { error: '帳號或密碼錯誤' });
      }
      const token = crypto.randomBytes(24).toString('hex');
      sessions.set(token, { username: db.admin.username, createdAt: Date.now() });
      return sendJson(
        res,
        200,
        { authenticated: true, username: db.admin.username },
        { 'Set-Cookie': `prompt_admin_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400` }
      );
    } catch {
      return sendJson(res, 400, { error: '登入請求格式錯誤' });
    }
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    if (session) sessions.delete(session.token);
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': 'prompt_admin_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' }
    );
  }

  if (pathname === '/api/categories' && method === 'POST') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const icon = String(body.icon || '🏷️').trim();
      const description = String(body.description || '').trim();
      if (!name) return sendJson(res, 400, { error: '請輸入分類名稱' });
      const db = loadDb();
      const newCat = { id: `cat-${Date.now()}`, name, icon, description };
      db.categories.push(newCat);
      saveDb(db);
      return sendJson(res, 201, { category: newCat });
    } catch {
      return sendJson(res, 400, { error: '新增分類失敗' });
    }
  }

  const catMatch = pathname.match(/^\/api\/categories\/([^/]+)$/);
  if (catMatch && method === 'DELETE') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    const id = decodeURIComponent(catMatch[1]);
    const db = loadDb();
    if (db.categories.length <= 1) return sendJson(res, 400, { error: '至少需要保留一個分類' });
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) return sendJson(res, 404, { error: '找不到此分類' });
    db.categories.splice(idx, 1);
    const fallbackId = db.categories[0].id;
    db.prompts.forEach((p) => {
      if (p.categoryId === id) p.categoryId = fallbackId;
    });
    saveDb(db);
    return sendJson(res, 200, { deleted: id, fallbackId });
  }

  if (pathname === '/api/admin/password' && method === 'PUT') {
    if (!session) return sendJson(res, 401, { error: '需要管理者權限' });
    try {
      const body = await readJsonBody(req);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) return sendJson(res, 400, { error: '新密碼至少需要 6 個字元' });
      const db = loadDb();
      const computed = hashPassword(currentPassword, db.admin.salt);
      const validPass = crypto.timingSafeEqual(
        Buffer.from(computed, 'hex'),
        Buffer.from(db.admin.passwordHash, 'hex')
      );
      if (!validPass) return sendJson(res, 401, { error: '目前密碼不正確' });
      const newSalt = crypto.randomBytes(16).toString('hex');
      db.admin.salt = newSalt;
      db.admin.passwordHash = hashPassword(newPassword, newSalt);
      saveDb(db);
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 400, { error: '修改密碼失敗' });
    }
  }

  return sendJson(res, 404, { error: 'API 路徑不存在' });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
    } else {
      serveStatic(req, res, urlObj.pathname);
    }
  } catch (err) {
    console.error('Server error:', err);
    sendJson(res, 500, { error: '伺服器內部錯誤' });
  }
});

loadDb();

server.listen(PORT, () => {
  console.log(`LIN HOME Platform Server running at http://localhost:${PORT}`);
});
