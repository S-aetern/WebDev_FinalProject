# 🎲 占地魔方

## 1. 專案簡介
這是一款結合3×3魔術方塊空間旋轉與井字遊戲的單機雙人對戰遊戲。
* **核心玩法**：兩位玩家輪流行動，每回合需依序執行「步驟1：選格占地」與「步驟 2：旋轉魔方」。當任一面連線時該面立即鎖定歸屬（後續禁止佔領該面，且禁止執行會破壞連線的轉動）。鎖定3個面或佔滿時，佔領最多面者獲勝。
* **後端功能**：支援記名註冊與JWT身份驗證、對戰結算自動重算勝率、勝率排行榜更新。

---

## 2. 系統架構圖
WebDev_FinalProject<br>
|-node_modules<br>
|-public<br>
|&emsp;|-index.html<br>
|&emsp;|-game.html<br>
|&emsp;|-ranking.html<br>
|&emsp;|-style.css<br>
|&emsp;|-cube.css<br>
|&emsp;|-gameUI.js<br>
|&emsp;'-cubeEngine.js<br>
|-.env<br>
|-.gitignore<br>
|-server.js<br>
|-models.js<br>
|-package.json<br>
'-package-lock.json

---

## 3. 環境設定與本機啟動步驟

### 已架設在Reander上
網址:https://ooxxcube.onrender.com
---
### 本地端前置需求
* Node.js >= 18.0.0
* MongoDB Atlas

### 安裝與執行
1. 複製專案並安裝依賴套件：
   ```bash
   git clone https://github.com/S-aetern/WebDev_FinalProject
   cd occupy-cube
   npm install
   ```
2. 在專案根目錄建立 `.env` 檔案並填入環境變數：
   ```env
   PORT=3000
   MONGO_URI=mongodb+srv://<你的資料庫帳號>:<你的密碼>@<你的叢集網址>/occupyCube?retryWrites=true&w=majority
   JWT_SECRET=your_jwt_secret_key
   ```
3. 啟動伺服器：
   ```bash
   npm start
   ```
4. 開啟瀏覽器造訪 `http://localhost:3000` 即可開始使用。

---

## 4. API 文件摘要

| HTTP 方法 | 端點路徑 | 權限需求 | 功能說明 |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | 公開 | 註冊新玩家帳號（含自訂顯示名稱）並核發 JWT |
| `POST` | `/api/auth/login` | 公開 | 驗證帳號密碼並回傳 JWT 憑證 |
| `GET` | `/api/users/leaderboard` | 公開 | 取得依勝率降冪排序之玩家排行榜（支援 `minGames` 篩選） |
| `PATCH` | `/api/users/profile` | 需 JWT | 修改當前登入玩家的排行榜顯示名稱 |
| `POST` | `/api/matches` | 需 JWT | 寫入對戰結算紀錄並自動重算雙方勝敗場與勝率 |
| `GET` | `/api/matches/my` | 需 JWT | 查詢個人歷史對戰紀錄（關聯顯示雙方玩家名稱） |
| `DELETE` | `/api/matches/:id` | 需 JWT | 刪除指定對戰紀錄並回溯重算雙方勝率 |
| `GET/POST/PUT/DELETE` | `/api/comments` | 讀取公開 / 其餘需 JWT | 戰術留言板完整 CRUD 操作 |

---

## 5. 資料庫 Schema 關聯設計（MongoDB Atlas）
* **`Users`**：儲存 `username`、`displayName`、`passwordHash`、`wins`、`losses`、`draws`、`winRate`。
* **`Matches`**：透過 `ObjectId` 關聯引用 `Users`（`playerO`、`playerX`），記錄 `winner`、`oLockedCount`、`xLockedCount`、`totalTurns`。
* **`Comments`**：透過 `ObjectId` 關聯引用 `Users`（`author`）與 `Matches`（`match`），記錄戰術討論內容。

---

## 6. AI 工具使用說明
* **使用工具**：Google Gemini
* **使用方式**：
  1. **程式生成**：實話說，幾乎所有，我只有DEBUG和改文字有親自改到程式碼，其餘更動以AI對話更改。協助建立3×3魔方六面展開資料結構、相鄰邊緣12格連動置換表，以及「模擬試轉保護已鎖定連線」的邏輯驗證。
  2. **後端架構**：規劃後端架構、生成server.js等候端檔案、輔助我連結Mongodb與上傳Render。
