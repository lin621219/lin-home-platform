/**
 * LIN HOME 分享平台 — Google Sheets + Google Drive 後端 (Google Apps Script)
 *
 * 使用方式：
 * 1. 建立一個新的 Google 試算表，點選「擴充功能 → Apps Script」
 * 2. 將本檔案貼入 Code.gs，並新增 SeedData.gs 貼入初始資料
 * 3. 先在編輯器上方選擇「setupAndSeed」並點擊「執行」完成授權與建表
 * 4. 點擊右上角「部署 → 新增部署作業 → 類型選『網頁應用程式』」
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 5. 複製部署後的網址，貼入網站的 public/api-config.js 即可上線！
 */

var DRIVE_ROOT_NAME = 'LIN_HOME_Uploads';
var SESSION_TTL_MS = 24 * 60 * 60 * 1000;

var SHEETS = {
  CATEGORIES: 'Categories',
  PROMPTS: 'PhotoPrompts',
  SKILLS: 'Skills',
  EDUCATION: 'Education',
  OTHER: 'Other',
  ADMIN: 'Admin',
};

function getSS() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sha256Hex(str) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8);
  return bytes
    .map(function (b) {
      var v = b < 0 ? b + 256 : b;
      return (v < 16 ? '0' : '') + v.toString(16);
    })
    .join('');
}

function getOrCreateFolder(parent, name) {
  var it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  var folder = parent ? parent.createFolder(name) : DriveApp.createFolder(name);
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return folder;
}

function getUploadFolders() {
  var root = getOrCreateFolder(null, DRIVE_ROOT_NAME);
  return {
    root: root,
    photos: getOrCreateFolder(root, 'photos'),
    skills: getOrCreateFolder(root, 'skills_zip'),
    media: getOrCreateFolder(root, 'media'),
  };
}

function ensureSheet(name, headers) {
  var ss = getSS();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}

/**
 * 首次建置請執行此函式：自動建立全部工作表、雲端硬碟資料夾、管理者帳號與 123 筆預設資料
 */
