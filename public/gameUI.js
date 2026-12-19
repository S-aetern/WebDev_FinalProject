/**
 * 占地魔方 Occupy Cube — 前端全站互動與 API 串接總控 (gameUI.js)
 * 自動偵測頁面元素並初始化：
 * 1. index.html   -> 雙人玩家登入 / 註冊表單驗證、登出、快速開始跳轉
 * 2. game.html    -> 3x3 魔方渲染、先占地再轉魔方互動、結束後自動 POST 戰績更新勝率
 * 3. ranking.html -> AJAX 動態撈取勝率排行榜、篩選、修改個人暱稱 (PATCH)、刪除對戰紀錄 (DELETE)
 */

const API_BASE = window.location.port === '5500' ? 'http://localhost:8080/api' : '/api';


// ==========================================
// 1. 玩家憑證與 localStorage 狀態管理
// ==========================================
const AuthStore = {
  getPlayer(side) {
    const raw = localStorage.getItem(`occupyCube_player_${side}`);
    return raw ? JSON.parse(raw) : null;
  },
  setPlayer(side, data) {
    // data 格式: { token, user: { _id, username, displayName, wins, losses, draws, winRate } }
    localStorage.setItem(`occupyCube_player_${side}`, JSON.stringify(data));
  },
  clearPlayer(side) {
    localStorage.removeItem(`occupyCube_player_${side}`);
  },
  clearAll() {
    this.clearPlayer('O');
    this.clearPlayer('X');
  }
};

// 共用 Fetch 封裝 (自動帶入 JWT Token)
async function apiRequest(endpoint, options = {}, token = null) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `請求失敗 (${response.status})`);
  }
  return data;
}

