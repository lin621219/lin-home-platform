# LIN HOME 分享平台 — Google 試算表＋雲端硬碟免費上線教學

本教學將帶你用 **0 元、免綁信用卡** 的方式，把整個 **LIN HOME 分享平台** 的資料庫搬到你的 **Google 試算表（Google Sheets）**，並將所有上傳的圖片、影片、AI SKILL 壓縮檔（ZIP）自動存到你的 **Google 雲端硬碟（Google Drive）**！

---

## 步驟一：建立 Google 試算表與 Apps Script 後端

1. 登入你的 Google 帳號，前往 [Google 試算表 (sheets.google.com)](https://sheets.google.com)，點選「**空白試算表**」。
2. 將試算表命名為：`LIN HOME 分享平台資料庫`。
3. 點選上方選單：**擴充功能 → Apps Script**，會開啟程式編輯器。
4. 將預設的 `Code.gs` 內容全選刪除，複製並貼上本專案中的：
   - `google-apps-script/Code.gs`
5. 在左側「檔案」旁按 **`＋` → 指令碼**，新增一個檔案並命名為 `SeedData`（會自動變成 `SeedData.gs`），複製並貼上本專案中的：
   - `google-apps-script/SeedData.gs`
6. 按下 **`Ctrl + S`** 存檔。

---

## 步驟二：一鍵初始化所有工作表、雲端硬碟與 123 款預設資料

1. 在 Apps Script 編輯器上方工具列的函式下拉選單，選擇 **`setupAndSeed`**。
2. 點選 **「執行」**。
3. 首次執行會跳出權限視窗：
   - 點「審查權限」→ 選你的 Google 帳號
   - 若出現「Google 尚未驗證這個應用程式」，請點左下角「**進階**」→「**前往...（不安全）**」→「**允許**」。
4. 執行完成後（約 3–5 秒），回到你的 Google 試算表看看，會發現已自動建立好 6 個分頁：
   - `Categories`（10 大分類）
   - `PhotoPrompts`（123 款 AI 照片風格提示詞）
   - `Skills`（AI SKILL 技能清單）
   - `Education`（教育應用教材提示詞）
   - `Other`（其他應用類別分享）
   - `Admin`（預設管理者帳號 `admin` / 密碼 `admin12345`，採加鹽雜湊儲存）
5. 同時在你的 Google 雲端硬碟根目錄會自動建立 **`LIN_HOME_Uploads`** 資料夾（內含 `photos`、`skills_zip`、`media`），日後大家上傳的檔案都會直接存在這裡！

---

## 步驟三：部署為「網頁應用程式」取得 API 網址

1. 在 Apps Script 右上角點選 **「部署」→「新增部署作業」**。
2. 點選左上角齒輪圖示 → 選擇 **「網頁應用程式」**。
3. 欄位設定：
   - **說明**：`LIN HOME API v1`
   - **執行身分**：**我**
   - **誰可以存取**：**所有人**
4. 點選 **「部署」**，複製產生的 **網頁應用程式網址**（格式為 `https://script.google.com/macros/s/AKfycb.../exec`）。

---

## 步驟四：將網址貼入前端並免費託管網站

1. 打開本專案的 `public/api-config.js`，把剛剛複製的網址貼進這一行：
   ```js
   window.LIN_HOME_GAS_URL = 'https://script.google.com/macros/s/你的部署ID/exec';
   ```
2. 存檔後，前端全站就會自動切換為連接你的 Google 試算表與 Google 雲端硬碟！（你也可以先在本機 http://localhost:3000 重新整理立即測試！）
3. **免費發布網站給大家存取（二選一，皆免費）**：
   - **最簡單 — Netlify Drop**：前往 [app.netlify.com/drop](https://app.netlify.com/drop)，直接把整個 `public` 資料夾拖曳進去，10 秒即獲得公開 HTTPS 網址！
   - **GitHub Pages**：將 `public/` 內的檔案推上 GitHub 專案，在 Settings → Pages 啟用即可獲得免費網址。

---

## 注意事項與小技巧
- **單檔大小提醒**：Google Apps Script 單次 POST 上傳建議圖片／ZIP／短影片在 **15MB–25MB** 以內最穩定；若要放較長的高畫質教學影片，也可先將影片放到 Google Drive 或 YouTube，再貼連結。
- **隨時直接管理資料**：你可以直接在「系統管理區」網頁操作，也可以直接打開你的 Google 試算表查看或備份所有文字資料！