function setupAndSeed() {
  getUploadFolders();

  var shCat = ensureSheet(SHEETS.CATEGORIES, ['id', 'name', 'icon', 'description']);
  var shPrompts = ensureSheet(SHEETS.PROMPTS, [
    'id', 'title', 'categoryId', 'summary', 'promptText', 'tips', 'aspectRatio',
    'tagsJson', 'imageUrl', 'author', 'sourceName', 'sourceTitle', 'sourceUrl',
    'imageCredit', 'copies', 'createdAt'
  ]);
  var shSkills = ensureSheet(SHEETS.SKILLS, [
    'id', 'title', 'category', 'summary', 'promptText', 'author', 'tagsJson',
    'filesJson', 'zipFileId', 'zipUrl', 'zipSize', 'downloads', 'createdAt'
  ]);
  var shEdu = ensureSheet(SHEETS.EDUCATION, [
    'id', 'title', 'category', 'summary', 'promptText', 'tips',
    'mediaType', 'mediaUrl', 'driveFileId', 'author', 'tagsJson', 'copies', 'createdAt'
  ]);
  var shOther = ensureSheet(SHEETS.OTHER, [
    'id', 'title', 'category', 'summary', 'promptText', 'tips',
    'mediaType', 'mediaUrl', 'driveFileId', 'author', 'tagsJson', 'copies', 'createdAt'
  ]);
  var shAdmin = ensureSheet(SHEETS.ADMIN, ['username', 'salt', 'passwordHash']);

  // Default admin: admin / admin12345
  if (shAdmin.getLastRow() < 2) {
    var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    var hash = sha256Hex(salt + ':admin12345');
    shAdmin.appendRow(['admin', salt, hash]);
  }

  // Seed initial 10 categories + 123 prompts if SeedData.gs is present and sheets are empty
  if (typeof getSeedData === 'function') {
    var seed = getSeedData();
    if (shCat.getLastRow() < 2 && seed.categories && seed.categories.length) {
      var catRows = seed.categories.map(function (c) {
        return [c.id, c.name, c.icon || '🏷️', c.description || ''];
      });
      shCat.getRange(2, 1, catRows.length, 4).setValues(catRows);
    }
    if (shPrompts.getLastRow() < 2 && seed.prompts && seed.prompts.length) {
      var pRows = seed.prompts.map(function (p) {
        return [
          p.id, p.title, p.categoryId, p.summary || '', p.promptText || '', p.tips || '',
          p.aspectRatio || '3:4', JSON.stringify(p.tags || []), p.imageUrl || '',
          p.author || '', p.sourceName || '', p.sourceTitle || '', p.sourceUrl || '',
          p.imageCredit || '', p.copies || 0, p.createdAt || new Date().toISOString()
        ];
      });
      shPrompts.getRange(2, 1, pRows.length, 16).setValues(pRows);
    }
  }

  // Seed starter Education & Other items if empty
  if (shEdu.getLastRow() < 2) {
    shEdu.appendRow([
      'edu-starter-1', '互動式視覺概念圖解教材生成', '課堂簡報與圖解',
      '將複雜課本原理轉換為學生一眼看懂的分步驟圖解說明與互動提問。',
      '請扮演資深自然科教師，針對「光合作用的光反應與碳反應」設計圖文並茂的課堂解說教材，含生活化類比、三步驟對照表、常見迷思澄清與 3 題互動選擇題。',
      '可將主題替換成任何學科單元與年級。', 'none', '', '', 'LIN HOME 教育精選',
      JSON.stringify(['教材設計', '概念圖解']), 0, new Date().toISOString()
    ]);
  }
  if (shOther.getLastRow() < 2) {
    shOther.appendRow([
      'other-starter-1', '會議錄音逐字稿轉行動清單與決議摘要', '辦公效率與自動化',
      '快速從冗長會議紀錄中提煉重點決議、待辦事項、負責人與截止日表格。',
      '請將以下會議紀錄整理為結構化 Markdown 摘要：1. 核心結論 2. 決議事項 3. 行動項目表格（待辦｜負責人｜期限｜優先度）4. 下次追蹤議題。',
      '搭配語音轉文字工具使用效率最高。', 'none', '', '', 'LIN HOME 精選',
      JSON.stringify(['會議摘要', '辦公效率']), 0, new Date().toISOString()
    ]);
  }

  Logger.log('LIN HOME Google 資料庫初始化完成！');
}

// ==================== Sheet Helpers ====================
function sheetToObjects(sheetName) {
  var sh = getSS().getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getDataRange().getValues();
  var headers = values[0];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row[0] && row[0] !== 0) continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    out.push(obj);
  }
  return out;
}

function findRowIndexById(sheetName, id) {
  var sh = getSS().getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return -1;
  var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2; // 1-based sheet row
  }
  return -1;
}

function safeParseJson(str, fallback) {
  try { return JSON.parse(str); } catch (e) { return fallback; }
}

function formatPromptRow(r) {
  return {
    id: String(r.id),
    title: String(r.title || ''),
    categoryId: String(r.categoryId || ''),
    summary: String(r.summary || ''),
    promptText: String(r.promptText || ''),
    tips: String(r.tips || ''),
    aspectRatio: String(r.aspectRatio || '3:4'),
    tags: safeParseJson(r.tagsJson, []),
    imageUrl: String(r.imageUrl || ''),
    author: String(r.author || ''),
    sourceName: String(r.sourceName || ''),
    sourceTitle: String(r.sourceTitle || ''),
    sourceUrl: String(r.sourceUrl || ''),
    imageCredit: String(r.imageCredit || ''),
    copies: Number(r.copies || 0),
    createdAt: String(r.createdAt || ''),
  };
}

