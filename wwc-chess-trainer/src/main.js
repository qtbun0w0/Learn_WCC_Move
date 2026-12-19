import { Chess } from 'chess.js';
import gamesData from './data/wwc-games.json';
import { GameEngine } from './core/gameEngine.js';
import { MoveTrainer } from './core/trainer.js';
import { SRSService } from './core/srs.js';
import { BoardView } from './ui/boardView.js';
import { MenuView } from './ui/menuView.js';
import { StatsView } from './ui/statsView.js';
import { AudioService } from './services/audio.js';
import { StorageService } from './services/storage.js';

import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import './styles/main.css';
import './styles/board.css';

const engine = new GameEngine();
const trainer = new MoveTrainer(engine);
const audio = new AudioService();
const storage = new StorageService();
const srs = new SRSService(storage);

const boardEl = document.getElementById('chessboard');
const panelEl = document.getElementById('controls-panel');

let currentGame = gamesData[gamesData.length - 1];
let mode = 'game'; // 'game' หรือ 'srs'
let currentSrsCard = null;
let hadMistakeOnPly = false;

panelEl.innerHTML = `
  <div id="game-info" class="game-info-bar"></div>
  <div id="status-bar" style="width:100%; text-align:center; font-size:0.95rem; padding:8px 12px; border-radius:8px; background:#1e293b;">
    พร้อมฝึก!
  </div>
  <button id="btn-menu">📚 เลือกเกม</button>
  <button id="btn-srs">🧠 ทวน (0)</button>
  <button id="btn-stats">📊 สถิติ</button>
  <button id="btn-hint">💡 ใบ้</button>
  <button id="btn-side">🔄 สลับฝั่ง</button>
  <button id="btn-reset">↺ เริ่มใหม่</button>
  <button id="btn-mute">🔊 เสียง</button>
`;

const gameInfoEl = document.getElementById('game-info');
const statusEl = document.getElementById('status-bar');
const btnMute = document.getElementById('btn-mute');
const btnSrs = document.getElementById('btn-srs');

function updateSrsBadge() {
  const { due } = srs.getSummary();
  btnSrs.textContent = mode === 'srs' ? '♟️ กลับโหมดเกม' : `🧠 ทวน (${due})`;
}

function playSoundForMove(move) {
  if (!move) return;
  if (move.captured) audio.playCapture();
  else audio.playMove();
}

function setStatus(text, color = '#f8fafc') {
  statusEl.style.color = color;
  if (mode === 'srs') {
    const { due } = srs.getSummary();
    statusEl.textContent = `${text} | คิวทวนเหลือ ${due} ตำแหน่ง`;
    return;
  }
  const s = trainer.getStats();
  statusEl.textContent = `${text} | ตาที่ ${s.currentPly}/${s.totalPlies} | แม่นยำ ${s.accuracy}%`;
}

function getLegalDestsFromFen(fen) {
  const temp = new Chess(fen);
  const dests = new Map();
  temp.moves({ verbose: true }).forEach((m) => {
    if (!dests.has(m.from)) dests.set(m.from, []);
    dests.get(m.from).push(m.to);
  });
  return dests;
}

function updateBoard(lastMove) {
  const state = engine.getState();
  const movableColor = trainer.isUserTurn() ? trainer.userColor : 'none';
  board.sync({
    fen: state.fen,
    turn: state.turn,
    dests: engine.getLegalDests(),
    lastMove,
    movableColor
  });
}

async function handleGameFinished() {
  audio.playFinish();
  const s = trainer.getStats();
  const saved = await storage.recordGameResult(currentGame.id, s.accuracy);
  setStatus(`🎉 จบเกม! (สถิติสูงสุด ${saved.bestAccuracy}%)`, '#4ade80');
}

function triggerOpponentReply() {
  if (engine.getState().isFinished) {
    handleGameFinished();
    return;
  }

  if (!trainer.isUserTurn()) {
    setTimeout(() => {
      if (mode !== 'game') return;
      const oppMove = trainer.playOpponentMove();
      if (oppMove) {
        hadMistakeOnPly = false;
        playSoundForMove(oppMove);
        updateBoard([oppMove.from, oppMove.to]);
        if (engine.getState().isFinished) {
          handleGameFinished();
        } else {
          setStatus(`ตาคุณเดิน (${trainer.userColor === 'white' ? 'ขาว' : 'ดำ'})`);
        }
      }
    }, 350);
  }
}

function loadNextSrsCard() {
  const dueCards = srs.getDueCards();
  updateSrsBadge();

  if (dueCards.length === 0) {
    currentSrsCard = null;
    audio.playFinish();
    gameInfoEl.innerHTML = `<strong>🧠 โหมดทวนซ้ำ (SRS)</strong><br/>เคลียร์คิวทวนวันนี้ครบหมดแล้ว!`;
    setStatus('🎉 ยอดเยี่ยม! ไม่มีตำแหน่งค้างทวนแล้ว', '#4ade80');
    return;
  }

  currentSrsCard = dueCards[0];
  board.clearHints();
  board.setOrientation(currentSrsCard.color);
  board.sync({
    fen: currentSrsCard.fen,
    turn: currentSrsCard.color,
    dests: getLegalDestsFromFen(currentSrsCard.fen),
    lastMove: undefined,
    movableColor: currentSrsCard.color
  });

  gameInfoEl.innerHTML = `
    <strong>🧠 ทวนซ้ำ (SRS)</strong> · ${currentSrsCard.gameTitle}<br/>
    เดินฝั่ง${currentSrsCard.color === 'white' ? 'ขาว (♔)' : 'ดำ (♚)'} ให้ถูกต้อง
  `;
  setStatus('นึกให้ออกว่าตานี้เดินอะไร?');
}