// ==========================================
// 2. 頁面 A：遊戲大廳與雙人登錄 (index.html)
// ==========================================
function initLobbyPage() {
  const formO = document.getElementById('formO');
  if (!formO) return; // 非大廳頁面則跳過

  const sides = ['O', 'X'];

  // 更新兩張卡片的登錄狀態顯示
  function refreshLobbyUI() {
    sides.forEach(side => {
      const player = AuthStore.getPlayer(side);
      const statusEl = document.getElementById(`status${side}`);
      const loggedPanel = document.getElementById(`loggedPanel${side}`);
      const formEl = document.getElementById(`form${side}`);

      if (player && player.user) {
        statusEl.textContent = '已登錄（計入勝率）';
        statusEl.style.color = '#34d399';
        document.getElementById(`display${side}`).textContent = `${player.user.displayName} (@${player.user.username})`;
        document.getElementById(`rate${side}`).textContent = `${Number(player.user.winRate || 0).toFixed(1)}%`;
        loggedPanel.classList.remove('hidden');
        formEl.classList.add('hidden');
      } else {
        statusEl.textContent = `未登錄（訪客 ${side}）`;
        statusEl.style.color = '';
        loggedPanel.classList.add('hidden');
        formEl.classList.remove('hidden');
      }
    });
  }

  // 綁定「登入 / 註冊」分頁切換與表單送出
  sides.forEach(side => {
    const card = document.querySelector(`.auth-card[data-side="${side}"]`);
    const form = document.getElementById(`form${side}`);
    const msgEl = document.getElementById(`msg${side}`);
    const submitBtn = form.querySelector('button[type="submit"]');
    const registerFields = form.querySelectorAll('.register-only');
    let currentMode = 'login'; // 'login' | 'register'

    card.querySelectorAll('.tab-btn').forEach(tab => {
      tab.addEventListener('click', () => {
        card.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentMode = tab.dataset.mode;
        msgEl.textContent = '';

        if (currentMode === 'register') {
          registerFields.forEach(el => el.classList.remove('hidden'));
          submitBtn.textContent = `註冊並登錄玩家 ${side}`;
        } else {
          registerFields.forEach(el => el.classList.add('hidden'));
          submitBtn.textContent = `確認登錄玩家 ${side}`;
        }
      });
    });

    // 前端表單驗證與送出
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msgEl.textContent = '';

      const username = form.username.value.trim();
      const password = form.password.value;
      const displayName = form.displayName ? form.displayName.value.trim() : '';

      // 前端格式驗證
      if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) {
        msgEl.textContent = '⚠️ 帳號需為 3~16 碼英數字或底線';
        return;
      }
      if (password.length < 4) {
        msgEl.textContent = '⚠️ 密碼長度至少需 4 碼';
        return;
      }
      if (currentMode === 'register' && (displayName.length < 1 || displayName.length > 12)) {
        msgEl.textContent = '⚠️ 排行榜顯示名稱需為 1~12 個字';
        return;
      }

      // 檢查是否與另一方登入同一個帳號
      const otherSide = side === 'O' ? 'X' : 'O';
      const otherPlayer = AuthStore.getPlayer(otherSide);
      if (otherPlayer && otherPlayer.user.username === username) {
        msgEl.textContent = `⚠️ 此帳號已登錄為玩家 ${otherSide}，請使用不同帳號對戰`;
        return;
      }

      submitBtn.disabled = true;
      msgEl.textContent = '連線驗證中...';

      try {
        const endpoint = currentMode === 'register' ? '/auth/register' : '/auth/login';
        const payload = currentMode === 'register'
          ? { username, displayName, password }
          : { username, password };

        const data = await apiRequest(endpoint, {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        AuthStore.setPlayer(side, data);
        form.reset();
        msgEl.textContent = '';
        refreshLobbyUI();
      } catch (err) {
        msgEl.textContent = `❌ ${err.message}`;
      } finally {
        submitBtn.disabled = false;
      }
    });
  });

  // 登出按鈕
  document.querySelectorAll('.btn-logout').forEach(btn => {
    btn.addEventListener('click', () => {
      AuthStore.clearPlayer(btn.dataset.side);
      refreshLobbyUI();
    });
  });

  // 進入對戰室（保留已登錄玩家）
  const btnRanked = document.getElementById('btnStartRanked');
  if (btnRanked) {
    btnRanked.addEventListener('click', () => {
      window.location.href = 'game.html';
    });
  }

  // 訪客快速試玩（清除雙邊登錄並跳轉）
  const btnGuest = document.getElementById('btnQuickGuest');
  if (btnGuest) {
    btnGuest.addEventListener('click', () => {
      AuthStore.clearAll();
      window.location.href = 'game.html';
    });
  }

  refreshLobbyUI();
}