function formatSkillRow(r) {
  return {
    id: String(r.id),
    title: String(r.title || ''),
    category: String(r.category || '通用技能'),
    summary: String(r.summary || ''),
    promptText: String(r.promptText || ''),
    author: String(r.author || ''),
    tags: safeParseJson(r.tagsJson, []),
    files: safeParseJson(r.filesJson, []),
    zipPath: String(r.zipUrl || ''),
    zipUrl: String(r.zipUrl || ''),
    zipSize: Number(r.zipSize || 0),
    downloads: Number(r.downloads || 0),
    createdAt: String(r.createdAt || ''),
  };
}

function formatHubRow(r) {
  return {
    id: String(r.id),
    title: String(r.title || ''),
    category: String(r.category || ''),
    summary: String(r.summary || ''),
    promptText: String(r.promptText || ''),
    tips: String(r.tips || ''),
    mediaType: String(r.mediaType || 'none'),
    mediaUrl: String(r.mediaUrl || ''),
    author: String(r.author || ''),
    tags: safeParseJson(r.tagsJson, []),
    copies: Number(r.copies || 0),
    createdAt: String(r.createdAt || ''),
  };
}

// ==================== Auth Helpers ====================
function getSession(token) {
  if (!token) return null;
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('SESS_' + token);
  if (!raw) return null;
  var data = safeParseJson(raw, null);
  if (!data || Date.now() - data.createdAt > SESSION_TTL_MS) {
    props.deleteProperty('SESS_' + token);
    return null;
  }
  return data;
}

function createSession(username) {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  PropertiesService.getScriptProperties().setProperty(
    'SESS_' + token,
    JSON.stringify({ username: username, createdAt: Date.now() })
  );
  return token;
}

// ==================== Drive Upload Helpers ====================
function saveDataUrlToDrive(dataUrl, folder, prefix) {
  var match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('不支援的檔案編碼格式');
  var mime = match[1];
  var bytes = Utilities.base64Decode(match[2]);
  var ext = mime.split('/')[1] || 'bin';
  if (ext === 'jpeg') ext = 'jpg';
  if (ext === 'quicktime') ext = 'mov';
  var fileName = prefix + '-' + Date.now() + '.' + ext;
  var blob = Utilities.newBlob(bytes, mime, fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var id = file.getId();
  var isVideo = mime.indexOf('video/') === 0;
  var url = isVideo
    ? 'https://drive.google.com/uc?export=download&id=' + id
    : 'https://lh3.googleusercontent.com/d/' + id;
  return { fileId: id, url: url, mediaType: isVideo ? 'video' : 'image', size: bytes.length };
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ==================== HTTP GET ====================
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'overview';
    var token = (e && e.parameter && e.parameter.token) || '';
    var sess = getSession(token);

    if (action === 'overview') {
      return jsonOut({
        counts: {
          photoPrompts: sheetToObjects(SHEETS.PROMPTS).length,
          photoCategories: sheetToObjects(SHEETS.CATEGORIES).length,
          skills: sheetToObjects(SHEETS.SKILLS).length,
          education: sheetToObjects(SHEETS.EDUCATION).length,
          other: sheetToObjects(SHEETS.OTHER).length,
        },
        admin: { authenticated: !!sess, username: sess ? sess.username : null },
      });
    }

    if (action === 'prompts') {
      return jsonOut({
        categories: sheetToObjects(SHEETS.CATEGORIES),
        prompts: sheetToObjects(SHEETS.PROMPTS).map(formatPromptRow),
      });
    }

    if (action === 'skills') {
      return jsonOut({
        skills: sheetToObjects(SHEETS.SKILLS).map(formatSkillRow),
      });
    }

    if (action === 'hub') {
      var sec = e.parameter.section === 'other' ? SHEETS.OTHER : SHEETS.EDUCATION;
      return jsonOut({ items: sheetToObjects(sec).map(formatHubRow) });
    }

    if (action === 'admin_me') {
      return jsonOut({ authenticated: !!sess, username: sess ? sess.username : null });
    }

    return jsonOut({ error: '未知的 action' });
  } catch (err) {
    return jsonOut({ error: String(err.message || err) });
  }
}

