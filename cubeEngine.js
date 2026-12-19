/**
 * 占地魔方核心引擎 (純邏輯，無 DOM 依賴)
 * 六面定義: U(上), D(下), F(前), B(後), L(左), R(右)
 * 每面索引 0~8:
 * 0 1 2
 * 3 4 5
 * 6 7 8
 */
class OccupyCubeEngine {
  constructor() {
    this.faces = ['U', 'D', 'F', 'B', 'L', 'R'];
    this.faceNames = {
      U: '上 (U)', D: '下 (D)', F: '前 (F)',
      B: '後 (B)', L: '左 (L)', R: '右 (R)'
    };
    // 每個面轉動時，會連動影響到的 4 個相鄰面 (構成該「層」)
    this.adjacentFaces = {
      U: ['F', 'L', 'B', 'R'],
      D: ['F', 'R', 'B', 'L'],
      F: ['U', 'R', 'D', 'L'],
      B: ['U', 'L', 'D', 'R'],
      L: ['U', 'F', 'D', 'B'],
      R: ['U', 'B', 'D', 'F']
    };
    // 順時針轉動各面時，相鄰 4 面被帶動的 3 格索引 (依順時針傳遞順序排列)
    this.edgeCycles = {
      U: [
        { face: 'F', idx: [0, 1, 2] },
        { face: 'L', idx: [0, 1, 2] },
        { face: 'B', idx: [0, 1, 2] },
        { face: 'R', idx: [0, 1, 2] }
      ],
      D: [
        { face: 'F', idx: [6, 7, 8] },
        { face: 'R', idx: [6, 7, 8] },
        { face: 'B', idx: [6, 7, 8] },
        { face: 'L', idx: [6, 7, 8] }
      ],
      F: [
        { face: 'U', idx: [6, 7, 8] },
        { face: 'R', idx: [0, 3, 6] },
        { face: 'D', idx: [2, 1, 0] },
        { face: 'L', idx: [8, 5, 2] }
      ],
      B: [
        { face: 'U', idx: [2, 1, 0] },
        { face: 'L', idx: [0, 3, 6] },
        { face: 'D', idx: [6, 7, 8] },
        { face: 'R', idx: [8, 5, 2] }
      ],
      L: [
        { face: 'U', idx: [0, 3, 6] },
        { face: 'F', idx: [0, 3, 6] },
        { face: 'D', idx: [0, 3, 6] },
        { face: 'B', idx: [8, 5, 2] }
      ],
      R: [
        { face: 'U', idx: [8, 5, 2] },
        { face: 'B', idx: [0, 3, 6] },
        { face: 'D', idx: [8, 5, 2] },
        { face: 'F', idx: [8, 5, 2] }
      ]
    };
    this.winLines = [
      new Array(0, 1, 2),
      new Array(3, 4, 5),
      new Array(6, 7, 8),
      new Array(0, 3, 6),
      new Array(1, 4, 7),
      new Array(2, 5, 8),
      new Array(0, 4, 8),
      new Array(2, 4, 6)
    ];
    this.reset();
  }

  reset() {
    this.board = {
      U: Array(9).fill(null), D: Array(9).fill(null),
      F: Array(9).fill(null), B: Array(9).fill(null),
      L: Array(9).fill(null), R: Array(9).fill(null)
    };
    // locked[face] = 'O' | 'X' | null
    this.locked = { U: null, D: null, F: null, B: null, L: null, R: null };
    this.turn = 'O';        // 'O' 或 'X'
    this.step = 'PLACE';    // 'PLACE' (步驟1: 占地) | 'ROTATE' (步驟2: 轉魔方)
    this.gameOver = false;
    this.winner = null;     // 'O' | 'X' | 'DRAW' | null
    this.totalTurns = 0;
  }

    // 檢查某個面是否允許轉動：
  // 1. 已被鎖定的面本身不可直接轉動
  // 2. 模擬轉動後，所有「已鎖定的面」都必須依然保有該佔領者的至少一條連線（不會破壞已鎖定的連線）
  canRotateFace(face) {
    if (this.gameOver || this.step !== 'ROTATE') return false;
    if (this.locked[face] !== null) return false;

    // 複製目前盤面進行模擬試轉（順時針或逆時針影響的邊緣格子集合相同，試轉一次即可）
    const tempBoard = {};
    for (const f of this.faces) {
      tempBoard[f] = this.board[f].slice();
    }
    this._applyRotationOnBoard(tempBoard, face);

    // 檢查所有已鎖定的面，在試轉後是否仍維持該鎖定者的連線
    for (const lockedFace of this.faces) {
      const owner = this.locked[lockedFace];
      if (!owner) continue;

      const cells = tempBoard[lockedFace];
      const stillHasLine = this.winLines.some(([a, b, c]) => {
        return cells[a] === owner && cells[b] === owner && cells[c] === owner;
      });

      if (!stillHasLine) return false; // 會破壞已鎖定面的連線 -> 禁止此轉動
    }

    return true;
  }

