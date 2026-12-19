const engine = new OccupyCubeEngine();

const cubeNetEl = document.getElementById('cubeNet');
const statusBannerEl = document.getElementById('statusBanner');
const scoreOEl = document.getElementById('scoreO');
const scoreXEl = document.getElementById('scoreX');
const resultModalEl = document.getElementById('resultModal');

// 讀取大廳登入的玩家名稱 (預設為訪客)
document.getElementById('nameO').textContent = localStorage.getItem('playerO_name') || '訪客 O';
document.getElementById('nameX').textContent = localStorage.getItem('playerX_name') || '訪客 X';

function render() {
  const counts = engine.getLockedCounts();
  scoreOEl.textContent = counts.O;
  scoreXEl.textContent = counts.X;

  // 更新上方提示條
  statusBannerEl.className = 'status-banner';
  if (engine.gameOver) {
    statusBannerEl.classList.add('game-over');
    statusBannerEl.textContent = engine.winner === 'DRAW'
      ? '遊戲結束：雙方平手！'
      : `遊戲結束：玩家 ${engine.winner} 獲勝！`;
  } else if (engine.step === 'PLACE') {
    statusBannerEl.textContent = `輪到 [玩家 ${engine.turn}] — 步驟 1/2：請點選任一未鎖定的空格「占地」`;
  } else {
    statusBannerEl.classList.add('step-rotate');
    statusBannerEl.textContent = `輪到 [玩家 ${engine.turn}] — 步驟 2/2：請點選可轉動面的 ↺ 或 ↻「轉魔方」`;
  }

  // 重新繪製 6 個面
  cubeNetEl.innerHTML = '';
  for (const face of engine.faces) {
    const lockedBy = engine.locked[face];
    const canRotate = engine.canRotateFace(face);

    const wrapper = document.createElement('div');
    wrapper.className = 'face-wrapper' + (lockedBy ? ` locked-${lockedBy}` : '');
    wrapper.dataset.face = face;

    // 標題與旋轉按鈕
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
    btnCCW.onclick = () => onRotate(face, 'CCW');

    const btnCW = document.createElement('button');
    btnCW.className = 'btn-rot';
    btnCW.textContent = '↻';
    btnCW.title = '順時針轉動';
    btnCW.disabled = !canRotate;
    btnCW.onclick = () => onRotate(face, 'CW');

    controls.append(btnCCW, btnCW);
    header.appendChild(controls);
    wrapper.appendChild(header);

    // 9 個格子
    const grid = document.createElement('div');
    grid.className = 'face-grid';

    engine.board[face].forEach((val, idx) => {
      const cell = document.createElement('div');
      const isSelectable = !engine.gameOver && engine.step === 'PLACE' && !lockedBy && val === null;
      cell.className = 'cube-cell' + (isSelectable ? ' available' : ' disabled') + (val ? ` mark-${val}` : '');
      cell.textContent = val || '';
      if (isSelectable) {
        cell.onclick = () => onPlace(face, idx);
      }
      grid.appendChild(cell);
    });

    wrapper.appendChild(grid);
    cubeNetEl.appendChild(wrapper);
  }
}

function onPlace(face, idx) {
  const res = engine.placeMark(face, idx);
  if (!res.ok) return alert(res.msg);
  render();
  if (engine.gameOver) handleGameOver();
}

function onRotate(face, dir) {
  const res = engine.rotateFace(face, dir);
  if (!res.ok) return alert(res.msg);
  render();
  if (engine.gameOver) handleGameOver();
}

async function handleGameOver() {
  const counts = engine.getLockedCounts();
  const titleEl = document.getElementById('resultTitle');
  const descEl = document.getElementById('resultDesc');
  const syncEl = document.getElementById('syncStatus');

  titleEl.textContent = engine.winner === 'DRAW' ? '🤝 雙方平手！' : `🏆 玩家 ${engine.winner} 勝利！`;
  descEl.textContent = `最終鎖定面數 — 玩家 O：${counts.O} 面 ｜ 玩家 X：${counts.X} 面（總回合數：${engine.totalTurns}）`;
  syncEl.textContent = '（下一步串接後端後，此處將自動把勝率寫入 MongoDB 排行榜）';
  resultModalEl.classList.add('show');
}

document.getElementById('btnRestart').onclick = () => {
  engine.reset();
  resultModalEl.classList.remove('show');
  render();
};

document.getElementById('btnPlayAgain').onclick = () => {
  engine.reset();
  resultModalEl.classList.remove('show');
  render();
};

render();
