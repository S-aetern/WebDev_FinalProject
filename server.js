require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Match, Comment } = require('./models');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'occupy-cube-dev-secret-key';
const MONGO_URI = process.env.MONGO_URI;

// 中間件設定
app.use(express.json());
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

// 格式化回傳給前端的安全使用者物件 (排除 passwordHash)
function formatUser(userDoc) {
  if (!userDoc) return null;
  return {
    _id: userDoc._id,
    username: userDoc.username,
    displayName: userDoc.displayName,
    wins: userDoc.wins,
    losses: userDoc.losses,
    draws: userDoc.draws,
    winRate: userDoc.winRate
  };
}

// JWT 身份驗證中間件
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: '未提供登入憑證，請先登錄帳號' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ message: '登入憑證已過期或無效，請重新登錄' });
  }
}

// ==========================================
// 1. 身份驗證 API (Auth: Register & Login)
// ==========================================

// POST /api/auth/register — 註冊新帳號並自動登入
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, displayName, password } = req.body;
    if (!username || !displayName || !password) {
      return res.status(400).json({ message: '請完整填寫帳號、顯示名稱與密碼' });
    }
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) {
      return res.status(400).json({ message: '帳號需為 3~16 碼英數字或底線' });
    }
    if (password.length < 4) {
      return res.status(400).json({ message: '密碼長度至少需 4 碼' });
    }

    const exists = await User.findOne({ username });
    if (exists) {
      return res.status(409).json({ message: '此登入帳號已被註冊，請換一個' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      username: username.trim(),
      displayName: displayName.trim(),
      passwordHash
    });

    const token = jwt.sign({ userId: newUser._id }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: formatUser(newUser) });
  } catch (err) {
    res.status(500).json({ message: '註冊失敗：' + err.message });
  }
});

// POST /api/auth/login — 帳號密碼登入
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username: (username || '').trim() });
    if (!user) {
      return res.status(401).json({ message: '帳號或密碼錯誤' });
    }

    const isMatch = await bcrypt.compare(password || '', user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: '帳號或密碼錯誤' });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    res.status(500).json({ message: '登入失敗：' + err.message });
  }
});

// ==========================================
// 2. 排行榜與使用者資料 API (Users)
// ==========================================

// GET /api/users/leaderboard — 取得勝率排行榜 (依勝率 -> 勝場降冪排序)
app.get('/api/users/leaderboard', async (req, res) => {
  try {
    const minGames = Math.max(0, Number(req.query.minGames) || 0);
    const users = await User.find({}, '-passwordHash')
      .sort({ winRate: -1, wins: -1, updatedAt: -1 })
      .lean();

    const filtered = users.filter(u => (u.wins + u.losses + u.draws) >= minGames);
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ message: '讀取排行榜失敗：' + err.message });
  }
});

// PATCH /api/users/profile — 修改登入玩家的排行榜顯示名稱 (Update)
app.patch('/api/users/profile', authMiddleware, async (req, res) => {
  try {
    const displayName = (req.body.displayName || '').trim();
    if (displayName.length < 1 || displayName.length > 12) {
      return res.status(400).json({ message: '顯示名稱需為 1~12 個字' });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { displayName },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: '找不到使用者' });

    res.json(formatUser(user));
  } catch (err) {
    res.status(500).json({ message: '更新名稱失敗：' + err.message });
  }
});

// ==========================================
// 3. 對戰結算與歷史戰績 API (Matches CRUD)
// ==========================================

// POST /api/matches — 寫入新對戰紀錄並自動更新雙方勝敗場與勝率 (Create)
app.post('/api/matches', authMiddleware, async (req, res) => {
  try {
    const { playerOId, playerXId, winner, oLockedCount, xLockedCount, totalTurns } = req.body;
    if (!['O', 'X', 'DRAW'].includes(winner)) {
      return res.status(400).json({ message: '無效的勝負結果' });
    }

    const match = await Match.create({
      playerO: playerOId || null,
      playerX: playerXId || null,
      winner,
      oLockedCount: Number(oLockedCount) || 0,
      xLockedCount: Number(xLockedCount) || 0,
      totalTurns: Number(totalTurns) || 0
    });

    let updatedO = null;
    let updatedX = null;

    // 更新玩家 O 戰績
    if (playerOId) {
      const userO = await User.findById(playerOId);
      if (userO) {
        if (winner === 'O') userO.wins += 1;
        else if (winner === 'X') userO.losses += 1;
        else userO.draws += 1;
        userO.recalculateWinRate();
        await userO.save();
        updatedO = formatUser(userO);
      }
    }

    // 更新玩家 X 戰績
    if (playerXId) {
      const userX = await User.findById(playerXId);
      if (userX) {
        if (winner === 'X') userX.wins += 1;
        else if (winner === 'O') userX.losses += 1;
        else userX.draws += 1;
        userX.recalculateWinRate();
        await userX.save();
        updatedX = formatUser(userX);
      }
    }

    res.status(201).json({ match, updatedO, updatedX });
  } catch (err) {
    res.status(500).json({ message: '儲存對戰紀錄失敗：' + err.message });
  }
});