// ==========================================
// 3. 頁面 B：魔方對戰本體 (game.html)
// ==========================================
function initGamePage() {
  const cubeNetEl = document.getElementById('cubeNet');
  if (!cubeNetEl || typeof OccupyCubeEngine === 'undefined') return;

  const engine = new OccupyCubeEngine();
  const statusBannerEl = document.getElementById('statusBanner');
  const scoreOEl = document.getElementById('scoreO');
  const scoreXEl = document.getElementById('scoreX');
  const resultModalEl = document.getElementById('resultModal');

  const playerO = AuthStore.getPlayer('O');
  const playerX = AuthStore.getPlayer('X');

  document.getElementById('nameO').textContent = playerO ? playerO.user.displayName : '訪客 O';
  document.getElementById('nameX').textContent = playerX ? playerX.user.displayName : '訪客 X';

  function render() {
    const counts = engine.getLockedCounts();
    scoreOEl.textContent = counts.O;
    scoreXEl.textContent = counts.X;

    statusBannerEl.className = 'status-banner';
    if (engine.gameOver) {
      statusBannerEl.classList.add('game-over');
      statusBannerEl.textContent = engine.winner === 'DRAW'
        ? '遊戲結束：雙方平手！'
        : `遊戲結束：玩家 ${engine.winner} (${engine.winner === 'O' ? (playerO?.user.displayName || '訪客 O') : (playerX?.user.displayName || '訪客 X')}) 獲勝！`;
    } else if (engine.step === 'PLACE') {
      const currentName = engine.turn === 'O' ? (playerO?.user.displayName || '玩家 O') : (playerX?.user.displayName || '玩家 X');
      statusBannerEl.textContent = `輪到 [${currentName} (${engine.turn})] — 步驟 1/2：請點選未鎖定的空格「占地」`;
    } else {
      const currentName = engine.turn === 'O' ? (playerO?.user.displayName || '玩家 O') : (playerX?.user.displayName || '玩家 X');
      statusBannerEl.classList.add('step-rotate');
      statusBannerEl.textContent = `輪到 [${currentName} (${engine.turn})] — 步驟 2/2：請點選可轉動面的 ↺ 或 ↻「轉魔方」`;
    }

    cubeNetEl.innerHTML = '';
    for (const face of engine.faces) {
      const lockedBy = engine.locked[face];
      const canRotate = engine.canRotateFace(face);

      const wrapper = document.createElement('div');
      wrapper.className = 'face-wrapper' + (lockedBy ? ` locked-${lockedBy}` : '');
      wrapper.dataset.face = face;

      const header = document.createElement('div');
      header.className = 'face-header';
      const lockTag = lockedBy ? ` 🔒(${lockedBy})` : '';
      header.innerHTML = `<span>${engine.faceNames[face]}${lockTag}</span>`;

      const controls = document.createElement('div');
      controls.className = 'rotate-controls';

      const btnCCW = document.createElement('button');
      btnCCW.className = 'btn-rot';
      btnCCW.textContent = '↺';
      btnCCW.title = '逆時針轉動';
      btnCCW.disabled = !canRotate;
      btnCCW.onclick = () => {
        const res = engine.rotateFace(face, 'CCW');
        if (!res.ok) return alert(res.msg);
        render();
        if (engine.gameOver) handleGameOver();
      };

      const btnCW = document.createElement('button');
      btnCW.className = 'btn-rot';
      btnCW.textContent = '↻';
      btnCW.title = '順時針轉動';
      btnCW.disabled = !canRotate;
      btnCW.onclick = () => {
        const res = engine.rotateFace(face, 'CW');
        if (!res.ok) return alert(res.msg);
        render();
        if (engine.gameOver) handleGameOver();
      };

      controls.append(btnCCW, btnCW);
      header.appendChild(controls);
      wrapper.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 'face-grid';

      engine.board[face].forEach((val, idx) => {
        const cell = document.createElement('div');
        const isSelectable = !engine.gameOver && engine.step === 'PLACE' && !lockedBy && val === null;
        cell.className = 'cube-cell' + (isSelectable ? ' available' : ' disabled') + (val ? ` mark-${val}` : '');
        cell.textContent = val || '';
        if (isSelectable) {
          cell.onclick = () => {
            const res = engine.placeMark(face, idx);
            if (!res.ok) return alert(res.msg);
            render();
            if (engine.gameOver) handleGameOver();
          };
        }
        grid.appendChild(cell);
      });

      wrapper.appendChild(grid);
      cubeNetEl.appendChild(wrapper);
    }
  }

  // 對戰結束：顯示彈窗並呼叫 POST /api/matches 寫入資料庫與更新勝率
  async function handleGameOver() {
    const counts = engine.getLockedCounts();
    const titleEl = document.getElementById('resultTitle');
    const descEl = document.getElementById('resultDesc');
    const syncEl = document.getElementById('syncStatus');

    const nameO = playerO ? playerO.user.displayName : '訪客 O';
    const nameX = playerX ? playerX.user.displayName : '訪客 X';

    if (engine.winner === 'DRAW') {
      titleEl.textContent = '🤝 雙方平手！';
    } else {
      const winnerName = engine.winner === 'O' ? nameO : nameX;
      titleEl.textContent = '🏆 ' + winnerName + ' (' + engine.winner + ') 勝利！';
    }

    descEl.textContent = '鎖定面數 — ' + nameO + '：' + counts.O + ' 面 ｜ ' + nameX + '：' + counts.X + ' 面（共 ' + engine.totalTurns + ' 回合）';
    resultModalEl.classList.add('show');

    // 若至少有一方有登錄帳號，即上傳對戰結果更新勝率
    if (!playerO && !playerX) {
      syncEl.textContent = '訪客試玩模式：本局戰績不會寫入排行榜。';
      return;
    }

    syncEl.textContent = '⏳ 正在將戰績與勝率同步至雲端排行榜...';
    try {
      const token = (playerO && playerO.token) || (playerX && playerX.token);
      const result = await apiRequest('/matches', {
        method: 'POST',
        body: JSON.stringify({
          playerOId: playerO && playerO.user ? playerO.user._id : null,
          playerXId: playerX && playerX.user ? playerX.user._id : null,
          winner: engine.winner,
          oLockedCount: counts.O,
          xLockedCount: counts.X,
          totalTurns: engine.totalTurns
        })
      }, token);

      // 同步更新本地快取的勝率資訊
      if (result.updatedO && playerO) {
        AuthStore.setPlayer('O', Object.assign({}, playerO, { user: result.updatedO }));
      }
      if (result.updatedX && playerX) {
        AuthStore.setPlayer('X', Object.assign({}, playerX, { user: result.updatedX }));
      }

      syncEl.textContent = '✅ 戰績已成功寫入資料庫，排行榜勝率已更新！';
      syncEl.style.color = '#34d399';
    } catch (err) {
      syncEl.textContent = '⚠️ 戰績同步失敗（' + err.message + '），請確認後端伺服器是否啟動。';
      syncEl.style.color = '#fbbf24';
    }
  }

  const resetGame = () => {
    engine.reset();
    resultModalEl.classList.remove('show');
    render();
  };

  document.getElementById('btnRestart').onclick = resetGame;
  document.getElementById('btnPlayAgain').onclick = resetGame;

  render();
}

