import { Chess } from 'chess.js';

export class GameEngine {
  constructor() {
    this.chess = new Chess();      // กระดานปัจจุบันที่กำลังเล่น/ฝึกอยู่
    this.moves = [];               // รายการตาเดินทั้งหมดของเกม (verbose)
    this.currentPly = 0;           // ตำแหน่งตาเดินปัจจุบัน (0 = เริ่มเกม)
  }

  /**
   * โหลดเกมจาก PGN แล้วแตกตาเดินทีละ ply เก็บไว้
   * @param {string} pgn
   * @returns {boolean} true ถ้าโหลดสำเร็จ
   */
  loadPgn(pgn) {
    const parser = new Chess();
    try {
      parser.loadPgn(pgn);
    } catch (err) {
      console.error('PGN Load Error:', err.message);
      return false;
    }

    this.moves = parser.history({ verbose: true });
    this.reset();
    return true;
  }

  /** รีเซ็ตกระดานกลับไปจุดเริ่มต้น (ply 0) */
  reset() {
    this.chess.reset();
    this.currentPly = 0;
  }

  /** กระโดดไปยัง ply ที่ต้องการ (0 ถึง moves.length) */
  goToPly(ply) {
    const target = Math.max(0, Math.min(ply, this.moves.length));
    this.chess.reset();
    for (let i = 0; i < target; i++) {
      this.chess.move(this.moves[i]);
    }
    this.currentPly = target;
    return this.getState();
  }

  /** เดินไปข้างหน้า 1 ตา (ตาม PGN) */
  nextMove() {
    if (this.currentPly >= this.moves.length) return null;
    const move = this.chess.move(this.moves[this.currentPly]);
    this.currentPly++;
    return move;
  }

  /** ถอยหลัง 1 ตา */
  prevMove() {
    if (this.currentPly <= 0) return null;
    const move = this.chess.undo();
    this.currentPly--;
    return move;
  }

  /**
   * ลองเดินหมากบนกระดาน (เช็กกฎหมากรุก)
   * @returns {object|null} ข้อมูลตาเดินถ้าถูกกฎ, null ถ้าผิดกฎ
   */
  tryMove(from, to, promotion = 'q') {
    try {
      return this.chess.move({ from, to, promotion });
    } catch {
      return null;
    }
  }

  /** ยกเลิกตาเดินล่าสุดบนกระดาน (ใช้ตอนเดินผิดไลน์แล้วให้เด้งกลับ) */
  undo() {
    return this.chess.undo();
  }

  /** ดึงตาเดินที่ถูกต้องตาถัดไปจาก PGN (ใช้สำหรับระบบตรวจคำตอบ/Hint) */
  getExpectedMove() {
    return this.moves[this.currentPly] || null;
  }

  /** ดึงตำแหน่ง FEN ปัจจุบัน */
  getFen() {
    return this.chess.fen();
  }

  /** ดึงตาเดินที่ถูกกฎทั้งหมดในรูปแบบ Map สำหรับส่งให้ Chessground */
  getLegalDests() {
    const dests = new Map();
    const legalMoves = this.chess.moves({ verbose: true });
    for (const m of legalMoves) {
      if (!dests.has(m.from)) dests.set(m.from, []);
      dests.get(m.from).push(m.to);
    }
    return dests;
  }

  /** สรุปสถานะปัจจุบันของกระดาน */
  getState() {
    return {
      fen: this.chess.fen(),
      turn: this.chess.turn() === 'w' ? 'white' : 'black',
      currentPly: this.currentPly,
      totalPlies: this.moves.length,
      isFinished: this.currentPly >= this.moves.length,
      expectedMove: this.getExpectedMove()
    };
  }
}