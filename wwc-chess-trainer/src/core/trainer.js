export class MoveTrainer {
  /**
   * @param {import('./gameEngine.js').GameEngine} engine
   */
  constructor(engine) {
    this.engine = engine;
    this.userColor = 'white'; // 'white' หรือ 'black'
    this.correctCount = 0;
    this.mistakeCount = 0;
    this.mistakesInCurrentPos = false;
  }

  /**
   * เริ่มต้นการฝึกจาก PGN และฝั่งที่เลือก
   */
  start(pgn, userColor = 'white') {
    const ok = this.engine.loadPgn(pgn);
    if (!ok) return false;

    this.userColor = userColor;
    this.correctCount = 0;
    this.mistakeCount = 0;
    this.mistakesInCurrentPos = false;
    return true;
  }

  /** เช็กว่าตอนนี้เป็นตาของผู้ใช้เดินหรือไม่ */
  isUserTurn() {
    const state = this.engine.getState();
    return !state.isFinished && state.turn === this.userColor;
  }

  /**
   * ตรวจตาเดินที่ผู้ใช้เดินเข้ามา
   * @returns {{ status: 'correct'|'wrong'|'ignored', move?: object, expected?: object }}
   */
  submitMove(from, to) {
    if (!this.isUserTurn()) return { status: 'ignored' };

    const expected = this.engine.getExpectedMove();
    if (!expected) return { status: 'ignored' };

    // เช็กว่าต้นทาง-ปลายทางตรงกับ PGN หรือไม่
    if (from === expected.from && to === expected.to) {
      const move = this.engine.nextMove();
      if (!this.mistakesInCurrentPos) {
        this.correctCount++;
      }
      this.mistakesInCurrentPos = false;
      return { status: 'correct', move };
    } else {
      this.mistakeCount++;
      this.mistakesInCurrentPos = true;
      return { status: 'wrong', expected };
    }
  }

  /** ให้ฝั่งตรงข้ามเดินตอบตาม PGN 1 ตา */
  playOpponentMove() {
    const state = this.engine.getState();
    if (state.isFinished || this.isUserTurn()) return null;
    return this.engine.nextMove();
  }

  /** ขอคำใบ้ (คืนค่าตาเดินที่ถูกต้องตาถัดไป) */
  getHint() {
    if (!this.isUserTurn()) return null;
    return this.engine.getExpectedMove();
  }

  /** สรุปสถิติรอบปัจจุบัน */
  getStats() {
    const totalAttempts = this.correctCount + this.mistakeCount;
    const accuracy = totalAttempts === 0
      ? 100
      : Math.round((this.correctCount / totalAttempts) * 100);
    const state = this.engine.getState();

    return {
      correctCount: this.correctCount,
      mistakeCount: this.mistakeCount,
      accuracy,
      currentPly: state.currentPly,
      totalPlies: state.totalPlies,
      isFinished: state.isFinished
    };
  }
}