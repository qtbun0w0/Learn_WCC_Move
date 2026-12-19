import { Chessground } from 'chessground';

export class BoardView {
  /**
   * @param {HTMLElement} containerEl - element ที่มี class="cg-wrap"
   * @param {Function} onUserMove - callback(from, to) เมื่อผู้ใช้เดินหมาก
   */
  constructor(containerEl, onUserMove) {
    this.onUserMove = onUserMove;

    this.cg = Chessground(containerEl, {
      orientation: 'white',
      coordinates: true,
      selectable: { enabled: true }, // รองรับ Tap-to-move บนจอทัชสกรีน
      draggable: { enabled: true },
      highlight: {
        lastMove: true,
        check: true
      },
      movable: {
        free: false,
        color: 'white',
        showDests: true,
        events: {
          after: (orig, dest) => {
            if (this.onUserMove) this.onUserMove(orig, dest);
          }
        }
      },
      drawable: {
        enabled: true,
        visible: true
      }
    });
  }

  /**
   * อัปเดตกระดานให้ตรงกับ GameEngine
   * @param {object} options
   */
  sync({ fen, turn, dests, lastMove = undefined, movableColor = turn }) {
    this.cg.set({
      fen,
      turnColor: turn,
      lastMove,
      movable: {
        color: movableColor,
        dests
      }
    });
  }

  /** พลิกกระดาน (ขาว <-> ดำ) */
  flip() {
    this.cg.toggleOrientation();
  }

  /** ตั้งฝั่งกระดาน ('white' หรือ 'black') */
  setOrientation(color) {
    this.cg.set({ orientation: color });
  }

  /** วาดลูกศรใบ้ (Hint) จากช่อง orig ไป dest */
  showHint(orig, dest, brush = 'green') {
    this.cg.setAutoShapes([{ orig, dest, brush }]);
  }

  /** ล้างลูกศรใบ้ทั้งหมด */
  clearHints() {
    this.cg.setAutoShapes([]);
  }
}