  // 在指定盤面物件上執行單次順時針旋轉（供正式轉動與模擬檢查共用）
  _applyRotationOnBoard(targetBoard, face) {
    const f = targetBoard[face];
    targetBoard[face] = [
      f[6], f[3], f[0],
      f[7], f[4], f[1],
      f[8], f[5], f[2]
    ];

    const cycle = this.edgeCycles[face];
    const saved = cycle[3].idx.map(i => targetBoard[cycle[3].face][i]);
    for (let c = 3; c > 0; c--) {
      const curr = cycle[c];
      const prev = cycle[c - 1];
      for (let k = 0; k < 3; k++) {
        targetBoard[curr.face][curr.idx[k]] = targetBoard[prev.face][prev.idx[k]];
      }
    }
    for (let k = 0; k < 3; k++) {
      targetBoard[cycle[0].face][cycle[0].idx[k]] = saved[k];
    }
  }

  // 執行單次順時針旋轉（直接呼叫共用旋轉邏輯）
  _rotateFaceCWOnce(face) {
    this._applyRotationOnBoard(this.board, face);
  }


  // 取得目前所有合法可轉動的面
  getRotatableFaces() {
    return this.faces.filter(f => this.canRotateFace(f));
  }

  // 步驟 1: 占地
  placeMark(face, index) {
    if (this.gameOver) return { ok: false, msg: '遊戲已結束' };
    if (this.step !== 'PLACE') return { ok: false, msg: '請先完成本回合的「轉魔方」動作' };
    if (this.locked[face] !== null) return { ok: false, msg: '該面已被鎖定，不可佔領' };
    if (this.board[face][index] !== null) return { ok: false, msg: '該格已被佔領' };

    this.board[face][index] = this.turn;
    this.step = 'ROTATE';

    // 極端情況防呆：若此時已無任何合法可轉動的面，直接跳過轉動進入結算
    if (this.getRotatableFaces().length === 0) {
      this._finishTurn();
    }
    return { ok: true };
  }

  // 步驟 2: 轉魔方 (dir: 'CW' 順時針 | 'CCW' 逆時針)
  rotateFace(face, dir = 'CW') {
    if (this.gameOver) return { ok: false, msg: '遊戲已結束' };
    if (this.step !== 'ROTATE') return { ok: false, msg: '請先選擇一格進行「占地」' };
    if (!this.canRotateFace(face)) return { ok: false, msg: '此面或相鄰層已鎖定，禁止轉動！' };

    const times = dir === 'CW' ? 1 : 3; // 逆時針等於順時針轉 3 次
    for (let t = 0; t < times; t++) {
      this._rotateFaceCWOnce(face);
    }

    this._finishTurn();
    return { ok: true };
  }

  // 執行單次順時針旋轉 (面本身 9 格 + 相鄰 4 面邊緣 12 格)
  _rotateFaceCWOnce(face) {
    const f = this.board[face];
    this.board[face] = [
      f[6], f[3], f[0],
      f[7], f[4], f[1],
      f[8], f[5], f[2]
    ];

    const cycle = this.edgeCycles[face];
    const saved = cycle[3].idx.map(i => this.board[cycle[3].face][i]);
    for (let c = 3; c > 0; c--) {
      const curr = cycle[c];
      const prev = cycle[c - 1];
      for (let k = 0; k < 3; k++) {
        this.board[curr.face][curr.idx[k]] = this.board[prev.face][prev.idx[k]];
      }
    }
    for (let k = 0; k < 3; k++) {
      this.board[cycle[0].face][cycle[0].idx[k]] = saved[k];
    }
  }

  // 回合結束：檢查新連線鎖定與遊戲勝負條件
  _finishTurn() {
    this.totalTurns++;

    // 1. 檢查尚未鎖定的面是否有人連成一線
    for (const face of this.faces) {
      if (this.locked[face] !== null) continue;
      const cells = this.board[face];
      for (const [a, b, c] of this.winLines) {
        if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
          this.locked[face] = cells[a]; // 鎖定該面給連成線的一方
          break;
        }
      }
    }

    // 2. 統計鎖定面數與剩餘空格
    const counts = this.getLockedCounts();
    const totalLocked = counts.O + counts.X;
    const isBoardFull = this.faces.every(f => this.board[f].every(cell => cell !== null));

    // 3. 結束條件：3個面被成功占領鎖定 OR 所有格子佔領完
    if (totalLocked >= 3 || isBoardFull) {
      this.gameOver = true;
      if (counts.O > counts.X) this.winner = 'O';
      else if (counts.X > counts.O) this.winner = 'X';
      else this.winner = 'DRAW';
      return;
    }

    // 4. 換下一位玩家
    this.turn = this.turn === 'O' ? 'X' : 'O';
    this.step = 'PLACE';
  }

  getLockedCounts() {
    let O = 0, X = 0;
    for (const face of this.faces) {
      if (this.locked[face] === 'O') O++;
      if (this.locked[face] === 'X') X++;
    }
    return { O, X };
  }
}