// ==========================================
// 4. 頁面 C：排行榜與個人戰績 CRUD (ranking.html)
// ==========================================
function initRankingPage() {
  const rankingBodyEl = document.getElementById('rankingBody');
  if (!rankingBodyEl) return;

  const filterSelectEl = document.getElementById('minGamesFilter');
  const activePlayer = AuthStore.getPlayer('O') || AuthStore.getPlayer('X');

  function createRow(cells) {
    const tr = document.createElement('tr');
    cells.forEach(c => {
      const td = document.createElement('td');
      if (c.align) td.style.textAlign = c.align;
      if (c.color) td.style.color = c.color;
      if (c.bold) td.style.fontWeight = '700';
      if (c.colspan) td.colSpan = c.colspan;
      if (c.node) td.appendChild(c.node);
      else td.textContent = c.text !== undefined ? c.text : '';
      tr.appendChild(td);
    });
    return tr;
  }

  // 載入全局勝率排行榜 (GET /api/users/leaderboard)
  async function loadLeaderboard() {
    rankingBodyEl.innerHTML = '';
    rankingBodyEl.appendChild(createRow([{ text: '載入排行榜資料中...', colspan: 6, align: 'center' }]));

    try {
      const minGames = filterSelectEl ? Number(filterSelectEl.value) : 0;
      const list = await apiRequest('/users/leaderboard?minGames=' + minGames);

      rankingBodyEl.innerHTML = '';
      if (!list.length) {
        rankingBodyEl.appendChild(createRow([{ text: '目前尚無符合條件的玩家紀錄', colspan: 6, align: 'center' }]));
        return;
      }

      list.forEach((u, index) => {
        const total = u.wins + u.losses + u.draws;
        const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '#' + (index + 1);

        const nameSpan = document.createElement('span');
        nameSpan.textContent = u.displayName + ' ';
        const subSpan = document.createElement('span');
        subSpan.style.color = '#64748b';
        subSpan.style.fontSize = '0.85rem';
        subSpan.textContent = '(@' + u.username + ')';
        nameSpan.appendChild(subSpan);

        rankingBodyEl.appendChild(createRow([
          { text: medal, bold: true },
          { node: nameSpan },
          { text: u.wins + ' 勝', color: '#34d399', bold: true },
          { text: u.losses + ' 敗 / ' + u.draws + ' 平' },
          { text: total + ' 場' },
          { text: Number(u.winRate).toFixed(1) + '%', color: '#38bdf8', bold: true }
        ]));
      });
    } catch (err) {
      rankingBodyEl.innerHTML = '';
      rankingBodyEl.appendChild(createRow([
        { text: '無法取得排行榜：' + err.message, colspan: 6, align: 'center', color: '#fb7185' }
      ]));
    }
  }

  // 若有已登錄玩家，顯示個人戰績管理區塊 (PATCH 修改名稱 + DELETE 刪除對戰紀錄)
  const profileSectionEl = document.getElementById('myProfileSection');
  if (profileSectionEl && activePlayer) {
    profileSectionEl.classList.remove('hidden');
    const nameInput = document.getElementById('editDisplayName');
    const updateMsg = document.getElementById('updateNameMsg');
    nameInput.value = activePlayer.user.displayName;

    // PATCH 更新顯示名稱
    document.getElementById('formUpdateName').addEventListener('submit', async (e) => {
      e.preventDefault();
      const newName = nameInput.value.trim();
      if (newName.length < 1 || newName.length > 12) {
        updateMsg.textContent = '⚠️ 名稱長度需為 1~12 個字';
        return;
      }
      try {
        const updatedUser = await apiRequest('/users/profile', {
          method: 'PATCH',
          body: JSON.stringify({ displayName: newName })
        }, activePlayer.token);

        const pO = AuthStore.getPlayer('O');
        const side = pO && pO.user._id === updatedUser._id ? 'O' : 'X';
        AuthStore.setPlayer(side, { token: activePlayer.token, user: updatedUser });
        updateMsg.textContent = '✅ 顯示名稱已更新！';
        loadLeaderboard();
      } catch (err) {
        updateMsg.textContent = '❌ ' + err.message;
      }
    });

    // 載入個人歷史對戰列表 (GET /api/matches/my) 與刪除功能 (DELETE /api/matches/:id)
    async function loadMyMatches() {
      const myMatchesBody = document.getElementById('myMatchesBody');
      if (!myMatchesBody) return;
      try {
        const matches = await apiRequest('/matches/my', {}, activePlayer.token);
        myMatchesBody.innerHTML = '';
        if (!matches.length) {
          myMatchesBody.appendChild(createRow([{ text: '尚無個人對戰紀錄', colspan: 5, align: 'center' }]));
          return;
        }

        matches.forEach(m => {
          const pO = m.playerO ? m.playerO.displayName : '訪客 O';
          const pX = m.playerX ? m.playerX.displayName : '訪客 X';
          const resText = m.winner === 'DRAW' ? '平手' : m.winner + ' 勝 (' + m.oLockedCount + ':' + m.xLockedCount + ')';
          const dateStr = new Date(m.createdAt).toLocaleString('zh-TW', { hour12: false });

          const delBtn = document.createElement('button');
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = '刪除';
          delBtn.addEventListener('click', async () => {
            if (!confirm('確定要刪除此筆對戰紀錄嗎？（系統將自動重算雙方勝率）')) return;
            try {
              await apiRequest('/matches/' + m._id, { method: 'DELETE' }, activePlayer.token);
              loadMyMatches();
              loadLeaderboard();
            } catch (err) {
              alert('刪除失敗：' + err.message);
            }
          });

          myMatchesBody.appendChild(createRow([
            { text: dateStr },
            { text: pO + ' vs ' + pX },
            { text: resText, bold: true },
            { text: m.totalTurns + ' 回合' },
            { node: delBtn }
          ]));
        });
      } catch (err) {
        myMatchesBody.innerHTML = '';
        myMatchesBody.appendChild(createRow([
          { text: '載入失敗：' + err.message, colspan: 5, align: 'center', color: '#fb7185' }
        ]));
      }
    }

    loadMyMatches();
  }

  if (filterSelectEl) {
    filterSelectEl.addEventListener('change', loadLeaderboard);
  }

  loadLeaderboard();
}

// 頁面載入完成後自動執行對應初始化
document.addEventListener('DOMContentLoaded', () => {
  initLobbyPage();
  initGamePage();
  initRankingPage();
});
