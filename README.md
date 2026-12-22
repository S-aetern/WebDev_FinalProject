# 占地魔方

## 1. 專案簡介
這是一款結合3×3魔術方塊空間旋轉與井字遊戲的單機雙人對戰遊戲。
* **核心玩法**：兩位玩家輪流行動，每回合需依序執行「步驟1：選格占地」與「步驟 2：旋轉魔方」。當任一面連線時該面立即鎖定歸屬（後續禁止佔領該面，且禁止執行會破壞連線的轉動）。鎖定3個面或佔滿時，佔領最多面者獲勝。
* **後端功能**：支援記名註冊與JWT身份驗證、對戰結算自動重算勝率、勝率排行榜更新。

---
## 2. 前端架構設計
* index.html: 遊戲首頁
* game.html: 遊玩頁面
* ranking.html: 排行榜
* style.css: 共用外觀 (AI告訴我可以加一個共同外觀設定的檔案)
* cube.css: 魔方外觀
* cubeEngine.js: 魔方OOXX的遊戲功能，井字遊戲和魔術方塊轉動玩法，以及鎖定。
* gameUI.js: 遊戲畫面互動，登錄


---
## 3. 系統架構圖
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

## 3. 成果

已架設在Reander上
網址:https://ooxxcube.onrender.com

---

## 4. AI 工具使用說明
* **使用工具**：Google Gemini
* **使用方式**：
  1. 程式生成：老師很對不起，實話說，幾乎所有程式，我只有DEBUG和改文字有親自改到程式碼，其餘更動以AI對話更改。協助建立3×3魔方六面展開資料結構、相鄰邊緣12格連動置換表，以及「模擬試轉保護已鎖定連線」的邏輯驗證。
  2. 後端架構：規劃後端架構、生成server.js等後端檔案。我連結Mongodb與上傳Render時，遇到問題有問他。