// ==================== HTTP POST ====================
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = body.action || '';
    var sess = getSession(body.token || '');

    // --- Admin Login / Logout / Password ---
    if (action === 'admin_login') {
      var admins = sheetToObjects(SHEETS.ADMIN);
      var a = admins[0];
      if (!a || String(body.username).trim() !== String(a.username)) {
        return jsonOut({ error: '帳號或密碼錯誤', status: 401 });
      }
      var computed = sha256Hex(a.salt + ':' + String(body.password || ''));
      if (computed !== String(a.passwordHash)) {
        return jsonOut({ error: '帳號或密碼錯誤', status: 401 });
      }
      var newToken = createSession(a.username);
      return jsonOut({ authenticated: true, username: a.username, token: newToken });
    }

    if (action === 'admin_logout') {
      if (body.token) PropertiesService.getScriptProperties().deleteProperty('SESS_' + body.token);
      return jsonOut({ ok: true });
    }

    if (action === 'admin_password') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var shAdmin = getSS().getSheetByName(SHEETS.ADMIN);
      var a = sheetToObjects(SHEETS.ADMIN)[0];
      if (sha256Hex(a.salt + ':' + String(body.currentPassword || '')) !== String(a.passwordHash)) {
        return jsonOut({ error: '目前密碼不正確', status: 401 });
      }
      var newSalt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
      var newHash = sha256Hex(newSalt + ':' + String(body.newPassword || ''));
      shAdmin.getRange(2, 2, 1, 2).setValues([[newSalt, newHash]]);
      return jsonOut({ ok: true });
    }

    // --- Photo Prompts: Create / Copy / Update / Delete ---
    if (action === 'prompt_create') {
      var folders = getUploadFolders();
      var imgUrl = body.imageUrl || '';
      if (body.imageData && String(body.imageData).indexOf('data:image/') === 0) {
        imgUrl = saveDataUrlToDrive(body.imageData, folders.photos, 'photo').url;
      }
      var id = 'style-' + Date.now();
      var tags = Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(/[,，、\s]+/).filter(Boolean);
      var sh = getSS().getSheetByName(SHEETS.PROMPTS);
      var now = new Date().toISOString();
      var row = [
        id, body.title, body.categoryId, body.summary || String(body.promptText || '').slice(0, 60),
        body.promptText, body.tips || '', body.aspectRatio || '3:4', JSON.stringify(tags),
        imgUrl, body.author || '社群分享', '', '', '', '', 0, now
      ];
      sh.insertRowBefore(2);
      sh.getRange(2, 1, 1, 16).setValues([row]);
      return jsonOut({ prompt: formatPromptRow({
        id: row[0], title: row[1], categoryId: row[2], summary: row[3], promptText: row[4],
        tips: row[5], aspectRatio: row[6], tagsJson: row[7], imageUrl: row[8], author: row[9],
        copies: 0, createdAt: now
      }) });
    }

    if (action === 'prompt_copy') {
      var rIdx = findRowIndexById(SHEETS.PROMPTS, body.id);
      if (rIdx === -1) return jsonOut({ error: '找不到提示詞' });
      var sh = getSS().getSheetByName(SHEETS.PROMPTS);
      var cur = Number(sh.getRange(rIdx, 15).getValue() || 0) + 1;
      sh.getRange(rIdx, 15).setValue(cur);
      return jsonOut({ id: body.id, copies: cur });
    }

    if (action === 'prompt_update') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var rIdx = findRowIndexById(SHEETS.PROMPTS, body.id);
      if (rIdx === -1) return jsonOut({ error: '找不到提示詞' });
      var sh = getSS().getSheetByName(SHEETS.PROMPTS);
      var curRow = sh.getRange(rIdx, 1, 1, 16).getValues()[0];
      var imgUrl = curRow[8];
      if (body.imageData && String(body.imageData).indexOf('data:image/') === 0) {
        imgUrl = saveDataUrlToDrive(body.imageData, getUploadFolders().photos, 'photo').url;
      }
      var tags = typeof body.tags === 'string'
        ? body.tags.split(/[,，、\s]+/).filter(Boolean)
        : safeParseJson(curRow[7], []);
      curRow[1] = body.title !== undefined ? body.title : curRow[1];
      curRow[2] = body.categoryId || curRow[2];
      curRow[3] = body.summary !== undefined ? body.summary : curRow[3];
      curRow[4] = body.promptText !== undefined ? body.promptText : curRow[4];
      curRow[5] = body.tips !== undefined ? body.tips : curRow[5];
      curRow[6] = body.aspectRatio || curRow[6];
      curRow[7] = JSON.stringify(tags);
      curRow[8] = imgUrl;
      curRow[9] = body.author !== undefined ? body.author : curRow[9];
      sh.getRange(rIdx, 1, 1, 16).setValues([curRow]);
      return jsonOut({ prompt: formatPromptRow({
        id: curRow[0], title: curRow[1], categoryId: curRow[2], summary: curRow[3], promptText: curRow[4],
        tips: curRow[5], aspectRatio: curRow[6], tagsJson: curRow[7], imageUrl: curRow[8], author: curRow[9],
        sourceName: curRow[10], sourceTitle: curRow[11], sourceUrl: curRow[12], imageCredit: curRow[13],
        copies: curRow[14], createdAt: curRow[15]
      }) });
    }

    if (action === 'prompt_delete') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var rIdx = findRowIndexById(SHEETS.PROMPTS, body.id);
      if (rIdx > -1) getSS().getSheetByName(SHEETS.PROMPTS).deleteRow(rIdx);
      return jsonOut({ deleted: body.id });
    }

    // --- Categories ---
    if (action === 'category_create') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var cat = { id: 'cat-' + Date.now(), name: body.name, icon: body.icon || '🏷️', description: body.description || '' };
      getSS().getSheetByName(SHEETS.CATEGORIES).appendRow([cat.id, cat.name, cat.icon, cat.description]);
      return jsonOut({ category: cat });
    }

    if (action === 'category_delete') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var rIdx = findRowIndexById(SHEETS.CATEGORIES, body.id);
      if (rIdx > -1) getSS().getSheetByName(SHEETS.CATEGORIES).deleteRow(rIdx);
      var remain = sheetToObjects(SHEETS.CATEGORIES);
      return jsonOut({ deleted: body.id, fallbackId: remain[0] ? remain[0].id : '' });
    }

    // --- AI Skills (Auto ZIP to Google Drive!) ---
    if (action === 'skill_create') {
      var files = body.files || [];
      if (!files.length) return jsonOut({ error: '請至少上傳一個檔案' });
      var folders = getUploadFolders();
      var id = 'skill-' + Date.now();
      var fileMeta = [];
      var zipBlob;

      if (files.length === 1 && /\.zip$/i.test(files[0].name || '')) {
        var b64 = String(files[0].dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
        var bytes = Utilities.base64Decode(b64);
        zipBlob = Utilities.newBlob(bytes, 'application/zip', (body.title || id) + '.zip');
        fileMeta.push({ name: files[0].name, size: bytes.length });
      } else {
        var blobs = files.map(function (f, idx) {
          var b64 = String(f.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
          var bytes = Utilities.base64Decode(b64);
          var fname = f.name || ('file-' + (idx + 1) + '.txt');
          fileMeta.push({ name: fname, size: bytes.length });
          return Utilities.newBlob(bytes, 'application/octet-stream', fname);
        });
        zipBlob = Utilities.zip(blobs, (body.title || id) + '.zip');
      }

      var driveFile = folders.skills.createFile(zipBlob);
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      var zipId = driveFile.getId();
      var zipUrl = 'https://drive.google.com/uc?export=download&id=' + zipId;
      var zipSize = driveFile.getSize();
      var now = new Date().toISOString();
      var tags = String(body.tags || '').split(/[,，、\s]+/).filter(Boolean);

      var sh = getSS().getSheetByName(SHEETS.SKILLS);
      sh.insertRowBefore(2);
      sh.getRange(2, 1, 1, 13).setValues([[
        id, body.title, body.category || '通用技能', body.summary || ('包含 ' + fileMeta.length + ' 個檔案'),
        body.promptText || '', body.author || '社群分享', JSON.stringify(tags),
        JSON.stringify(fileMeta), zipId, zipUrl, zipSize, 0, now
      ]]);

      return jsonOut({
        skill: {
          id: id, title: body.title, category: body.category || '通用技能',
          summary: body.summary || ('包含 ' + fileMeta.length + ' 個檔案'),
          promptText: body.promptText || '', author: body.author || '社群分享',
          tags: tags, files: fileMeta, zipPath: zipUrl, zipUrl: zipUrl,
          zipSize: zipSize, downloads: 0, createdAt: now
        }
      });
    }

    if (action === 'skill_delete') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var rIdx = findRowIndexById(SHEETS.SKILLS, body.id);
      if (rIdx > -1) {
        var sh = getSS().getSheetByName(SHEETS.SKILLS);
        var zipId = sh.getRange(rIdx, 9).getValue();
        sh.deleteRow(rIdx);
        try { if (zipId) DriveApp.getFileById(String(zipId)).setTrashed(true); } catch (e) {}
      }
      return jsonOut({ deleted: body.id });
    }

    // --- Hub (Education & Other: Image / Video + Prompt) ---
    if (action === 'hub_create') {
      var sheetName = body.section === 'other' ? SHEETS.OTHER : SHEETS.EDUCATION;
      var media = { mediaType: 'none', url: '', fileId: '' };
      if (body.mediaData) {
        media = saveDataUrlToDrive(body.mediaData, getUploadFolders().media, body.section || 'hub');
      }
      var id = (body.section || 'hub') + '-' + Date.now();
      var now = new Date().toISOString();
      var tags = String(body.tags || '').split(/[,，、\s]+/).filter(Boolean);
      var sh = getSS().getSheetByName(sheetName);
      sh.insertRowBefore(2);
      sh.getRange(2, 1, 1, 13).setValues([[
        id, body.title, body.category || '未分類', body.summary || String(body.promptText || '').slice(0, 68),
        body.promptText, body.tips || '', media.mediaType, media.url, media.fileId,
        body.author || '社群分享', JSON.stringify(tags), 0, now
      ]]);
      return jsonOut({
        item: {
          id: id, title: body.title, category: body.category || '未分類',
          summary: body.summary || String(body.promptText || '').slice(0, 68),
          promptText: body.promptText, tips: body.tips || '',
          mediaType: media.mediaType, mediaUrl: media.url,
          author: body.author || '社群分享', tags: tags, copies: 0, createdAt: now
        }
      });
    }

    if (action === 'hub_copy') {
      var sheetName = body.section === 'other' ? SHEETS.OTHER : SHEETS.EDUCATION;
      var rIdx = findRowIndexById(sheetName, body.id);
      if (rIdx === -1) return jsonOut({ error: '找不到項目' });
      var sh = getSS().getSheetByName(sheetName);
      var cur = Number(sh.getRange(rIdx, 12).getValue() || 0) + 1;
      sh.getRange(rIdx, 12).setValue(cur);
      return jsonOut({ id: body.id, copies: cur });
    }

    if (action === 'hub_delete') {
      if (!sess) return jsonOut({ error: '需要管理者權限', status: 401 });
      var sheetName = body.section === 'other' ? SHEETS.OTHER : SHEETS.EDUCATION;
      var rIdx = findRowIndexById(sheetName, body.id);
      if (rIdx > -1) {
        var sh = getSS().getSheetByName(sheetName);
        var fid = sh.getRange(rIdx, 9).getValue();
        sh.deleteRow(rIdx);
        try { if (fid) DriveApp.getFileById(String(fid)).setTrashed(true); } catch (e) {}
      }
      return jsonOut({ deleted: body.id });
    }

    return jsonOut({ error: '未知的 POST action' });
  } catch (err) {
    return jsonOut({ error: String(err.message || err) });
  }
}
