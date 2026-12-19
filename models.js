const mongoose = require('mongoose');

// 1. 使用者 Collection (儲存帳號、排行榜自訂顯示名稱、勝敗場與勝率)
const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 16
  },
  displayName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 12
  },
  passwordHash: {
    type: String,
    required: true
  },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  draws: { type: Number, default: 0 },
  winRate: { type: Number, default: 0 } // 百分比數值 (0 ~ 100)
}, { timestamps: true });

// 輔助方法：根據目前勝敗平場數重新計算勝率
userSchema.methods.recalculateWinRate = function () {
  const total = this.wins + this.losses + this.draws;
  this.winRate = total === 0 ? 0 : Number(((this.wins / total) * 100).toFixed(2));
};

// 2. 對戰紀錄 Collection (關聯引用 Users 集合的 playerO 與 playerX)
const matchSchema = new mongoose.Schema({
  playerO: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  playerX: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  winner: {
    type: String,
    enum: ['O', 'X', 'DRAW'],
    required: true
  },
  oLockedCount: { type: Number, required: true },
  xLockedCount: { type: Number, required: true },
  totalTurns: { type: Number, required: true }
}, { timestamps: true });

// 3. 戰術與觀戰留言 Collection (關聯引用 User 與 Match，補強第三個關聯集合與完整 CRUD)
const commentSchema = new mongoose.Schema({
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  match: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Match',
    default: null
  },
  content: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Match = mongoose.model('Match', matchSchema);
const Comment = mongoose.model('Comment', commentSchema);

module.exports = { User, Match, Comment };
