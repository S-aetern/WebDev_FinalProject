# 🎲 占地魔方

## 1. 專案簡介
「占地魔方」是一款結合 **3×3 魔術方塊空間旋轉** 與 **井字遊戲（OOXX）連線策略** 的雙人對戰全端網頁應用程式。
* **核心玩法**：玩家 O 與玩家 X 輪流行動，每回合需依序執行「**步驟 1：選格占地**」與「**步驟 2：旋轉魔方**」。當任一面連成 3 連線時該面立即鎖定歸屬（後續禁止佔領該面，且禁止執行會破壞已鎖定連線的轉動）。率先鎖定 **3 個面** 或佔滿 54 格時佔領最多面者獲勝。
* **全端功能**：支援雙人記名註冊與 JWT 身份驗證、對戰結算自動重算勝率、全局勝率排行榜篩選、個人顯示名稱修改與歷史戰績管理。

---

## 2. 系統架構圖
```mermaid
graph LR
    Client["前端瀏覽器 (HTML5 / CSS3 / Vanilla JS)"] -->|RESTful API + JWT (Fetch)| Server["後端伺服器 (Node.js + Express.js)"]
    Server -->|Mongoose ODM| DB[("MongoDB Atlas 雲端資料庫")]
    GitHub["GitHub Repository (Feature Branch + PR)"] -->|CI/CD 自動部署| Render["Render 雲端託管平台"]
```

---

## 3. 環境設定與本機啟動步驟
### 前置需求
* Node.js >= 18.0.0
* MongoDB Atlas 帳號與資料庫連線字串

### 安裝與執行
1. 複製專案並安裝依賴套件：
   ```bash
   git clone <你的_GitHub_Repo_網址>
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
* **使用工具**：Google Gemini / AI 程式開發助手
* **輔助環節與驗證方式**：
  1. **演算法設計**：協助建立 3×3 魔方六面展開資料結構、相鄰邊緣 12 格連動置換表，以及「模擬試轉保護已鎖定連線」的邏輯驗證。
  2. **前後端架構與 API**：協助規劃 Express.js RESTful API 路由、Mongoose 關聯 Schema 與前端 Fetch 非同步串接，並經由本機實測與邊界案例測試確認無誤。