const board = new BoardView(boardEl, async (from, to) => {
  if (mode === 'srs') {
    if (!currentSrsCard) return;
    if (from === currentSrsCard.from && to === currentSrsCard.to) {
      board.clearHints();
      audio.playMove();
      const temp = new Chess(currentSrsCard.fen);
      const move = temp.move({ from, to, promotion: 'q' });
      board.sync({
        fen: temp.fen(),
        turn: temp.turn() === 'w' ? 'white' : 'black',
        dests: new Map(),
        lastMove: [from, to],
        movableColor: 'none'
      });
      await srs.recordReview(currentSrsCard, true);
      await storage.recordDailyActivity();
      updateSrsBadge();
      setStatus(`✅ จำได้แล้ว! (${move.san})`, '#4ade80');
      setTimeout(() => loadNextSrsCard(), 650);
    } else {
      audio.playWrong();
      await srs.recordReview(currentSrsCard, false);
      board.sync({
        fen: currentSrsCard.fen,
        turn: currentSrsCard.color,
        dests: getLegalDestsFromFen(currentSrsCard.fen),
        movableColor: currentSrsCard.color
      });
      setStatus('❌ ยังไม่ใช่ ลองใหม่หรือกดใบ้', '#f87171');
    }
    return;
  }

  const fenBeforeMove = engine.getState().fen;
  const expected = trainer.getHint();
  const result = trainer.submitMove(from, to);

  const cardMeta = expected
    ? {
        gameId: currentGame.id,
        gameTitle: `${currentGame.year} · ${currentGame.game}`,
        color: trainer.userColor,
        fen: fenBeforeMove,
        from: expected.from,
        to: expected.to,
        san: expected.san
      }
    : null;

  if (result.status === 'correct') {
    board.clearHints();
    playSoundForMove(result.move);
    if (cardMeta && !hadMistakeOnPly) {
      await srs.recordReview(cardMeta, true);
      updateSrsBadge();
    }
    await storage.recordDailyActivity();
    hadMistakeOnPly = false;
    updateBoard([result.move.from, result.move.to]);
    setStatus('✅ ถูกต้อง!', '#4ade80');
    triggerOpponentReply();
  } else if (result.status === 'wrong') {
    audio.playWrong();
    hadMistakeOnPly = true;
    if (cardMeta) {
      await srs.recordReview(cardMeta, false);
      updateSrsBadge();
    }
    updateBoard();
    setStatus('❌ ยังไม่ใช่ตานี้ (เพิ่มเข้าคิวทวนแล้ว)', '#f87171');
  }
});

function startGame(game, color = 'white') {
  mode = 'game';
  currentGame = game;
  hadMistakeOnPly = false;
  trainer.start(game.pgn, color);
  board.clearHints();
  board.setOrientation(color);
  updateSrsBadge();

  storage.saveSettings({ lastGameId: game.id, lastColor: color });

  gameInfoEl.innerHTML = `
    <strong>${game.year} · ${game.game}</strong> (${game.result})<br/>
    ♔ ${game.white} vs ♚ ${game.black}
  `;

  updateBoard();

  if (color === 'black') {
    setStatus('ฝั่งขาวกำลังเปิดเกม...');
    triggerOpponentReply();
  } else {
    setStatus('ตาคุณเดิน (ขาว)');
  }
}

const menu = new MenuView(gamesData, (game, color) => {
  startGame(game, color);
});

const statsView = new StatsView(gamesData, storage, srs, (game) => {
  startGame(game, trainer.userColor);
});

document.getElementById('btn-menu').onclick = () => menu.open();
document.getElementById('btn-stats').onclick = () => statsView.open();

btnSrs.onclick = () => {
  if (mode === 'srs') {
    startGame(currentGame, trainer.userColor);
  } else {
    mode = 'srs';
    loadNextSrsCard();
  }
};

document.getElementById('btn-hint').onclick = () => {
  if (mode === 'srs' && currentSrsCard) {
    board.showHint(currentSrsCard.from, currentSrsCard.to, 'green');
    setStatus(`💡 ใบ้: ลองเดิน ${currentSrsCard.san}`, '#fbbf24');
    return;
  }
  const hint = trainer.getHint();
  if (hint) {
    hadMistakeOnPly = true;
    board.showHint(hint.from, hint.to, 'green');
    setStatus(`💡 ใบ้: ลองเดิน ${hint.san}`, '#fbbf24');
  }
};

document.getElementById('btn-side').onclick = () => {
  const nextColor = trainer.userColor === 'white' ? 'black' : 'white';
  startGame(currentGame, nextColor);
};

document.getElementById('btn-reset').onclick = () => {
  if (mode === 'srs') loadNextSrsCard();
  else startGame(currentGame, trainer.userColor);
};

btnMute.onclick = () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? '🔇 ปิดเสียง' : '🔊 เสียง';
  storage.saveSettings({ muted });
};

async function init() {
  await srs.load();
  const settings = await storage.getSettings();

  if (settings.muted) {
    audio.muted = true;
    btnMute.textContent = '🔇 ปิดเสียง';
  }

  const savedGame = gamesData.find((g) => g.id === settings.lastGameId);
  startGame(savedGame || currentGame, settings.lastColor || 'white');
}

init();