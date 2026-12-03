# LIN HOME 分享平台

日系粉彩繪本＋指南針動態風格的 AI 提示詞、Skill 與教育應用分享平台。

## 五大主題專區
1. **AI照片風格提示詞庫**（`public/photo-prompts.html`）：10 大分類、123 款精選風格提示詞，含縮圖範例、一鍵複製、詳情檢視與上傳新增。
2. **AI SKILL 技能分享區**（`public/skills.html`）：支援多檔案上傳、自動打包並一鍵下載 ZIP 檔。
3. **教育應用教材提示詞**（`public/education.html`）：支援上傳圖片或教學影片與一鍵複製提示詞。
4. **其他應用類別分享**（`public/other.html`）：跨領域 AI 應用、圖片／影片上傳與提示詞複製。
5. **系統管理區**（`public/admin.html`）：預設管理者帳號 `admin` / 密碼 `admin12345`。

## 本機啟動
```bash
node server.js
# 開啟 http://localhost:3000
```

## 串接 Google 試算表＋雲端硬碟（免費雲端資料庫）
請參考 [GOOGLE_DEPLOY_GUIDE.md](./GOOGLE_DEPLOY_GUIDE.md)，部署完成後將 Apps Script 網址填入 `public/api-config.js` 的 `window.LIN_HOME_GAS_URL` 即可！