// GET /api/matches/my — 查詢當前登入玩家的歷史對戰 (Read + Populate 關聯查詢)
app.get('/api/matches/my', authMiddleware, async (req, res) => {
  try {
    const matches = await Match.find({
      $or: [{ playerO: req.userId }, { playerX: req.userId }]
    })
      .populate('playerO', 'displayName username')
      .populate('playerX', 'displayName username')
      .sort({ createdAt: -1 })
      .limit(30);

    res.json(matches);
  } catch (err) {
    res.status(500).json({ message: '查詢對戰紀錄失敗：' + err.message });
  }
});

// DELETE /api/matches/:id — 刪除指定對戰紀錄並回溯重算雙方勝率 (Delete)
app.delete('/api/matches/:id', authMiddleware, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ message: '找不到該筆對戰紀錄' });

    const isParticipant =
      (match.playerO && match.playerO.toString() === req.userId) ||
      (match.playerX && match.playerX.toString() === req.userId);
    if (!isParticipant) {
      return res.status(403).json({ message: '權限不足：只能刪除自己參與的對戰紀錄' });
    }

    // 回溯扣除玩家 O 戰績並重算勝率
    if (match.playerO) {
      const userO = await User.findById(match.playerO);
      if (userO) {
        if (match.winner === 'O') userO.wins = Math.max(0, userO.wins - 1);
        else if (match.winner === 'X') userO.losses = Math.max(0, userO.losses - 1);
        else userO.draws = Math.max(0, userO.draws - 1);
        userO.recalculateWinRate();
        await userO.save();
      }
    }

    // 回溯扣除玩家 X 戰績並重算勝率
    if (match.playerX) {
      const userX = await User.findById(match.playerX);
      if (userX) {
        if (match.winner === 'X') userX.wins = Math.max(0, userX.wins - 1);
        else if (match.winner === 'O') userX.losses = Math.max(0, userX.losses - 1);
        else userX.draws = Math.max(0, userX.draws - 1);
        userX.recalculateWinRate();
        await userX.save();
      }
    }

    await match.deleteOne();
    res.json({ message: '對戰紀錄已刪除，雙方勝率已重新計算' });
  } catch (err) {
    res.status(500).json({ message: '刪除對戰紀錄失敗：' + err.message });
  }
});

// ==========================================
// 4. 戰術留言 API (Comments — 確保完整 HTTP 動詞覆蓋)
// ==========================================
app.get('/api/comments', async (req, res) => {
  const list = await Comment.find().populate('author', 'displayName').sort({ createdAt: -1 }).limit(20);
  res.json(list);
});

app.post('/api/comments', authMiddleware, async (req, res) => {
  const content = (req.body.content || '').trim();
  if (!content) return res.status(400).json({ message: '留言內容不可為空' });
  const created = await Comment.create({ author: req.userId, match: req.body.matchId || null, content });
  res.status(201).json(created);
});

app.put('/api/comments/:id', authMiddleware, async (req, res) => {
  const updated = await Comment.findOneAndUpdate(
    { _id: req.params.id, author: req.userId },
    { content: (req.body.content || '').trim() },
    { new: true }
  );
  if (!updated) return res.status(404).json({ message: '找不到留言或無權限修改' });
  res.json(updated);
});

app.delete('/api/comments/:id', authMiddleware, async (req, res) => {
  const deleted = await Comment.findOneAndDelete({ _id: req.params.id, author: req.userId });
  if (!deleted) return res.status(404).json({ message: '找不到留言或無權限刪除' });
  res.json({ message: '留言已刪除' });
});

// ==========================================
// 5. 連線 MongoDB Atlas 並啟動伺服器
// ==========================================
async function startServer() {
  if (!MONGO_URI) {
    console.error('❌ 錯誤：請先在 .env 檔案中設定 MONGO_URI（MongoDB Atlas 連線字串）');
    process.exit(1);
  }
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ 已成功連線至 MongoDB Atlas');
    app.listen(PORT, () => {
      console.log(`🚀 占地魔方伺服器運行中：http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ MongoDB 連線失敗：', err.message);
    process.exit(1);
    }
}

startServer();